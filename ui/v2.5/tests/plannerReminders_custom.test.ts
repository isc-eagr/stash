import assert from "node:assert/strict";

import {
  plannerAddMonths,
  plannerAgeText,
  plannerBackupReminder,
  plannerDayString,
  plannerReminders,
  plannerStudioAgeLevel,
  plannerStudioReminder,
  plannerStudioReminders,
  plannerSubscriptionReminder,
} from "../src/components/Planner/plannerReminders_custom.ts";

const at = (day: string, hour = 9, minute = 0) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour, minute);
};
const sub = (cancel_by: string | null) => ({
  id: "7",
  name: "Site",
  cancel_by,
});

// Subscriptions: nothing before 5 days out or without a cancel-by date.
assert.equal(
  plannerSubscriptionReminder(sub("2026-12-10"), at("2026-12-04")),
  undefined
);
assert.equal(
  plannerSubscriptionReminder(sub(null), at("2026-12-04")),
  undefined
);

// Yellow once a day on days 5, 4 and 3.
const yellow = plannerSubscriptionReminder(
  sub("2026-12-09"),
  at("2026-12-04", 1)
);
assert.equal(yellow?.level, "yellow");
assert.equal(yellow?.key, "subscription:7");
assert.equal(yellow?.title, "Cancel Site");
assert.equal(yellow?.detail, "5 days left");
assert.equal(
  plannerSubscriptionReminder(sub("2026-12-09"), at("2026-12-04", 23))?.slot,
  yellow?.slot,
  "one yellow per day"
);
assert.equal(
  plannerSubscriptionReminder(sub("2026-12-07"), at("2026-12-04"))?.level,
  "yellow"
);

// Orange three times a day on days 2 and 1.
const orangeSlots = new Set(
  Array.from({ length: 24 }, (_, hour) =>
    plannerSubscriptionReminder(sub("2026-12-06"), at("2026-12-04", hour))
  ).map((r) => {
    assert.equal(r?.level, "orange");
    return r?.slot;
  })
);
assert.equal(orangeSlots.size, 3);
assert.equal(
  plannerSubscriptionReminder(sub("2026-12-05"), at("2026-12-04"))?.detail,
  "Tomorrow"
);

// Red every 2 hours on the day, and after it until the date is cleared.
const redSlots = new Set(
  Array.from({ length: 24 }, (_, hour) =>
    plannerSubscriptionReminder(sub("2026-12-04"), at("2026-12-04", hour))
  ).map((r) => {
    assert.equal(r?.level, "red");
    return r?.slot;
  })
);
assert.equal(redSlots.size, 12);
const overdue = plannerSubscriptionReminder(
  sub("2026-12-02"),
  at("2026-12-04")
);
assert.equal(overdue?.level, "red");
assert.equal(overdue?.detail, "2 days overdue");
assert.notEqual(
  overdue?.slot,
  plannerSubscriptionReminder(sub("2026-12-02"), at("2026-12-05"))?.slot,
  "overdue reminders keep coming on later days"
);

// Moving the date restarts the schedule.
assert.notEqual(
  plannerSubscriptionReminder(sub("2026-12-08"), at("2026-12-04"))?.slot,
  plannerSubscriptionReminder(sub("2026-12-09"), at("2026-12-05"))?.slot
);

// Month math clamps to the month's end.
assert.equal(
  plannerDayString(plannerAddMonths(at("2026-08-31"), 6)),
  "2027-02-28"
);

// Backup: nothing before 6 months.
assert.equal(plannerBackupReminder("2026-06-05", at("2026-12-04")), undefined);
assert.equal(plannerBackupReminder(null, at("2026-12-04")), undefined);

// Yellow weekly from 6 months.
const backupYellow = plannerBackupReminder("2026-06-04", at("2026-12-04"));
assert.equal(backupYellow?.level, "yellow");
assert.equal(backupYellow?.detail, "Last one was 6 months ago");
const weekSlots = new Set(
  Array.from(
    { length: 14 },
    (_, d) =>
      plannerBackupReminder("2026-06-04", new Date(2026, 11, 4 + d, 12))?.slot
  )
);
assert.equal(weekSlots.size, 2, "one yellow per week");

// Orange three times a week from 9 months.
const orangeWeek = new Set(
  Array.from({ length: 7 }, (_, d) => {
    const r = plannerBackupReminder(
      "2026-03-04",
      new Date(2026, 11, 4 + d, 12)
    );
    assert.equal(r?.level, "orange");
    return r?.slot;
  })
);
assert.equal(orangeWeek.size, 3);

// Red daily from 12 months.
const redDays = new Set(
  Array.from({ length: 5 }, (_, d) => {
    const r = plannerBackupReminder(
      "2025-12-04",
      new Date(2026, 11, 4 + d, 12)
    );
    assert.equal(r?.level, "red");
    return r?.slot;
  })
);
assert.equal(redDays.size, 5);
assert.equal(plannerAgeText("2026-11-20", at("2026-12-04")), "14 days");

// Everything due at once.
assert.deepEqual(
  plannerReminders(
    [sub("2026-12-04"), { id: "8", name: "Far", cancel_by: "2027-01-01" }],
    "2025-01-01",
    at("2026-12-04")
  ).map((r) => r.key),
  ["subscription:7", "backup"]
);
assert.equal(plannerAgeText("2023-06-01", at("2026-12-04")), "3 years");

// Studio age colors: green under 4 months, yellow 4-8, orange 8-12, red 12+.
assert.equal(plannerStudioAgeLevel("2026-08-05", at("2026-12-04")), "green");
assert.equal(plannerStudioAgeLevel("2026-08-04", at("2026-12-04")), "yellow");
assert.equal(plannerStudioAgeLevel("2026-04-05", at("2026-12-04")), "yellow");
assert.equal(plannerStudioAgeLevel("2026-04-04", at("2026-12-04")), "orange");
assert.equal(plannerStudioAgeLevel("2025-12-05", at("2026-12-04")), "orange");
assert.equal(plannerStudioAgeLevel("2025-12-04", at("2026-12-04")), "red");
assert.equal(plannerStudioAgeLevel("", at("2026-12-04")), undefined);

// Studio toasts: resubscribe only, from 12 months, a new slot every 2 weeks.
const studio = (last_subscribed_on: string | null, resubscribe = true) => ({
  id: "3",
  resubscribe,
  last_subscribed_on,
  studio: { name: "Studio" },
});
assert.equal(
  plannerStudioReminder(studio("2025-12-05"), at("2026-12-04")),
  undefined
);
assert.equal(
  plannerStudioReminder(studio("2025-12-04", false), at("2026-12-04")),
  undefined
);
assert.equal(plannerStudioReminder(studio(null), at("2026-12-04")), undefined);
assert.deepEqual(
  plannerStudioReminder(studio("2025-12-04"), at("2026-12-04")),
  {
    key: "studio:3",
    slot: "2025-12-04:0",
    level: "red",
    title: "Resubscribe to Studio",
    detail: "Last subscription was 12 months ago",
    tab: "studios",
  }
);
assert.equal(
  plannerStudioReminder(studio("2025-12-04"), at("2026-12-17"))?.slot,
  "2025-12-04:0"
);
assert.equal(
  plannerStudioReminder(studio("2025-12-04"), at("2026-12-18"))?.slot,
  "2025-12-04:1"
);
assert.deepEqual(
  plannerStudioReminders(
    [studio("2025-01-01"), { ...studio("2026-11-01"), id: "4" }],
    at("2026-12-04")
  ).map((r) => r.key),
  ["studio:3"]
);
