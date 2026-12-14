// CUSTOM: Year in Review. One calendar year: O's by O date, scenes and vatos
// by date added, scenes by release date.
import { StatsDateField } from "src/core/generated-graphql";
import type { StatsDateRangeInput } from "src/core/generated-graphql";
import { writeStatsDateRange } from "src/utils/statsDateRange_custom";
import type { StatsViewFilter } from "src/utils/statsViewState_custom";

export const YEAR_IN_REVIEW_PATH = "/stats/year";

export function yearInReviewPath(year: number) {
  return `${YEAR_IN_REVIEW_PATH}/${year}`;
}

function yearRange(
  year: number,
  field: StatsDateField,
  month?: number
): StatsDateRangeInput {
  if (month === undefined) {
    return { from: `${year}-01-01`, to: `${year}-12-31`, field };
  }
  const mm = String(month).padStart(2, "0");
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${last}`, field };
}

// The year's O's, every O before it (to tell who is new this year), and the
// year by date added and by release date.
export function yearInReviewRanges(year: number): {
  range: StatsDateRangeInput;
  before: StatsDateRangeInput;
  added: StatsDateRangeInput;
} {
  return {
    range: yearRange(year, StatsDateField.ODate),
    before: {
      from: null,
      to: `${year - 1}-12-31`,
      field: StatsDateField.ODate,
    },
    added: yearRange(year, StatsDateField.Added),
  };
}

// Years with O's or with scenes added, oldest first, and the one to show:
// the requested year when it has either, otherwise the latest.
export function yearInReviewYears(
  counts: readonly { year: number; count: number }[],
  requested?: number,
  libraryYears: readonly number[] = []
) {
  const years = Array.from(
    new Set([
      ...counts
        .filter((item) => item.year > 0 && item.count > 0)
        .map((item) => item.year),
      ...libraryYears.filter((item) => item > 0),
    ])
  ).sort((a, b) => a - b);
  const year =
    requested !== undefined && years.includes(requested)
      ? requested
      : years[years.length - 1];
  const index = year === undefined ? -1 : years.indexOf(year);

  return {
    years,
    year,
    previous: index > 0 ? years[index - 1] : undefined,
    next: index >= 0 ? years[index + 1] : undefined,
  };
}

export function parseYearInReviewYear(value?: string) {
  return value && /^\d{4}$/.test(value) ? Number(value) : undefined;
}

export interface IYearInReviewMonth {
  key: string;
  month: number;
  label: string;
  count: number;
}

// Twelve month bars from twelve totals, January first.
export function yearInReviewMonthSeries(
  year: number,
  totals: readonly number[],
  locale: string
): IYearInReviewMonth[] {
  return Array.from({ length: 12 }, (_, index) => ({
    key: String(index + 1).padStart(2, "0"),
    month: index + 1,
    label: new Date(Date.UTC(year, index, 1)).toLocaleString(locale, {
      month: "short",
      timeZone: "UTC",
    }),
    count: totals[index] ?? 0,
  }));
}

// Twelve months, zero-filled, from the year's per-day counts.
export function yearInReviewMonths(
  year: number,
  days: readonly { date: string; count: number }[],
  locale: string
) {
  const totals = Array<number>(12).fill(0);
  days.forEach((day) => {
    if (!day.date.startsWith(`${year}-`)) return;
    const month = Number(day.date.slice(5, 7));
    if (month >= 1 && month <= 12) totals[month - 1] += day.count;
  });
  return yearInReviewMonthSeries(year, totals, locale);
}

// Seven weekday bars, Monday first, from the year's per-day counts.
export function yearInReviewWeekdays(
  year: number,
  days: readonly { date: string; count: number }[],
  locale: string
) {
  const totals = Array<number>(7).fill(0);
  days.forEach((day) => {
    if (!day.date.startsWith(`${year}-`)) return;
    const [y, m, d] = day.date.split("-").map(Number);
    const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
    totals[weekday] += day.count;
  });
  // 2024-01-01 was a Monday.
  return totals.map((count, index) => ({
    key: String(index),
    label: new Date(Date.UTC(2024, 0, 1 + index)).toLocaleString(locale, {
      weekday: "short",
      timeZone: "UTC",
    }),
    longLabel: new Date(Date.UTC(2024, 0, 1 + index)).toLocaleString(locale, {
      weekday: "long",
      timeZone: "UTC",
    }),
    count,
  }));
}

// The item with the highest count; the earliest wins a tie. None when all are 0.
export function yearInReviewBusiest<T extends { count: number }>(
  items: readonly T[]
): T | undefined {
  return items.reduce<T | undefined>(
    (best, item) =>
      item.count > 0 && (!best || item.count > best.count) ? item : best,
    undefined
  );
}

// Ranked items with no O before this year, in their ranked order.
export function yearInReviewNewcomers<T>(
  ranked: readonly T[],
  idsBefore: Iterable<string>,
  id: (item: T) => string
) {
  const known = new Set(idsBefore);
  return ranked.filter((item) => !known.has(id(item)));
}

// "+25% vs 2025"; nothing when the earlier year has nothing to compare with.
export function yearInReviewChange(
  current: number,
  previous: number | undefined,
  previousYear: number
) {
  if (!previous || previous <= 0) return undefined;
  const percent = Math.round(((current - previous) / previous) * 100);
  const sign = percent > 0 ? "+" : percent < 0 ? "−" : "";
  return `${sign}${Math.abs(percent)}% vs ${previousYear}`;
}

// Days of the year that have already happened, for "active days of N".
export function yearInReviewElapsedDays(year: number, today = new Date()) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const now = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1
  );
  return Math.max(0, (Math.min(end, now) - start) / 86_400_000);
}

// A stats page opened from the review keeps the year (or one of its months)
// as its date range, read by the given date field.
export function yearInReviewStatsPath(
  path: string,
  year: number,
  field: StatsDateField = StatsDateField.ODate,
  month?: number
) {
  const range = yearRange(year, field, month);
  const [pathname, search = ""] = path.split("?", 2);
  return `${pathname}${writeStatsDateRange(search, {
    preset: "custom",
    from: range.from ?? undefined,
    to: range.to ?? undefined,
    field,
  })}`;
}

// O Stats pages opened from the review keep the year as their date range.
// O Stats always reads O dates, so the URL leaves the field at its default.
export function yearInReviewOStatsPath(path: string, year: number) {
  return yearInReviewStatsPath(path, year, StatsDateField.Release);
}

// A stats page with one chart filter applied, such as one Vato Stats height.
export function yearInReviewFilteredPath(
  path: string,
  prefix: string,
  filter: StatsViewFilter
) {
  const params = new URLSearchParams();
  params.set(`${prefix}Filter`, JSON.stringify(filter));
  return `${path}?${params.toString()}`;
}

export interface IYearInReviewBucket {
  key: string;
  label: string;
  count: number;
}

// Counts each vato once in his bucket, ordered by the bucket's number.
export function yearInReviewVatoBuckets<T>(
  vatos: readonly T[],
  bucket: (vato: T) => string | undefined,
  label: (key: string) => string = (key) => key
): { data: IYearInReviewBucket[]; unknownCount: number } {
  const counts = new Map<string, number>();
  let unknownCount = 0;
  vatos.forEach((vato) => {
    const key = bucket(vato);
    if (key === undefined) {
      unknownCount += 1;
      return;
    }
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const data = Array.from(counts, ([key, count]) => ({
    key,
    label: label(key),
    count,
  })).sort((a, b) => parseFloat(a.key) - parseFloat(b.key));
  return { data, unknownCount };
}

// Video length for "38 h of video"; minutes under an hour.
export function yearInReviewVideoLength(seconds: number, locale: string) {
  const value = Math.max(0, seconds);
  return value < 3600
    ? `${Math.round(value / 60).toLocaleString(locale)} min`
    : `${Math.round(value / 3600).toLocaleString(locale)} h`;
}

// Twenty-four hour bars (local time) from the year's O moments.
export function yearInReviewHourSeries(
  moments: readonly { at: string }[],
  locale: string
) {
  const totals = Array<number>(24).fill(0);
  moments.forEach((moment) => {
    const at = new Date(moment.at);
    if (!Number.isNaN(at.getTime())) totals[at.getHours()] += 1;
  });
  return totals.map((count, hour) => ({
    key: String(hour),
    hour,
    label: new Date(2024, 0, 1, hour).toLocaleString(locale, {
      hour: "numeric",
    }),
    count,
  }));
}

export interface IYearInReviewMover {
  key: string;
  label: string;
  count: number;
  lastCount: number;
  // Shares of each year's O's, in percent.
  share: number;
  lastShare: number;
  // Percentage points gained (positive) or lost (negative).
  delta: number;
}

// Items whose share of the O's grew or shrank most against the year before.
// Shares, not counts, so a busier year doesn't lift everything.
export function yearInReviewMovers<T extends { count: number }>(
  current: readonly T[],
  previous: readonly T[],
  keyOf: (item: T) => string,
  labelOf: (item: T) => string,
  totals: { current: number; previous: number },
  limit = 5
) {
  if (totals.current <= 0 || totals.previous <= 0) {
    return { climbing: [], dropping: [] };
  }
  const movers = new Map<string, IYearInReviewMover>();
  const entry = (item: T) => {
    const key = keyOf(item);
    const mover = movers.get(key) ?? {
      key,
      label: labelOf(item),
      count: 0,
      lastCount: 0,
      share: 0,
      lastShare: 0,
      delta: 0,
    };
    movers.set(key, mover);
    return mover;
  };
  current.forEach((item) => {
    entry(item).count += item.count;
  });
  previous.forEach((item) => {
    entry(item).lastCount += item.count;
  });
  const all = Array.from(movers.values()).map((mover) => {
    const share = (mover.count / totals.current) * 100;
    const lastShare = (mover.lastCount / totals.previous) * 100;
    return { ...mover, share, lastShare, delta: share - lastShare };
  });
  // Rounded to a tenth so float noise never makes a mover.
  const moved = (mover: IYearInReviewMover) =>
    Math.round(mover.delta * 10) / 10;
  return {
    climbing: all
      .filter((mover) => moved(mover) > 0)
      .sort((a, b) => b.delta - a.delta || b.count - a.count)
      .slice(0, limit),
    dropping: all
      .filter((mover) => moved(mover) < 0)
      .sort((a, b) => a.delta - b.delta || b.lastCount - a.lastCount)
      .slice(0, limit),
  };
}
