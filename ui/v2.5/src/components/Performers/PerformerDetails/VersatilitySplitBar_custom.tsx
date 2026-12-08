import React from "react";
import cx from "classnames";
import { HoverPopover } from "src/components/Shared/HoverPopover";
import type { PerformerVersatility } from "./versatilityScale_custom";

// CUSTOM: two-tone versatility bar. The green bottom piece and the blue top
// piece are sized by the share itself and each holds its own count or
// percentage; a side with no share has no piece. A piece with hover content
// opens it as a popover anywhere over the piece.
export const VersatilitySplitBar: React.FC<{
  versatility: PerformerVersatility;
  summary: string;
  bottom?: React.ReactNode;
  top?: React.ReactNode;
  bottomHover?: JSX.Element;
  topHover?: JSX.Element;
  className?: string;
}> = ({
  versatility,
  summary,
  bottom,
  top,
  bottomHover,
  topHover,
  className,
}) => {
  const piece = (
    role: "bottom" | "top",
    share: number,
    content: React.ReactNode,
    hover: JSX.Element | undefined
  ) => {
    const pieceClassName = `versatility-split__piece is-${role}`;
    const style = { flexGrow: share };
    return hover ? (
      <HoverPopover
        className={pieceClassName}
        content={hover}
        placement="bottom"
        popoverClassName="performer-partner-hover-popover"
        style={style}
      >
        {content}
      </HoverPopover>
    ) : (
      <span className={pieceClassName} style={style}>
        {content}
      </span>
    );
  };

  return (
    <span
      aria-label={summary}
      className={cx("versatility-split", className)}
      role="group"
      // The partner popover replaces the plain tooltip.
      title={bottomHover || topHover ? undefined : summary}
    >
      {versatility.topShare < 1 &&
        piece("bottom", 1 - versatility.topShare, bottom, bottomHover)}
      {versatility.topShare > 0 &&
        piece("top", versatility.topShare, top, topHover)}
    </span>
  );
};
