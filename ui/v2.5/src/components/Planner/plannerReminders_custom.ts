// CUSTOM: Planner reminder schedule. Dates are local calendar days
// (YYYY-MM-DD). Each reminder has a slot; a new slot means a new toast.

export type PlannerReminderLevel = "yellow" | "orange" | "red";

export interface IPlannerReminder {
  key: string;
  slot: string;
  level: PlannerReminderLevel;
  title: string;
  detail: string;
  /** Planner tab the toast opens; defaults to reminders. */
  tab?: "studios";
}

export interface IPlannerSubscriptionLike {
  id: string;
  name: string;
  cancel_by?: string | null;
}

export interface IPlannerStudioLike {
  id: string;
  resubscribe: boolean;
  last_subscribed_on?: string | null;
  studio: { name: string };
}

const dayMs = 86400000;

export function parsePlannerDay(value?: string | null): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function plannerDayString(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole calendar days from `from` to `to`, ignoring time of day and DST. */
export function plannerDaysBetween(from: Date, to: Date): number {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / dayMs);
}

/** The date `months` calendar months later, clamped to the month's last day. */
export function plannerAddMonths(date: Date, months: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(
    target.getFullYear(),
    target.getMonth() + 1,
    0
  ).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

/** Days until the cancel-by date; negative once it has passed. */
export function plannerDaysLeft(
  cancelBy: string | null | undefined,
  now: Date
): number | undefined {
  const day = parsePlannerDay(cancelBy);
  return day ? plannerDaysBetween(now, day) : undefined;
}

export function plannerSubscriptionLevel(
  daysLeft: number | undefined
): PlannerReminderLevel | undefined {
  if (daysLeft === undefined || daysLeft > 5) return undefined;
  if (daysLeft >= 3) return "yellow";
  if (daysLeft >= 1) return "orange";
  return "red";
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function plannerSubscriptionDueText(daysLeft: number): string {
  if (daysLeft > 1) return `${plural(daysLeft, "day")} left`;
  if (daysLeft === 1) return "Tomorrow";
  if (daysLeft === 0) return "Today";
  return `${plural(-daysLeft, "day")} overdue`;
}

/**
 * Yellow once a day 5 to 3 days out, orange three times a day 2 and 1 days
 * out, then red every 2 hours from the cancel-by day until it is cleared.
 */
export function plannerSubscriptionReminder(
  subscription: IPlannerSubscriptionLike,
  now: Date
): IPlannerReminder | undefined {
  const daysLeft = plannerDaysLeft(subscription.cancel_by, now);
  const level = plannerSubscriptionLevel(daysLeft);
  if (daysLeft === undefined || !level) return undefined;
  const base = `${subscription.cancel_by}:${daysLeft}`;
  const slot =
    level === "yellow"
      ? base
      : level === "orange"
        ? `${base}:${Math.floor(now.getHours() / 8)}`
        : `${base}:${Math.floor(now.getHours() / 2)}`;
  return {
    key: `subscription:${subscription.id}`,
    slot,
    level,
    title: `Cancel ${subscription.name}`,
    detail: plannerSubscriptionDueText(daysLeft),
  };
}

const backupLevels: [PlannerReminderLevel, number][] = [
  ["red", 12],
  ["orange", 9],
  ["yellow", 6],
];

/** The backup's level and the days since that level began. */
function plannerBackupStage(
  lastBackup: string | null | undefined,
  now: Date
): { level: PlannerReminderLevel; days: number } | undefined {
  const day = parsePlannerDay(lastBackup);
  if (!day) return undefined;
  for (const [level, months] of backupLevels) {
    const days = plannerDaysBetween(plannerAddMonths(day, months), now);
    if (days >= 0) return { level, days };
  }
  return undefined;
}

export function plannerBackupLevel(
  lastBackup: string | null | undefined,
  now: Date
): PlannerReminderLevel | undefined {
  return plannerBackupStage(lastBackup, now)?.level;
}

/** Time since a date, such as "12 days", "7 months" or "2 years". */
export function plannerAgeText(since: string, now: Date): string {
  const day = parsePlannerDay(since);
  if (!day) return "";
  let months = 0;
  while (plannerAddMonths(day, months + 1) <= now) months++;
  if (months >= 24) return plural(Math.floor(months / 12), "year");
  if (months >= 1) return plural(months, "month");
  return plural(Math.max(0, plannerDaysBetween(day, now)), "day");
}

export type PlannerStudioAgeLevel = "green" | PlannerReminderLevel;

/** Studio subscription age: green under 4 months, then yellow, orange, red at 4, 8, 12. */
export function plannerStudioAgeLevel(
  since: string,
  now: Date
): PlannerStudioAgeLevel | undefined {
  const day = parsePlannerDay(since);
  if (!day) return undefined;
  if (plannerAddMonths(day, 12) <= now) return "red";
  if (plannerAddMonths(day, 8) <= now) return "orange";
  if (plannerAddMonths(day, 4) <= now) return "yellow";
  return "green";
}

/** Red every 2 weeks once a resubscribe studio's last subscription is 12+ months old. */
export function plannerStudioReminder(
  record: IPlannerStudioLike,
  now: Date
): IPlannerReminder | undefined {
  const since = record.last_subscribed_on;
  const day = parsePlannerDay(since);
  if (!record.resubscribe || !day) return undefined;
  const days = plannerDaysBetween(plannerAddMonths(day, 12), now);
  if (days < 0) return undefined;
  return {
    key: `studio:${record.id}`,
    slot: `${since}:${Math.floor(days / 14)}`,
    level: "red",
    title: `Resubscribe to ${record.studio.name}`,
    detail: `Last subscription was ${plannerAgeText(since!, now)} ago`,
    tab: "studios",
  };
}

export function plannerStudioReminders(
  records: readonly IPlannerStudioLike[],
  now: Date
): IPlannerReminder[] {
  return records
    .map((r) => plannerStudioReminder(r, now))
    .filter((r): r is IPlannerReminder => !!r);
}

/**
 * Yellow weekly after 6 months, orange three times a week after 9 months,
 * red daily after 12 months, each counted from the day its level begins.
 */
export function plannerBackupReminder(
  lastBackup: string | null | undefined,
  now: Date
): IPlannerReminder | undefined {
  const stage = plannerBackupStage(lastBackup, now);
  if (!stage) return undefined;
  const { level, days } = stage;
  const period =
    level === "yellow"
      ? Math.floor(days / 7)
      : level === "orange"
        ? Math.floor((days * 3) / 7)
        : days;
  return {
    key: "backup",
    slot: `${lastBackup}:${level}:${period}`,
    level,
    title: "Physical backup due",
    detail: `Last one was ${plannerAgeText(lastBackup!, now)} ago`,
  };
}

export function plannerReminders(
  subscriptions: readonly IPlannerSubscriptionLike[],
  lastBackup: string | null | undefined,
  now: Date
): IPlannerReminder[] {
  return [
    ...subscriptions.map((s) => plannerSubscriptionReminder(s, now)),
    plannerBackupReminder(lastBackup, now),
  ].filter((r): r is IPlannerReminder => !!r);
}
