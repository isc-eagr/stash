// CUSTOM: Deletion guard. Items with O's can't be deleted; metallic items,
// items with a Gold+ vato, a vato's last item, and scenes with a facial need
// a confirmed warning.

export interface IDeletionGuardVatoCustom {
  id: string;
  name: string;
  image_path?: string | null;
}

export interface IDeletionGuardItemCustom {
  id: string;
  name: string;
  o_count: number;
  tier?: string | null;
  gold_vatos: IDeletionGuardVatoCustom[];
  last_vatos: IDeletionGuardVatoCustom[];
  facial_count: number;
}

export interface IDeletionGuardRowCustom {
  id: string;
  name: string;
  reasons: string[];
  // Vato reasons, shown with each vato's portrait.
  vatoReasons: { label: string; vatos: IDeletionGuardVatoCustom[] }[];
}

const TIER_LABELS_CUSTOM: Record<string, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  royal_sapphire: "Royal Sapphire",
};

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

export function deletionGuardRowsCustom(items: IDeletionGuardItemCustom[]) {
  const blocked: IDeletionGuardRowCustom[] = [];
  const warnings: IDeletionGuardRowCustom[] = [];
  for (const item of items) {
    if (item.o_count > 0) {
      blocked.push({
        id: item.id,
        name: item.name,
        reasons: [plural(item.o_count, "O", "O's")],
        vatoReasons: [],
      });
      continue;
    }
    const reasons: string[] = [];
    // A lost facial leads: it's the reason most worth stopping for.
    if (item.facial_count > 0)
      reasons.push(
        item.facial_count === 1
          ? "1 facial will be lost"
          : `${item.facial_count} facials will be lost`
      );
    if (item.tier) reasons.push(TIER_LABELS_CUSTOM[item.tier] ?? item.tier);
    const vatoReasons = [
      { label: "Gold+ vatos", vatos: item.gold_vatos },
      { label: "Last item for", vatos: item.last_vatos },
    ].filter((reason) => reason.vatos.length > 0);
    if (reasons.length || vatoReasons.length)
      warnings.push({ id: item.id, name: item.name, reasons, vatoReasons });
  }
  return { blocked, warnings };
}
