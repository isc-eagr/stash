// CUSTOM: Year in Review. The year's nuts you came to most, as marker cards.
import React, { useMemo } from "react";
import {
  MarkerEventStatsKind,
  SortDirectionEnum,
  useMarkerEventStatsMarkersQuery,
  useMarkerEventStatsQuery,
} from "src/core/generated-graphql";
import { SceneMarkerCardGrid } from "src/components/Scenes/SceneMarkerCardGrid";
import {
  markerEventSortMetric,
  rankMarkerEventMarkers,
} from "src/components/MarkerEventStats/markerEventStatsData_custom";
import { yearInReviewRanges } from "./yearInReview_custom";

const TOP_NUT_COUNT = 5;
const NO_SELECTION = new Set<string>();

export const YearInReviewTopNuts: React.FC<{ year: number }> = ({ year }) => {
  const { range } = yearInReviewRanges(year);
  const { data } = useMarkerEventStatsQuery({
    variables: { kind: MarkerEventStatsKind.Orgasm, dateRange: range },
  });
  const ranked = useMemo(
    () =>
      rankMarkerEventMarkers(
        (data?.markerEventStats.events ?? []).filter(
          (event) => event.o_count > 0
        ),
        "o_count"
      ).slice(0, TOP_NUT_COUNT),
    [data?.markerEventStats.events]
  );
  const ids = useMemo(() => ranked.map((event) => event.marker_id), [ranked]);
  const { data: markerData } = useMarkerEventStatsMarkersQuery({
    skip: ids.length === 0,
    variables: { ids },
  });
  const markers = useMemo(() => {
    const byID = new Map(
      (markerData?.findSceneMarkers.scene_markers ?? []).map((marker) => [
        marker.id,
        marker,
      ])
    );
    return ids.flatMap((id) => byID.get(id) ?? []);
  }, [ids, markerData?.findSceneMarkers.scene_markers]);
  const events = new Map(ranked.map((event) => [event.marker_id, event]));

  if (markers.length === 0) return null;

  return (
    <section className="stats-top year-review-nuts">
      <div className="stats-top-heading">
        <div className="stats-top-title">
          <h2>Top Nuts of {year}</h2>
          <span className="stats-top-note">
            Nuts with the most of the year&apos;s O&apos;s landing on them.
          </span>
        </div>
      </div>
      <SceneMarkerCardGrid
        activeSortDirection={SortDirectionEnum.Desc}
        markers={markers}
        onSelectChange={() => {}}
        selectedIds={NO_SELECTION}
        sortMetricFor={(marker) => {
          const event = events.get(marker.id);
          return event ? markerEventSortMetric(event, "o_count") : undefined;
        }}
        zoomIndex={1}
      />
    </section>
  );
};
