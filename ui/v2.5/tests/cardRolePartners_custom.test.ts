import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { cardRolePartnersCustom } from "../src/components/Performers/PerformerDetails/cardRolePartners_custom.ts";

const entry = (id: string, name: string, scene_count: number) => ({
  performer: { id, name, image_path: null },
  scene_count,
});
const empty = {
  sex_as_top: [],
  sex_as_bottom: [],
  oral_as_top: [],
  oral_as_bottom: [],
  facial_as_top: [],
  facial_as_bottom: [],
  unique_count: 0,
};

// Oral bottom lists the vatos who topped him orally, most scenes first, ties by name.
assert.deepEqual(
  cardRolePartnersCustom(
    {
      ...empty,
      oral_as_top: [entry("9", "Topped", 9)],
      oral_as_bottom: [
        entry("1", "Beto", 1),
        entry("2", "Chuy", 3),
        entry("3", "Alex", 1),
      ],
    } as never,
    "oral",
    "bottom"
  ).map((p) => p.name),
  ["Chuy", "Alex", "Beto"]
);
assert.deepEqual(cardRolePartnersCustom(undefined, "sex", "top"), []);

const stripSource = readFileSync(
  new URL(
    "../src/components/Performers/PerformerDetails/PerformerCategoryStrip.tsx",
    import.meta.url
  ),
  "utf8"
);
assert.match(
  stripSource,
  /!sceneId && count > 0 \? \(\s*<PerformerCardRolePartners[\s\S]*?studio=\{studioContext\}/,
  "catalog cards load role partners on hover, scoped to the card's studio"
);

const rowSource = readFileSync(
  new URL(
    "../src/components/Performers/PerformerDetails/PerformerCardVersatility_custom.tsx",
    import.meta.url
  ),
  "utf8"
);
const barSource = readFileSync(
  new URL(
    "../src/components/Performers/PerformerDetails/VersatilitySplitBar_custom.tsx",
    import.meta.url
  ),
  "utf8"
);
assert.match(
  rowSource,
  /bottomHover=\{bottomPartners\}[\s\S]*?topHover=\{topPartners\}/,
  "card rows open the partner popover from the whole bar piece"
);
assert.match(
  barSource,
  /hover \? \(\s*<HoverPopover\s+className=\{pieceClassName\}/,
  "the bar piece itself is the popover trigger"
);
