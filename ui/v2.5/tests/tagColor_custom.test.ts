import assert from "node:assert/strict";

import {
  autoTagColorCustom,
  tagColorsCustom,
} from "../src/utils/tagColor_custom.ts";

const roleTagIds = { sexTagId: "1", oralTagId: "2", soloTagId: "3" };
const hashed = /^#[0-9a-f]{6}99$/;

const colors = tagColorsCustom(
  [
    { id: "1", name: "Fuck" },
    { id: "2", name: "BJ" },
    { id: "3", name: "Jerk" },
    { id: "4", name: "nut", color: "#ffd400" },
    { id: "5", name: "feet" },
    { id: "4", name: "nut", color: "#ffd400" },
  ],
  roleTagIds
);
assert.equal(colors.Fuck, "var(--semantic-sex)", "sex role color");
assert.equal(colors.BJ, "var(--semantic-oral)", "oral role color");
assert.equal(colors.Jerk, "var(--semantic-solo)", "solo role color");
assert.equal(colors.nut, "#ffd400", "a set color wins");
assert.match(colors.feet, hashed, "other tags get a hashed hue");
assert.deepEqual(Object.keys(colors).sort(), [
  "BJ",
  "Fuck",
  "Jerk",
  "feet",
  "nut",
]);

assert.equal(
  tagColorsCustom([{ id: "1", name: "Fuck", color: "#123456" }], roleTagIds)
    .Fuck,
  "#123456",
  "a set color also wins over the role colors"
);
assert.match(
  tagColorsCustom([{ name: "anal" }, { name: "blowjob" }]).anal,
  hashed,
  "names alone no longer pick the sex or oral colors"
);

assert.equal(
  autoTagColorCustom({ id: "4", name: "nut", color: "#ffd400" }, roleTagIds),
  tagColorsCustom([{ name: "nut" }]).nut,
  "Auto ignores the set color and matches the tag on its own"
);
assert.equal(
  autoTagColorCustom({ id: "2", name: "BJ" }, roleTagIds),
  "var(--semantic-oral)"
);

const pair = tagColorsCustom([{ name: "a" }, { name: "b" }]);
assert.notEqual(pair.a, pair.b, "hashed hues are spread apart");
