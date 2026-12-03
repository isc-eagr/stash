import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

// Role and tag colors are covered by tagColor_custom.test.ts; this checks
// both players hand the configured role tags to the scrubber.
test("scene scrubbers color markers from the configured role tags", () => {
  assert.match(
    read("../src/components/ScenePlayer/markers.ts"),
    /this\.tagColors = tagColorsCustom\(/
  );
  for (const player of [
    "../src/components/ScenePlayer/ScenePlayer.tsx",
    "../src/components/Scenes/MultiVideoViewer.tsx",
  ]) {
    assert.match(
      read(player),
      /markers\.findColors\(markerData, uiConfig\?\.roleTagIds\)/,
      player
    );
  }
});
