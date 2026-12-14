import React, { useMemo } from "react";
import { gql, useQuery } from "@apollo/client";
import { OStatsEventCard } from "src/components/OStats/OStatsTimeline_custom";
import {
  OStatsTimelineEventFragmentDoc,
  type OStatsTimelineEventFragment,
} from "src/core/generated-graphql";
import { HoverPopover } from "./HoverPopover";
import {
  getRatingAdvisorOEventsCustom,
  getRatingAdvisorOTrackCustom,
  type RatingAdvisorEntityCustom,
} from "./ratingAdvisorScales_custom";

const OTrackEventsQuery = gql`
  query RatingAdvisorOTrackEvents(
    $id: ID!
    $isScene: Boolean!
    $isPerformer: Boolean!
  ) {
    sceneEvents: sceneOEventsByScene(sceneID: $id) @include(if: $isScene) {
      ...OStatsTimelineEvent
    }
    performerEvents: sceneOEventsByPerformer(performerID: $id)
      @include(if: $isPerformer) {
      ...OStatsTimelineEvent
    }
  }
  ${OStatsTimelineEventFragmentDoc}
`;

interface IRatingAdvisorOTrackProps {
  entityType: RatingAdvisorEntityCustom;
  entityId: string;
  count: number;
  // Dots only: no O dates or screenshots, for hovers on cards.
  preview?: boolean;
  // One line of same-size dots with no tier captions (Vato Detail header).
  flat?: boolean;
}

const keepPath = (path: string) => path;

// One dot per O, grouped by bonus tier; recorded O's fill in, and hovering
// one shows its O Stats event card.
export const RatingAdvisorOTrackCustom: React.FC<IRatingAdvisorOTrackProps> = ({
  entityType,
  entityId,
  count,
  preview = false,
  flat = false,
}) => {
  const tiers = getRatingAdvisorOTrackCustom(entityType, count);
  const { data } = useQuery<{
    sceneEvents?: OStatsTimelineEventFragment[];
    performerEvents?: OStatsTimelineEventFragment[];
  }>(OTrackEventsQuery, {
    variables: {
      id: entityId,
      isScene: entityType === "scene",
      isPerformer: entityType === "performer",
    },
    skip: preview || count === 0,
    fetchPolicy: "cache-and-network",
  });
  const eventsByO = useMemo(
    () =>
      getRatingAdvisorOEventsCustom(
        data?.sceneEvents ?? data?.performerEvents ?? [],
        count
      ),
    [data, count]
  );

  const renderTier = (tier: (typeof tiers)[number], caption = true) => (
    <div
      className="rating-advisor-o-tier"
      data-bonus={Math.min(tier.bonus, 3)}
      data-reached={tier.bonus > 0 && count >= tier.start}
      key={tier.start}
    >
      <div className="rating-advisor-o-dots">
        {tier.dots.map((dot) => {
          const marker = (
            <span
              data-earns={dot.earns > 0}
              data-next={dot.number === count + 1}
              data-recorded={dot.recorded}
              key={dot.number}
            />
          );
          const event = dot.recorded ? eventsByO.get(dot.number) : undefined;
          if (!event) return marker;
          return (
            <HoverPopover
              className="rating-advisor-o-hover"
              content={
                <OStatsEventCard
                  event={event}
                  linkToEntity
                  points={dot.earns}
                  withScope={keepPath}
                />
              }
              enterDelay={80}
              key={dot.number}
              leaveDelay={150}
              popoverClassName="ostats-event-popover"
            >
              {marker}
            </HoverPopover>
          );
        })}
      </div>
      {caption && (
        <span aria-hidden="true" className="rating-advisor-o-caption">
          {tier.bonus ? `+${tier.bonus}` : "0"}
        </span>
      )}
    </div>
  );

  if (flat) {
    return (
      <div className="rating-advisor-o-track rating-advisor-o-track--flat">
        <div className="rating-advisor-o-row">
          {tiers.map((tier) => renderTier(tier, false))}
        </div>
      </div>
    );
  }

  return (
    <div className="rating-advisor-o-track">
      <div className="rating-advisor-o-row">
        {tiers
          .filter((tier) => tier.bonus <= 3)
          .map((tier) => renderTier(tier))}
      </div>
      {tiers
        .filter((tier) => tier.bonus > 3)
        .map((tier) => (
          <div className="rating-advisor-o-row" key={tier.start}>
            {renderTier(tier)}
          </div>
        ))}
    </div>
  );
};
