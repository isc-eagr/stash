import React from "react";
import { PatchComponent } from "src/patch";
import { formatAppDateCustom } from "src/utils/appLocale_custom"; // CUSTOM

// CUSTOM: dates read DD-MMM-YYYY (08-Dec-2026); year or year/month dates keep
// what they have (2026, Dec-2026).
export const FormattedDate: React.FC<{
  value: string | number | Date | undefined;
}> = PatchComponent("Date", ({ value }) => (
  <>{formatAppDateCustom(value, { utc: true })}</>
));
