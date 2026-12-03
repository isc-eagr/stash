import assert from "node:assert/strict";
import {
  plannedTaskProgressFinishDate,
  progressForecast,
  progressPercentage,
  progressToday,
  taskProgressCompletedCount,
} from "../src/components/TaskProgress/progressMath_custom.ts";

assert.equal(
  progressToday(new Date("2026-09-08T02:00:00Z")),
  "2026-09-07",
  "reporting day stays in Mexico City across UTC midnight"
);
assert.equal(
  progressPercentage({
    mode: "BACKLOG",
    goal: 100,
    completed_count: 20,
    current_count: 110,
  }),
  (20 / 130) * 100,
  "incoming work cannot erase recorded completions"
);
assert.equal(
  progressPercentage({
    mode: "FIXED",
    goal: 100,
    completed_count: 40,
    current_count: 80,
  }),
  20,
  "reopening and completing twice does not inflate fixed-batch percentage"
);
assert.equal(
  taskProgressCompletedCount({
    mode: "FIXED",
    goal: 100,
    completed_count: 90,
    current_count: 40,
  }),
  60,
  "fixed-batch summaries count completed baseline items instead of activity events"
);
// Latino Guys Porn To Do on 2026-12-02: 51 completed from Nov 25 through today.
const backlog = progressForecast(
  {
    started_on: "2026-09-23",
    status: "ACTIVE",
    current_count: 339,
    history: [
      { date: "2026-11-24", completed: 90 },
      { date: "2026-11-25", completed: 14 },
      { date: "2026-11-26", completed: 8 },
      { date: "2026-12-01", completed: 5 },
      { date: "2026-12-02", completed: 24 },
    ].map((day) => ({ ...day, incoming: 23, remaining: 339 })),
  },
  "2026-12-02"
);
assert.equal(backlog.days, 7);
assert.equal(
  backlog.rate,
  51 / 7,
  "pace counts today, skips days before the window, and ignores new items"
);
assert.equal(backlog.date, "2027-01-18", "339 left at 7.3 a day");

const tracker = {
  started_on: "2026-09-07",
  status: "ACTIVE",
  current_count: 20,
  history: [
    { date: "2026-09-07", completed: 10, incoming: 1, remaining: 20 },
    { date: "2026-09-10", completed: 5, incoming: 30, remaining: 20 },
  ],
};
const forecast = progressForecast(tracker, "2026-09-10");
assert.equal(forecast.days, 3);
assert.equal(forecast.rate, 5, "a newer tracker divides by its own days");
assert.equal(forecast.date, "2026-09-14");
assert.equal(
  plannedTaskProgressFinishDate(tracker.current_count, 5, "2026-09-10"),
  "2026-09-14",
  "planned finishes are calculated locally from the graph input"
);
assert.equal(
  progressForecast({ ...tracker, status: "PAUSED" }, "2026-09-10").date,
  undefined
);
assert.equal(
  progressForecast(tracker, "2026-09-08").date,
  undefined,
  "insufficient history is not a forecast"
);
