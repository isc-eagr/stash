import React from "react";
import cx from "classnames";
import type { PlannerReminderLevel } from "./plannerReminders_custom";

/** Small pill colored like the reminder toasts. */
export const PlannerStatus: React.FC<
  React.PropsWithChildren<{ level?: PlannerReminderLevel; ok?: boolean }>
> = ({ level, ok, children }) => (
  <span
    className={cx("planner-status", {
      [`planner-status-${level}`]: level,
      "planner-status-ok": ok && !level,
    })}
  >
    {children}
  </span>
);
