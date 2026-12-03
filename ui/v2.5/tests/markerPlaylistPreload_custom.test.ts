import assert from "node:assert/strict";

import {
  getNextSceneMarkerIndexCustom,
  getUpcomingMarkerIndicesCustom,
  markerPreloadMatchesCustom,
} from "../src/components/Scenes/markerPlaylistPreload_custom.ts";

const markers = [
  { id: "1", sceneId: "scene-a" },
  { id: "2", sceneId: "scene-a" },
  { id: "3", sceneId: "scene-b" },
  { id: "4", sceneId: "scene-c" },
];

assert.equal(
  getNextSceneMarkerIndexCustom(markers, 0, true, null),
  2,
  "preloading skips cheap same-scene seeks and warms the next source change"
);
assert.equal(
  getNextSceneMarkerIndexCustom(markers, 3, true, null),
  0,
  "looping playlists preload the first different scene before wrapping"
);
assert.equal(
  getNextSceneMarkerIndexCustom(markers, 3, false, null),
  undefined,
  "non-looping playlists do not preload past the end"
);
assert.equal(
  getNextSceneMarkerIndexCustom(markers, 0, true, "1"),
  undefined,
  "single-marker loops do not spend bandwidth preloading another scene"
);
assert.equal(
  getNextSceneMarkerIndexCustom(
    [
      { id: "1", sceneId: "scene-a" },
      { id: "2", sceneId: "scene-a" },
    ],
    0,
    true,
    null
  ),
  undefined,
  "a same-scene playlist needs no second video source"
);

assert.equal(
  markerPreloadMatchesCustom({ markerId: "3", sceneId: "scene-b" }, markers[2]),
  true,
  "a warmed slot is reusable only for its exact marker"
);
assert.equal(
  markerPreloadMatchesCustom(
    { markerId: "3", sceneId: "scene-b" },
    { id: "5", sceneId: "scene-b" }
  ),
  false,
  "a different marker in the same scene still requires a new seek"
);

// CUSTOM: a release's stream differs from its parent and sibling releases.
const releaseMarkers = [
  { id: "1", sceneId: "scene-a" },
  { id: "2", sceneId: "scene-a", releaseId: "release-a" },
  { id: "3", sceneId: "scene-a", releaseId: "release-a" },
  { id: "4", sceneId: "scene-a", releaseId: "release-b" },
];
assert.equal(getNextSceneMarkerIndexCustom(releaseMarkers, 0, true, null), 1);
assert.equal(getNextSceneMarkerIndexCustom(releaseMarkers, 1, true, null), 3);
assert.equal(
  markerPreloadMatchesCustom(
    { markerId: "2", sceneId: "scene-a", releaseId: "release-b" },
    releaseMarkers[1]
  ),
  false,
  "a prepared slot from another release must not be reused"
);

// Markers buffered further ahead: play order, wrapping, never the current one.
assert.deepEqual(
  getUpcomingMarkerIndicesCustom(markers, 2, 4, null),
  [3, 0, 1]
);
assert.deepEqual(getUpcomingMarkerIndicesCustom(markers, 0, 2, null), [1, 2]);
assert.deepEqual(
  getUpcomingMarkerIndicesCustom(markers, 0, 2, null, (m) => m.id === "2"),
  [2, 3],
  "skipped markers (failed, or already in the preload slot) free their place"
);
assert.deepEqual(
  getUpcomingMarkerIndicesCustom(markers, 0, 4, "1"),
  [],
  "a repeating marker buffers nothing else"
);
