import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// The loop panel is mouse-only: every action is a visible control, so it must
// not grow keyboard shortcuts again.
const read = (path: string) =>
  readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const editor = read("components/ScenePlayer/MultiSegmentLoopEditor.tsx");
const overlay = read("components/ScenePlayer/MultiSegmentLoopOverlay.tsx");
const viewer = read("components/Scenes/MultiVideoViewer.tsx");

test("the loop panel and its viewer dialog have no keyboard shortcuts", () => {
  for (const source of [editor, overlay]) {
    assert.doesNotMatch(source, /onKeyDown|event\.key|"Escape"|"Enter"/);
  }
  assert.match(editor, /usePointerSortableCustom\(\{[^}]*keyboard: false/s);
  assert.match(
    viewer,
    /dialogClassName="multi-segment-loop-modal"[\s\S]*?keyboard: false/
  );
});

test("every loop panel string exists in the English locale", () => {
  const locale = JSON.parse(read("locales/en-GB.json"))
    .multi_segment_loop as Record<string, string>;
  const ids = new Set<string>();
  for (const match of editor.matchAll(/message\(\s*"([a-z_]+)"/g)) {
    ids.add(match[1]);
  }
  for (const edge of ["start", "end"]) {
    for (const suffix of ["earlier", "later", "to_current_time"]) {
      ids.add(`${edge}_${suffix}`);
    }
    ids.add(`seek_${edge}`);
  }
  assert.ok(ids.size > 20);
  for (const id of ids) assert.ok(locale[id], `multi_segment_loop.${id}`);
});
