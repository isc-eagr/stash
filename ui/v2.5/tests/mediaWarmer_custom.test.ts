import assert from "node:assert/strict";

import {
  MediaWarmerPoolCustom,
  planMediaWarmersCustom,
} from "../src/components/Shared/mediaWarmer_custom.ts";
import {
  getLoopSegmentWarmTargetsCustom,
  isDirectFileStreamCustom,
} from "../src/components/ScenePlayer/loopSegmentWarmer_custom.ts";

const a10 = { src: "/scene/1/stream", seconds: 10 };
const a50 = { src: "/scene/1/stream", seconds: 50 };
const b5 = { src: "/scene/2/stream", seconds: 5 };
const c0 = { src: "/scene/3/stream", seconds: 0 };

assert.deepEqual(
  planMediaWarmersCustom([a10, b5], [b5, a10]),
  [1, 0],
  "elements already on a target keep it when the order changes"
);
assert.deepEqual(
  planMediaWarmersCustom([a10], [a50]),
  [0],
  "a new position on the same file reuses that element"
);
assert.deepEqual(
  planMediaWarmersCustom([a10, b5], [c0, a50]),
  [1, 0],
  "same-file reuse wins before a free element is retargeted"
);
assert.deepEqual(
  planMediaWarmersCustom([a10], [a10, c0]),
  [0, null],
  "extra targets get new elements"
);
assert.deepEqual(
  planMediaWarmersCustom([a10, { ...a10, crossOrigin: "anonymous" }], [b5]),
  [0],
  "unneeded elements are left for release"
);

// Loop segments: the next one first, the current one last, capped.
const segments = [{ start: 0 }, { start: 30 }, { start: 60 }];
assert.deepEqual(
  getLoopSegmentWarmTargetsCustom(segments, 1, "/s", "anonymous").map(
    (t) => t.seconds
  ),
  [60, 0, 30]
);
assert.deepEqual(
  getLoopSegmentWarmTargetsCustom(segments, 0, "/s", null, 2).map(
    (t) => t.seconds
  ),
  [30, 60]
);
assert.deepEqual(getLoopSegmentWarmTargetsCustom([], 0, "/s", null), []);
assert.equal(
  isDirectFileStreamCustom("http://h/scene/1/stream?apikey=x"),
  true
);
assert.equal(isDirectFileStreamCustom("http://h/scene-release/1/stream"), true);
assert.equal(isDirectFileStreamCustom("http://h/scene/1/stream.m3u8"), false);
assert.equal(
  isDirectFileStreamCustom("http://h/scene/1/stream.mp4?resolution=x"),
  false
);

// Pool: one warm-up at a time, nearest first, elements reused and released.
class FakeVideo extends EventTarget {
  attrs = new Map<string, string>();
  readyState = 0;
  seeking = false;
  muted = false;
  preload = "";
  playsInline = false;
  removed = false;
  loads = 0;
  time = 0;
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  removeAttribute(name: string) {
    this.attrs.delete(name);
  }
  set src(value: string) {
    this.attrs.set("src", value);
    this.readyState = 0;
  }
  get currentTime() {
    return this.time;
  }
  set currentTime(value: number) {
    this.time = value;
    this.seeking = true;
  }
  load() {
    this.loads += 1;
  }
  remove() {
    this.removed = true;
  }
  // Test helpers: the browser finishing each step.
  metadata() {
    this.readyState = 1;
    this.dispatchEvent(new Event("loadedmetadata"));
  }
  buffered() {
    this.seeking = false;
    this.readyState = 3;
    this.dispatchEvent(new Event("seeked"));
  }
}

const videos: FakeVideo[] = [];
// Every test file shares one process: restore these globals at the end.
const globalNames = ["window", "HTMLMediaElement", "document"] as const;
const savedGlobals = globalNames.map((name) =>
  Object.getOwnPropertyDescriptor(globalThis, name)
);
Object.assign(globalThis, {
  window: globalThis,
  HTMLMediaElement: { HAVE_METADATA: 1, HAVE_FUTURE_DATA: 3 },
  document: {
    body: { appendChild() {} },
    createElement(tag: string) {
      if (tag === "video") {
        const video = new FakeVideo();
        videos.push(video);
        return video;
      }
      return {
        style: {},
        setAttribute() {},
        appendChild() {},
        remove() {},
      };
    },
  },
});

const pool = new MediaWarmerPoolCustom();
pool.setTargets([a10, b5]);
assert.equal(videos.length, 2);
assert.equal(videos[0].getAttribute("src"), a10.src, "nearest starts first");
assert.equal(videos[1].getAttribute("src"), null, "the next waits its turn");

videos[0].metadata();
assert.equal(videos[0].currentTime, 10, "seeks to the target once loaded");
videos[0].buffered();
assert.equal(videos[1].getAttribute("src"), b5.src, "then the next starts");

pool.setTargets([a50, b5]);
assert.equal(videos.length, 2, "a new point in the same file reuses it");
assert.equal(videos[0].currentTime, 50, "and only seeks it");
assert.equal(videos[0].loads, 1, "without reloading the file");

videos[1].dispatchEvent(new Event("error"));
pool.setTargets([b5]);
assert.equal(videos[0].removed, true, "unneeded elements are released");
assert.equal(videos[0].getAttribute("src"), null);

pool.dispose();
assert.equal(videos[1].removed, true);

globalNames.forEach((name, i) => {
  const saved = savedGlobals[i];
  if (saved) Object.defineProperty(globalThis, name, saved);
  else delete (globalThis as Record<string, unknown>)[name];
});
