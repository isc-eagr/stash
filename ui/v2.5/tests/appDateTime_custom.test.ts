import assert from "node:assert/strict";
import test from "node:test";
import {
  formatAppDateCustom,
  formatAppDateTimeCustom,
  formatAppDayMonthCustom,
  getAppLocaleCustom,
  setAppLocaleCustom,
} from "../src/utils/appLocale_custom.ts";
import TextUtils from "../src/utils/text.ts";

const pad = (value: number) => String(value).padStart(2, "0");
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

test("dates read DD-MMM-YYYY in every locale", () => {
  const previous = getAppLocaleCustom();
  try {
    for (const locale of ["en-GB", "en-US", "es-MX"]) {
      setAppLocaleCustom(locale);
      assert.equal(formatAppDateCustom("2026-12-08"), "08-Dec-2026");
      assert.equal(formatAppDateCustom("2026-09-01"), "01-Sep-2026");
    }
  } finally {
    setAppLocaleCustom(previous);
  }
});

test("partial, empty, and unreadable dates", () => {
  assert.equal(formatAppDateCustom("2026-12"), "Dec-2026");
  assert.equal(formatAppDateCustom("2026"), "2026");
  assert.equal(formatAppDateCustom(""), "");
  assert.equal(formatAppDateCustom(null), "");
  assert.equal(formatAppDateCustom(undefined), "");
  assert.equal(formatAppDateCustom("2026-13-01"), "2026-13-01");
  assert.equal(formatAppDateCustom("soon"), "soon");
  assert.equal(formatAppDateTimeCustom("missing date"), "missing date");
});

test("timestamps use the local day unless asked for UTC", () => {
  const value = "2026-10-28T18:30:00Z";
  const local = new Date(value);
  assert.equal(
    formatAppDateTimeCustom(value),
    `${pad(local.getDate())}-${MONTHS[local.getMonth()]}-${local.getFullYear()} ${pad(
      local.getHours()
    )}:${pad(local.getMinutes())}`
  );
  assert.equal(
    formatAppDateTimeCustom(value, { utc: true }),
    "28-Oct-2026 18:30"
  );
  assert.equal(formatAppDateCustom(value, { utc: true }), "28-Oct-2026");
  assert.equal(
    formatAppDateCustom(Date.UTC(2026, 0, 5), { utc: true }),
    "05-Jan-2026"
  );
  // Date-only values never shift a day or gain a time.
  assert.equal(formatAppDateTimeCustom("2026-03-08"), "08-Mar-2026");
});

test("chart ticks drop the year", () => {
  assert.equal(formatAppDayMonthCustom("2026-12-08"), "08-Dec");
  assert.equal(formatAppDayMonthCustom("2026-12"), "Dec-2026");
});

test("shared text helpers follow the same format", () => {
  const intl = undefined as never;
  assert.equal(TextUtils.formatDate(intl, "2026-12-08"), "08-Dec-2026");
  assert.equal(TextUtils.formatFuzzyDate(intl, "1999-07"), "Jul-1999");
  assert.equal(TextUtils.formatFuzzyDate(intl, "1999"), "1999");
  assert.equal(
    TextUtils.formatDateTime(intl, "2026-10-28T18:30:00Z", true),
    "28-Oct-2026 18:30"
  );
});
