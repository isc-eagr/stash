export function formatSceneOOrdinalLabelCustom(ordinal: number): string {
  const suffix =
    ordinal % 100 >= 11 && ordinal % 100 <= 13
      ? "th"
      : ({ 1: "st", 2: "nd", 3: "rd" }[ordinal % 10] ?? "th");

  return `${ordinal}${suffix} O`;
}

// The points chip on an O event card: "+2 pts", or "0 pts" for an O that
// adds nothing.
export function formatOPointsLabelCustom(points: number): string {
  return points > 0 ? `+${points} pts` : "0 pts";
}

export function shouldShowSceneOOrdinalChipCustom(
  isFirstForScene: boolean
): boolean {
  return !isFirstForScene;
}
