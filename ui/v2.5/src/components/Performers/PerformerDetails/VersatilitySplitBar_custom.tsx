import React from "react";
import cx from "classnames";
import type { PerformerVersatility } from "./versatilityScale_custom";

// CUSTOM: two-tone versatility bar. The green bottom piece and the blue top
// piece are sized by the share itself and each holds its own count or
// percentage; a side with no share has no piece.
export const VersatilitySplitBar: React.FC<{
  versatility: PerformerVersatility;
  summary: string;
  bottom?: React.ReactNode;
  top?: React.ReactNode;
  className?: string;
}> = ({ versatility, summary, bottom, top, className }) => (
  <span
    aria-label={summary}
    className={cx("versatility-split", className)}
    role="group"
    title={summary}
  >
    {versatility.topShare < 1 && (
      <span
        className="versatility-split__piece is-bottom"
        style={{ flexGrow: 1 - versatility.topShare }}
      >
        {bottom}
      </span>
    )}
    {versatility.topShare > 0 && (
      <span
        className="versatility-split__piece is-top"
        style={{ flexGrow: versatility.topShare }}
      >
        {top}
      </span>
    )}
  </span>
);
