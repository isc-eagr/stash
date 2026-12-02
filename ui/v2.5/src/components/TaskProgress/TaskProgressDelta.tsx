import React from "react";
import { useIntl } from "react-intl";
import { useProgressText } from "./progressView_custom";

interface ICompareProps {
  current: number;
  previous: number;
  /** Untranslated comparison label such as "vs last week". */
  label: string;
  /** Shows the label only as a tooltip, for tight table cells. */
  compact?: boolean;
}

/** Change in item count against the previous period. */
export const TaskProgressItemsDelta: React.FC<ICompareProps> = ({
  current,
  previous,
  label,
  compact,
}) => {
  const intl = useIntl();
  const t = useProgressText();
  const delta = current - previous;
  const direction = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  return (
    <small
      className={`progress-delta progress-delta-${direction}`}
      title={compact ? t(label) : undefined}
    >
      {direction === "up" ? "▲ " : direction === "down" ? "▼ " : "="}
      {direction === "flat" ? "" : intl.formatNumber(Math.abs(delta))}
      {!compact && <span> {t(label)}</span>}
    </small>
  );
};
