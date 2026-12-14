import type * as GQL from "src/core/generated-graphql";
import type { VersatilityCategory } from "./versatilityScale_custom";

type CoPerformersByRole =
  GQL.PerformerCoPerformersMiniImagesQuery["performerCoPerformersByRole"];
export type CardRolePartner =
  CoPerformersByRole["sex_as_top"][number]["performer"];

// CUSTOM: the partners behind one versatility count, most shared scenes first.
export function cardRolePartnersCustom(
  data: CoPerformersByRole | undefined,
  category: VersatilityCategory,
  role: "top" | "bottom"
): CardRolePartner[] {
  return [...(data?.[`${category}_as_${role}`] ?? [])]
    .sort(
      (a, b) =>
        b.scene_count - a.scene_count ||
        a.performer.name.localeCompare(b.performer.name)
    )
    .map((entry) => entry.performer);
}
