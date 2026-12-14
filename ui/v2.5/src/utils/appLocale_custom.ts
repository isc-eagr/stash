// CUSTOM: Display formatting follows the app locale, independently of the browser.
let applicationLocale = "en-GB";
export function setAppLocaleCustom(locale: string) {
  try {
    applicationLocale = new Intl.NumberFormat(locale).resolvedOptions().locale;
  } catch {
    applicationLocale = "en-GB";
  }
}
export function getAppLocaleCustom() {
  return applicationLocale;
}
export function formatAppDecimalCustom(value: number, digits: number) {
  return value.toLocaleString(applicationLocale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// CUSTOM: Every displayed date reads DD-MMM-YYYY (08-Dec-2026), whatever the locale.
const APP_MONTHS_CUSTOM = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type AppDateValueCustom = string | number | Date | null | undefined;

interface IAppDateOptionsCustom {
  // Read timestamps on the UTC calendar instead of the local one.
  utc?: boolean;
}

function padAppDateCustom(value: number) {
  return String(value).padStart(2, "0");
}

function appMonthCustom(month: number) {
  return APP_MONTHS_CUSTOM[month - 1];
}

function parseAppDateCustom(value: Date | number | string, utc: boolean) {
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return utc
    ? {
        year: parsed.getUTCFullYear(),
        month: parsed.getUTCMonth() + 1,
        day: parsed.getUTCDate(),
        hour: parsed.getUTCHours(),
        minute: parsed.getUTCMinutes(),
      }
    : {
        year: parsed.getFullYear(),
        month: parsed.getMonth() + 1,
        day: parsed.getDate(),
        hour: parsed.getHours(),
        minute: parsed.getMinutes(),
      };
}

// Date-only values (YYYY, YYYY-MM, YYYY-MM-DD) keep their calendar day in every
// time zone; partial ones show what they have (Dec-2026, 2026).
export function formatAppDateCustom(
  value: AppDateValueCustom,
  { utc = false }: IAppDateOptionsCustom = {}
): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string") {
    const match = value.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
    if (match) {
      const [, year, month, day] = match;
      if (!month) return year;
      if (!appMonthCustom(Number(month))) return value;
      return day
        ? `${day}-${appMonthCustom(Number(month))}-${year}`
        : `${appMonthCustom(Number(month))}-${year}`;
    }
  }
  const parts = parseAppDateCustom(value, utc);
  if (!parts) return String(value);
  return `${padAppDateCustom(parts.day)}-${appMonthCustom(parts.month)}-${
    parts.year
  }`;
}

// DD-MMM-YYYY HH:mm on a 24-hour clock; date-only values show just the date.
export function formatAppDateTimeCustom(
  value: AppDateValueCustom,
  { utc = false }: IAppDateOptionsCustom = {}
): string {
  if (typeof value === "string" && /^\d{4}(-\d{2}){0,2}$/.test(value)) {
    return formatAppDateCustom(value);
  }
  const date = formatAppDateCustom(value, { utc });
  const parts =
    value === null || value === undefined || value === ""
      ? undefined
      : parseAppDateCustom(value, utc);
  if (!parts) return date;
  return `${date} ${padAppDateCustom(parts.hour)}:${padAppDateCustom(
    parts.minute
  )}`;
}

// Compact DD-MMM for chart ticks where the year is already clear.
export function formatAppDayMonthCustom(value: AppDateValueCustom): string {
  const date = formatAppDateCustom(value);
  return /^\d{2}-[A-Z][a-z]{2}-\d{4}$/.test(date) ? date.slice(0, 6) : date;
}
