import cx from "classnames";
import React from "react";
import { Link } from "react-router-dom";
import { useConfigurationContext } from "src/hooks/Config";
import {
  inPerformerTabsCustom,
  makePerformerFacialMarkersWithRoleUrl,
  makePerformerMarkerScenesWithRoleUrl,
} from "src/utils/navigation_custom";
import TextUtils from "src/utils/text";
import {
  performerVersatility,
  versatilityRoleText,
  versatilityRoleTimeText,
  type VersatilityCategory,
  type VersatilityTimeCategory,
} from "./versatilityScale_custom";
import { VersatilitySplitBar } from "./VersatilitySplitBar_custom";
import { PerformerCardRolePartners } from "./PerformerCardRolePartners_custom";

import "./versatilityScale_custom.scss";

interface IScale {
  category: VersatilityCategory | VersatilityTimeCategory;
  title: string;
  // Unique partners or role seconds; only the ratio matters.
  top: number;
  bottom: number;
  topText: string;
  bottomText: string;
  topUrl?: string;
  bottomUrl?: string;
  linkTarget?: React.HTMLAttributeAnchorTarget;
  // Partner portraits shown on hover over each piece.
  topHover?: JSX.Element;
  bottomHover?: JSX.Element;
}

// A piece too small to round above 0% still reads as present.
const sharePercent = (percent: number) => (percent > 0 ? `${percent}%` : "<1%");

const VersatilityScale: React.FC<IScale> = ({
  title,
  top,
  bottom,
  topText,
  bottomText,
  topUrl,
  bottomUrl,
  linkTarget,
  topHover,
  bottomHover,
}) => {
  const versatility = performerVersatility(top, bottom);

  if (!versatility) {
    return null;
  }

  const { bottomPercent, topPercent } = versatility;
  const summary = `${title} versatility: ${versatility.label}. ${bottomText} (${bottomPercent}%). ${topText} (${topPercent}%).`;

  return (
    <div className="performer-versatility-scale">
      <div className="performer-versatility-heading">
        <h3>{title}</h3>
        <span
          className="performer-versatility-chip"
          style={{
            backgroundColor: versatility.color,
            color: versatility.textColor,
          }}
        >
          {versatility.label}
        </span>
      </div>
      {/* Bottom on the left, top on the right, each piece with its percentage. */}
      <VersatilitySplitBar
        bottom={sharePercent(bottomPercent)}
        bottomHover={bottomHover}
        className="performer-versatility-track"
        summary={summary}
        top={sharePercent(topPercent)}
        topHover={topHover}
        versatility={versatility}
      />
      <div className="performer-versatility-ends">
        {bottomUrl && bottom > 0 ? (
          <Link to={bottomUrl} target={linkTarget}>
            {bottomText}
          </Link>
        ) : (
          <span>{bottomText}</span>
        )}
        {topUrl && top > 0 ? (
          <Link to={topUrl} target={linkTarget}>
            {topText}
          </Link>
        ) : (
          <span>{topText}</span>
        )}
      </div>
    </div>
  );
};

const VersatilitySection: React.FC<{
  title: string;
  scales: IScale[];
  className?: string;
  // Off when an outer heading already names the section.
  showTitle?: boolean;
}> = ({ title, scales, className, showTitle = true }) => {
  if (scales.every((scale) => scale.top + scale.bottom <= 0)) {
    return null;
  }

  return (
    <section
      className={cx("performer-versatility", className)}
      aria-label={title}
    >
      {showTitle && <h3 className="performer-versatility-title">{title}</h3>}
      <div className="performer-versatility-scales">
        {scales.map((scale) => (
          <VersatilityScale {...scale} key={scale.category} />
        ))}
      </div>
    </section>
  );
};

function partnerScale(
  category: VersatilityCategory,
  title: string,
  toppedPartners: number,
  bottomedPartners: number,
  performer?: { id: string; name?: string },
  tagId?: string,
  linkTarget?: React.HTMLAttributeAnchorTarget,
  inPerformerTabs = false,
  partnerHover = false
): IScale {
  const roleUrl = (role: "top" | "bottom") => {
    if (!performer || !tagId) return undefined;
    const url =
      category === "facial"
        ? makePerformerFacialMarkersWithRoleUrl(performer, tagId, title, role)
        : makePerformerMarkerScenesWithRoleUrl(
            performer,
            tagId,
            title,
            role,
            undefined,
            category === "oral" ? -1 : 0
          );
    return inPerformerTabs ? inPerformerTabsCustom(url, performer.id) : url;
  };
  const roleHover = (role: "top" | "bottom", count: number) =>
    partnerHover && performer && count > 0 ? (
      <PerformerCardRolePartners
        category={category}
        linkTarget={linkTarget}
        performerId={performer.id}
        role={role}
      />
    ) : undefined;
  return {
    category,
    title,
    top: toppedPartners,
    bottom: bottomedPartners,
    topText: versatilityRoleText(category, "top", toppedPartners),
    bottomText: versatilityRoleText(category, "bottom", bottomedPartners),
    topUrl: roleUrl("top"),
    bottomUrl: roleUrl("bottom"),
    linkTarget,
    topHover: roleHover("top", toppedPartners),
    bottomHover: roleHover("bottom", bottomedPartners),
  };
}

function timeScale(
  category: VersatilityTimeCategory,
  title: string,
  topSeconds: number,
  bottomSeconds: number
): IScale {
  return {
    category,
    title,
    top: topSeconds,
    bottom: bottomSeconds,
    topText: versatilityRoleTimeText(
      category,
      "top",
      TextUtils.secondsToTimestamp(topSeconds)
    ),
    bottomText: versatilityRoleTimeText(
      category,
      "bottom",
      TextUtils.secondsToTimestamp(bottomSeconds)
    ),
  };
}

// CUSTOM: sex, oral, and facial versatility from how many unique partners he topped vs
// bottomed for, the same counts as the header role strip. Shown beside Activity
// Time in the performer header and below it in the scene Vato Overview drawer.
export const PerformerVersatility: React.FC<{
  sexToppedPartners: number;
  sexBottomedPartners: number;
  oralToppedPartners: number;
  oralBottomedPartners: number;
  facialToppedPartners: number;
  facialBottomedPartners: number;
  className?: string;
  performer?: { id: string; name?: string };
  linkTarget?: React.HTMLAttributeAnchorTarget;
  // Vato Detail: role links open his Scenes and Markers tabs.
  inPerformerTabs?: boolean;
  // Vato Detail: hovering a piece shows his partners, like performer cards.
  partnerHover?: boolean;
}> = ({
  sexToppedPartners,
  sexBottomedPartners,
  oralToppedPartners,
  oralBottomedPartners,
  facialToppedPartners,
  facialBottomedPartners,
  className,
  performer,
  linkTarget,
  inPerformerTabs,
  partnerHover,
}) => {
  const { configuration } = useConfigurationContext();
  const { sexTagId, oralTagId, facialTagId } =
    configuration?.ui?.roleTagIds ?? {};
  return (
    <VersatilitySection
      className={className}
      scales={[
        partnerScale(
          "sex",
          "Sex",
          sexToppedPartners,
          sexBottomedPartners,
          performer,
          sexTagId,
          linkTarget,
          inPerformerTabs,
          partnerHover
        ),
        partnerScale(
          "oral",
          "Oral",
          oralToppedPartners,
          oralBottomedPartners,
          performer,
          oralTagId,
          linkTarget,
          inPerformerTabs,
          partnerHover
        ),
        partnerScale(
          "facial",
          "Facial",
          facialToppedPartners,
          facialBottomedPartners,
          performer,
          facialTagId,
          linkTarget,
          inPerformerTabs,
          partnerHover
        ),
      ]}
      title="Versatility by Partners"
    />
  );
};

// CUSTOM: sex and oral versatility from top vs bottom time. Used by the
// performer Stats tab and, per vato, the scene stats Performer Explorer.
export const PerformerVersatilityByTime: React.FC<{
  sexTopSeconds: number;
  sexBottomSeconds: number;
  oralTopSeconds: number;
  oralBottomSeconds: number;
  className?: string;
  showTitle?: boolean;
}> = ({
  sexTopSeconds,
  sexBottomSeconds,
  oralTopSeconds,
  oralBottomSeconds,
  className,
  showTitle,
}) => (
  <VersatilitySection
    className={className}
    showTitle={showTitle}
    scales={[
      timeScale("sex", "Sex", sexTopSeconds, sexBottomSeconds),
      timeScale("oral", "Oral", oralTopSeconds, oralBottomSeconds),
    ]}
    title="Versatility by Time"
  />
);
