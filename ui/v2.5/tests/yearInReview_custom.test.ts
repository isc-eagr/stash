import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseYearInReviewYear,
  yearInReviewBusiest,
  yearInReviewChange,
  yearInReviewElapsedDays,
  yearInReviewFilteredPath,
  yearInReviewHourSeries,
  yearInReviewMonthSeries,
  yearInReviewMonths,
  yearInReviewMovers,
  yearInReviewNewcomers,
  yearInReviewOStatsPath,
  yearInReviewPath,
  yearInReviewRanges,
  yearInReviewStatsPath,
  yearInReviewVatoBuckets,
  yearInReviewVideoLength,
  yearInReviewWeekdays,
  yearInReviewYears,
} from "../src/components/YearInReview/yearInReview_custom.ts";

test("the review reads one calendar year by O date and date added", () => {
  assert.deepEqual(yearInReviewRanges(2026), {
    range: { from: "2026-01-01", to: "2026-12-31", field: "O_DATE" },
    before: { from: null, to: "2025-12-31", field: "O_DATE" },
    added: { from: "2026-01-01", to: "2026-12-31", field: "ADDED" },
  });
  assert.equal(yearInReviewPath(2026), "/stats/year/2026");
  assert.equal(
    yearInReviewOStatsPath("/ostats/vato/7", 2026),
    "/ostats/vato/7?statsRange=custom&statsFrom=2026-01-01&statsTo=2026-12-31"
  );
  assert.equal(
    yearInReviewOStatsPath("/ostats/tag/4?oSource=amateur", 2026),
    "/ostats/tag/4?oSource=amateur&statsRange=custom&statsFrom=2026-01-01&statsTo=2026-12-31",
    "an amateur drilldown keeps its source"
  );
  assert.equal(
    yearInReviewStatsPath("/scenestats", 2024, "ADDED" as never, 2),
    "/scenestats?statsRange=custom&statsFrom=2024-02-01&statsTo=2024-02-29&statsDateField=ADDED",
    "a month link ends on the month's last day"
  );
  const filtered = yearInReviewFilteredPath("/vatostats", "vato", {
    category: "height",
    label: "171-175",
    value: "171-175",
  });
  assert.equal(
    new URLSearchParams(filtered.split("?")[1]).get("vatoFilter"),
    '{"category":"height","label":"171-175","value":"171-175"}'
  );
});

test("the year defaults to the latest one with O's", () => {
  const counts = [
    { year: 2026, count: 4 },
    { year: 2024, count: 9 },
    { year: 2025, count: 0 },
    { year: 0, count: 3 },
  ];
  assert.deepEqual(yearInReviewYears(counts), {
    years: [2024, 2026],
    year: 2026,
    previous: 2024,
    next: undefined,
  });
  assert.deepEqual(yearInReviewYears(counts, 2024), {
    years: [2024, 2026],
    year: 2024,
    previous: undefined,
    next: 2026,
  });
  assert.equal(
    yearInReviewYears(counts, 2025).year,
    2026,
    "a year without O's falls back to the latest"
  );
  assert.deepEqual(
    yearInReviewYears(counts, 2025, [2023, 2025]),
    { years: [2023, 2024, 2025, 2026], year: 2025, previous: 2024, next: 2026 },
    "years with scenes added count too"
  );
  assert.deepEqual(yearInReviewYears([]), {
    years: [],
    year: undefined,
    previous: undefined,
    next: undefined,
  });
  assert.equal(parseYearInReviewYear("2026"), 2026);
  assert.equal(parseYearInReviewYear("26"), undefined);
  assert.equal(parseYearInReviewYear(undefined), undefined);
});

test("months are zero-filled from the year's days", () => {
  const months = yearInReviewMonths(
    2026,
    [
      { date: "2026-01-05", count: 2 },
      { date: "2026-01-31", count: 1 },
      { date: "2026-12-31", count: 4 },
      { date: "2025-12-31", count: 9 },
    ],
    "en-GB"
  );
  assert.equal(months.length, 12);
  assert.deepEqual(
    months.map((month) => month.count),
    [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4]
  );
  assert.deepEqual(
    [months[0].key, months[0].label, months[11].month],
    ["01", "Jan", 12]
  );
});

test("weekdays, busiest, buckets and hours", () => {
  const weekdays = yearInReviewWeekdays(
    2026,
    [
      // 2026-01-05 is a Monday, 2026-01-11 a Sunday.
      { date: "2026-01-05", count: 2 },
      { date: "2026-01-12", count: 1 },
      { date: "2026-01-11", count: 4 },
      { date: "2025-12-29", count: 9 },
    ],
    "en-GB"
  );
  assert.deepEqual(
    weekdays.map((day) => day.count),
    [3, 0, 0, 0, 0, 0, 4]
  );
  assert.deepEqual(
    [weekdays[0].label, weekdays[6].longLabel],
    ["Mon", "Sunday"]
  );
  assert.equal(yearInReviewBusiest(weekdays)?.longLabel, "Sunday");
  assert.equal(
    yearInReviewBusiest([
      { count: 2, id: "a" },
      { count: 2, id: "b" },
    ])?.id,
    "a",
    "the earliest wins a tie"
  );
  assert.equal(yearInReviewBusiest([{ count: 0 }]), undefined);
  assert.deepEqual(
    yearInReviewMonthSeries(2026, [5], "en-GB").map((month) => month.count),
    [5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  );

  const buckets = yearInReviewVatoBuckets(
    [{ v: "18" }, { v: undefined }, { v: "9" }, { v: "18" }],
    (item) => item.v,
    (key) => `${key} cm`
  );
  assert.deepEqual(buckets, {
    data: [
      { key: "9", label: "9 cm", count: 1 },
      { key: "18", label: "18 cm", count: 2 },
    ],
    unknownCount: 1,
  });
  assert.equal(yearInReviewVideoLength(5400, "en-GB"), "2 h");
  assert.equal(yearInReviewVideoLength(1171, "en-GB"), "20 min");
  assert.equal(yearInReviewVideoLength(-1, "en-GB"), "0 min");
});

test("new favorites, change and elapsed days", () => {
  const ranked = [{ id: "3" }, { id: "1" }, { id: "2" }];
  assert.deepEqual(
    yearInReviewNewcomers(ranked, ["1"], (item) => item.id),
    [{ id: "3" }, { id: "2" }],
    "vatos with an earlier O are left out and the ranking is kept"
  );

  assert.equal(yearInReviewChange(125, 100, 2025), "+25% vs 2025");
  assert.equal(yearInReviewChange(50, 100, 2025), "−50% vs 2025");
  assert.equal(yearInReviewChange(100, 100, 2025), "0% vs 2025");
  assert.equal(yearInReviewChange(10, 0, 2025), undefined);
  assert.equal(yearInReviewChange(10, undefined, 2025), undefined);

  assert.equal(yearInReviewElapsedDays(2024, new Date(2026, 5, 1)), 366);
  assert.equal(yearInReviewElapsedDays(2026, new Date(2026, 0, 10)), 10);
  assert.equal(yearInReviewElapsedDays(2027, new Date(2026, 0, 10)), 0);
});

test("Year in Review is routed and linked from the stats navigation", () => {
  const read = (path: string) =>
    readFileSync(new URL(path, import.meta.url), "utf8");
  assert.match(read("../src/App.tsx"), /path="\/stats\/year\/:year\?"/);
  assert.ok(
    read("../src/App.tsx").indexOf('path="/stats/year/:year?"') <
      read("../src/App.tsx").indexOf('<Route path="/stats" '),
    "the review route comes before the upstream /stats route"
  );
  assert.match(
    read("../src/components/StatsLinks_custom.tsx"),
    /\/stats\/year/
  );
});

test("O's by hour use local time", () => {
  const at = (hour: number) => new Date(2026, 2, 1, hour, 30).toISOString();
  const hours = yearInReviewHourSeries(
    [{ at: at(23) }, { at: at(23) }, { at: at(0) }, { at: "not a date" }],
    "en-GB"
  );
  assert.equal(hours.length, 24);
  assert.deepEqual(
    [hours[0].count, hours[23].count, hours[12].count],
    [1, 2, 0]
  );
});

test("movers compare shares of each year's O's", () => {
  const key = (item: { id: string }) => item.id;
  const label = (item: { id: string }) => item.id.toUpperCase();
  const { climbing, dropping } = yearInReviewMovers(
    [
      { id: "a", count: 50 },
      { id: "b", count: 10 },
      { id: "new", count: 20 },
      { id: "same", count: 20 },
    ],
    [
      { id: "a", count: 2 },
      { id: "b", count: 5 },
      { id: "gone", count: 2 },
      { id: "same", count: 2 },
    ],
    key,
    label,
    { current: 100, previous: 10 }
  );
  // a: 20% → 50%; new: 0% → 20%; same: 20% → 20% doesn't move.
  assert.deepEqual(
    climbing.map((mover) => [mover.key, Math.round(mover.delta)]),
    [
      ["a", 30],
      ["new", 20],
    ]
  );
  // b: 50% → 10%; gone: 20% → 0%. More O's this year don't lift b.
  assert.deepEqual(
    dropping.map((mover) => [mover.label, Math.round(mover.delta)]),
    [
      ["B", -40],
      ["GONE", -20],
    ]
  );
  assert.deepEqual(
    yearInReviewMovers([{ id: "a", count: 1 }], [], key, label, {
      current: 1,
      previous: 0,
    }),
    { climbing: [], dropping: [] },
    "no movers without a year before"
  );
});
