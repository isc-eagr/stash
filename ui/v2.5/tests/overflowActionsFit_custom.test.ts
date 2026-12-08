import assert from "node:assert/strict";
import test from "node:test";
import { countFittingActionsCustom } from "../src/components/Shared/overflowActionsFit_custom.ts";

test("every action shows when they all fit, without the ... toggle", () => {
  assert.equal(countFittingActionsCustom(200, [80, 70, 50], 40), 3);
});

test("actions that do not fit leave room for the ... toggle", () => {
  // 80 + 70 + 40 (toggle) = 190 fits; adding 50 would not.
  assert.equal(countFittingActionsCustom(199, [80, 70, 50], 40), 2);
  assert.equal(countFittingActionsCustom(150, [80, 70, 50], 40), 1);
});

test("all actions move into the menu when only the toggle fits", () => {
  assert.equal(countFittingActionsCustom(60, [80, 70], 40), 0);
});
