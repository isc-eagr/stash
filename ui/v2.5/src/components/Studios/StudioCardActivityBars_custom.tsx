import React from "react";
import { faLayerGroup, faStar } from "@fortawesome/free-solid-svg-icons";
import type { StudioActivityStats } from "src/core/generated-graphql";
import { Icon } from "src/components/Shared/Icon";
import { ACTIVITY_PIE_COLORS } from "src/components/Shared/activityColors_custom";
import { getPartitionPercentagesCustom } from "src/components/Shared/activityTypePercentages_custom";
import { tintedSegmentStyleCustom } from "src/components/Shared/tintedSegment_custom";
import TextUtils from "src/utils/text";

import "src/components/Performers/PerformerDetails/versatilityScale_custom.scss";
import "./studioCardActivityBars_custom.scss";

interface ISegment {
  key: string;
  label: string;
  seconds: number;
  percent: number;
  color: string;
}

// Narrower pieces keep their color but drop the percentage.
const MIN_LABEL_PERCENT = 12;

const BarRow: React.FC<{
  label: string;
  icon: React.ReactNode;
  segments: ISegment[];
}> = ({ label, icon, segments }) => {
  const shown = segments.filter((segment) => segment.seconds > 0);
  if (shown.length === 0) return null;

  const summary = shown
    .map((segment) => `${segment.label} ${segment.percent}%`)
    .join(", ");

  return (
    <div className="performer-card-versatility-row studio-card-bars__row">
      <span className="performer-card-versatility-icon" title={label}>
        {icon}
      </span>
      <span
        aria-label={`${label}: ${summary}`}
        className="versatility-split performer-card-versatility-track studio-card-bars__track"
        role="group"
      >
        {shown.map((segment) => (
          <span
            className="versatility-split__piece studio-card-bars__piece"
            key={segment.key}
            style={tintedSegmentStyleCustom(segment.color, {
              flexGrow: segment.seconds,
            })}
            title={`${segment.label}: ${segment.percent}% (${TextUtils.secondsToTimestamp(segment.seconds)})`}
          >
            {segment.percent >= MIN_LABEL_PERCENT
              ? `${segment.percent}%`
              : null}
          </span>
        ))}
      </span>
    </div>
  );
};

// CUSTOM: Activity Type and Quality on studio cards, drawn like the vato
// card Versatility strips: row icon, then the split bar with each share's
// percentage inside its piece; exact times in each piece's tooltip.
export const StudioCardActivityBars: React.FC<{
  stats: StudioActivityStats | null | undefined;
}> = ({ stats }) => {
  if (!stats || stats.total_seconds <= 0) return null;

  const quality = getPartitionPercentagesCustom(
    {
      outstanding: stats.outstanding_seconds,
      standard: stats.standard_seconds,
      unclassified: stats.other_seconds,
      unusable: stats.unusable_seconds,
    },
    ["outstanding", "standard", "unclassified", "unusable"]
  );

  return (
    <div className="studio-card-bars">
      <BarRow
        icon={<Icon className="category-icon-fa" icon={faLayerGroup} />}
        label="Activity Type"
        segments={[
          {
            key: "sex",
            label: "Sex",
            seconds: stats.sex_seconds,
            percent: Math.round(stats.sex_percent),
            color: ACTIVITY_PIE_COLORS.sex,
          },
          {
            key: "oral",
            label: "Oral",
            seconds: stats.oral_seconds,
            percent: Math.round(stats.oral_percent),
            color: ACTIVITY_PIE_COLORS.oral,
          },
          {
            key: "solo",
            label: "Solo",
            seconds: stats.solo_seconds,
            percent: Math.round(stats.solo_percent),
            color: ACTIVITY_PIE_COLORS.solo,
          },
        ]}
      />
      <BarRow
        icon={<Icon className="category-icon-fa" icon={faStar} />}
        label="Quality"
        segments={[
          {
            key: "outstanding",
            label: "Outstanding",
            seconds: stats.outstanding_seconds,
            percent: quality.outstanding,
            color: ACTIVITY_PIE_COLORS.outstanding,
          },
          {
            key: "standard",
            label: "Standard",
            seconds: stats.standard_seconds,
            percent: quality.standard,
            color: ACTIVITY_PIE_COLORS.standard,
          },
          {
            key: "unclassified",
            label: "Unclassified",
            seconds: stats.other_seconds,
            percent: quality.unclassified,
            color: ACTIVITY_PIE_COLORS.other,
          },
          {
            key: "unusable",
            label: "Unusable",
            seconds: stats.unusable_seconds,
            percent: quality.unusable,
            color: ACTIVITY_PIE_COLORS.unusable,
          },
        ]}
      />
    </div>
  );
};
