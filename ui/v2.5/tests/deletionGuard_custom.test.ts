import assert from "node:assert/strict";
import test from "node:test";
import { deletionGuardRowsCustom } from "../src/components/Shared/deletionGuard_custom.ts";

const vato = (id: string, name: string) => ({
  id,
  name,
  image_path: `/performer/${id}/image`,
});
const ana = vato("1", "Ana");
const beto = vato("2", "Beto");
const cruz = vato("3", "Cruz");

const item = (id: string, extra: object = {}) => ({
  id,
  name: `Item ${id}`,
  o_count: 0,
  tier: null,
  gold_vatos: [],
  last_vatos: [],
  facial_count: 0,
  ...extra,
});

test("items with O's block; the rest warn with every reason", () => {
  const { blocked, warnings } = deletionGuardRowsCustom([
    item("1", { o_count: 2, tier: "gold" }),
    item("2", {
      tier: "royal_sapphire",
      gold_vatos: [ana, beto],
      last_vatos: [cruz],
      facial_count: 1,
    }),
    item("3", { facial_count: 3 }),
    item("4"),
    item("5", { last_vatos: [beto] }),
  ]);
  assert.deepEqual(blocked, [
    {
      id: "1",
      name: "Item 1",
      reasons: [{ label: "2 O's", tone: "o" }],
      vatoReasons: [],
    },
  ]);
  assert.deepEqual(warnings, [
    {
      id: "2",
      name: "Item 2",
      reasons: [
        { label: "1 facial will be lost", tone: "facial" },
        { label: "Royal Sapphire", tone: "royal_sapphire" },
      ],
      vatoReasons: [
        { kind: "gold", label: "Gold+ vatos", vatos: [ana, beto] },
        { kind: "last", label: "Last item for", vatos: [cruz] },
      ],
    },
    {
      id: "3",
      name: "Item 3",
      reasons: [{ label: "3 facials will be lost", tone: "facial" }],
      vatoReasons: [],
    },
    {
      id: "5",
      name: "Item 5",
      reasons: [],
      vatoReasons: [{ kind: "last", label: "Last item for", vatos: [beto] }],
    },
  ]);
});

test("a single O reads singular", () => {
  assert.deepEqual(
    deletionGuardRowsCustom([item("1", { o_count: 1 })]).blocked[0].reasons,
    [{ label: "1 O", tone: "o" }]
  );
});
