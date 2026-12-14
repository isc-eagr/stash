import CryptoJS from "crypto-js";
import { ACTIVITY_PIE_COLORS } from "src/components/Shared/activityColors_custom";

// CUSTOM: marker tag colors shared by the scrubber, the marker panel, and the
// tag editor. A color set on the tag wins, then the sex/oral/solo role colors,
// then upstream's hashed hues, spread apart among the remaining tags.

export interface ITagColorSourceCustom {
  id?: string;
  name: string;
  color?: string | null;
}

export interface IActivityRoleTagIdsCustom {
  sexTagId?: string;
  oralTagId?: string;
  soloTagId?: string;
}

export function activityTagColorCustom(
  tagId: string | undefined,
  roleTagIds?: IActivityRoleTagIdsCustom
): string | undefined {
  if (!tagId || !roleTagIds) return;
  if (tagId === roleTagIds.sexTagId) return ACTIVITY_PIE_COLORS.sex;
  if (tagId === roleTagIds.oralTagId) return ACTIVITY_PIE_COLORS.oral;
  if (tagId === roleTagIds.soloTagId) return ACTIVITY_PIE_COLORS.solo;
}

// Colors keyed by tag name, as the scrubber looks them up.
export function tagColorsCustom(
  tags: ITagColorSourceCustom[],
  roleTagIds?: IActivityRoleTagIdsCustom
): Record<string, string> {
  const colors: Record<string, string> = {};
  const baseHues: Record<string, number> = {};

  for (const tag of tags) {
    if (tag.name in colors || tag.name in baseHues) continue;
    const fixed = tag.color || activityTagColorCustom(tag.id, roleTagIds);
    if (fixed) colors[tag.name] = fixed;
    else baseHues[tag.name] = baseHue(tag.name);
  }

  const hues = adjustHues(baseHues);
  for (const name of Object.keys(hues)) colors[name] = hueToColor(hues[name]);
  return colors;
}

export function autoTagColorCustom(
  tag: ITagColorSourceCustom,
  roleTagIds?: IActivityRoleTagIdsCustom
): string {
  return tagColorsCustom([{ ...tag, color: null }], roleTagIds)[tag.name];
}

// Upstream's hue math, moved here from ScenePlayer/markers.ts.

function baseHue(tag: string): number {
  const hashHex = CryptoJS.SHA256(tag).toString(CryptoJS.enc.Hex);
  return Number(BigInt(`0x${hashHex}`) % BigInt(360));
}

// Minimum acceptable hue difference based on number of tags
function calculateDeltaMin(N: number): number {
  const maxDeltaNeeded = 35;
  let scalingFactor: number;

  if (N <= 4) {
    scalingFactor = 0.8;
  } else if (N <= 10) {
    scalingFactor = 0.6;
  } else {
    scalingFactor = 0.4;
  }

  return Math.min((360 / N) * scalingFactor, maxDeltaNeeded);
}

// Adjust hues to ensure minimum difference
function adjustHues(baseHues: Record<string, number>): Record<string, number> {
  const adjustedHues: Record<string, number> = {};
  const tags = Object.keys(baseHues);
  const N = tags.length;
  if (N === 0) return adjustedHues;
  const deltaMin = calculateDeltaMin(N);

  const sortedTags = tags.sort((a, b) => baseHues[a] - baseHues[b]);
  const unwrappedHues = sortedTags.map((tag) => baseHues[tag]);

  // Unwrap hues to handle circular nature
  for (let i = 1; i < N; i++) {
    if (unwrappedHues[i] <= unwrappedHues[i - 1]) {
      unwrappedHues[i] += 360;
    }
  }

  for (let i = 1; i < N; i++) {
    const requiredHue = unwrappedHues[i - 1] + deltaMin;
    if (unwrappedHues[i] < requiredHue) {
      unwrappedHues[i] = requiredHue;
    }
  }

  // Handle wrap-around difference
  const endGap = unwrappedHues[0] + 360 - unwrappedHues[N - 1];
  if (endGap < deltaMin) {
    const adjustmentNeeded = (deltaMin - endGap) / 2;
    unwrappedHues[0] = Math.max(
      unwrappedHues[0] - adjustmentNeeded,
      unwrappedHues[1] - 360 + deltaMin
    );
    unwrappedHues[N - 1] += adjustmentNeeded;
  }

  for (let i = 0; i < N; i++) {
    adjustedHues[sortedTags[i]] = unwrappedHues[i] % 360;
  }
  return adjustedHues;
}

// Hue to "#rrggbbaa"
function hueToColor(hue: number): string {
  const rgb = hsvToRgb(hue / 360.0, 0.65, 0.95);
  const alpha = 0.6;
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}${toHex(
    Math.round(alpha * 255)
  )}`;
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);

  const rgb: Array<[number, number, number]> = [
    [v, t, p],
    [q, v, p],
    [p, v, t],
    [p, q, v],
    [t, p, v],
    [v, p, q],
  ];
  const [r, g, b] = rgb[i % 6];
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function toHex(value: number): string {
  return value.toString(16).padStart(2, "0");
}
