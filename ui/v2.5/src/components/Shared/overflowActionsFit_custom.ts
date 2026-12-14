// How many actions fit in the width, leaving room for the ... toggle when
// some do not. Widths include each button's trailing gap.
export function countFittingActionsCustom(
  available: number,
  widths: number[],
  toggleWidth: number
) {
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total <= available) return widths.length;
  let used = toggleWidth;
  let count = 0;
  for (const width of widths) {
    if (used + width > available) break;
    used += width;
    count++;
  }
  return count;
}
