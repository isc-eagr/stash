// CUSTOM: Year in Review. The library side of the year: scenes added and
// released, new vatos, and the nuts and facials in the scenes added.
import React, { useMemo } from "react";
import {
  MarkerEventStatsKind,
  StatsDateField,
  useMarkerEventStatsQuery,
  useYearInReviewLibraryQuery,
  type MarkerEventStatsQuery,
  type YearInReviewLibraryQuery,
} from "src/core/generated-graphql";
import { StatsBarChart } from "src/components/StatsBarChart_custom";
import { StatsChartGroup } from "src/components/StatsCharts_custom";
import { StatsTopCards } from "src/components/StatsTopCards_custom";
import {
  MARKER_EVENT_QUALITIES,
  MARKER_EVENT_QUALITY_LABELS,
  markerEventQuality,
  type MarkerEventQuality,
} from "src/components/MarkerEventStats/markerEventStatsData_custom";
import { getAppLocaleCustom } from "src/utils/appLocale_custom";
import { STATS_QUALITY_COLORS } from "src/utils/statsChartColors_custom";
import {
  yearInReviewFilteredPath,
  yearInReviewMonthSeries,
  yearInReviewRanges,
  yearInReviewStatsPath,
} from "./yearInReview_custom";

type MarkerEvents = MarkerEventStatsQuery["markerEventStats"]["events"];
type LibraryScenes = YearInReviewLibraryQuery["yearInReviewLibrary"]["added"];

export interface IYearInReviewMarkerEvents {
  total: number;
  byQuality: Record<MarkerEventQuality, number>;
}

export interface IYearInReviewLibraryData {
  library: YearInReviewLibraryQuery["yearInReviewLibrary"];
  nuts: IYearInReviewMarkerEvents;
  facials: IYearInReviewMarkerEvents;
}

const SCENE_UNIT: [string, string] = ["scene", "scenes"];
const VATO_UNIT: [string, string] = ["vato", "vatos"];
const NUT_UNIT: [string, string] = ["nut", "nuts"];
const FACIAL_UNIT: [string, string] = ["facial", "facials"];

const QUALITY_COLORS: Record<MarkerEventQuality, string> = {
  REGULAR: STATS_QUALITY_COLORS.regular,
  REALLY_HOT: STATS_QUALITY_COLORS.really_hot,
  GOAT: STATS_QUALITY_COLORS.goat,
};

function summarizeMarkerEvents(events: MarkerEvents = []) {
  const byQuality = { REGULAR: 0, REALLY_HOT: 0, GOAT: 0 };
  events.forEach((event) => {
    byQuality[markerEventQuality(event.quality)] += 1;
  });
  return { total: events.length, byQuality };
}

// Scenes and vatos added, scenes released, and the nuts and facials in the
// scenes added during the year (Nut and Facial Stats by Date added).
export function useYearInReviewLibrary(year: number) {
  const added = useMemo(() => yearInReviewRanges(year).added, [year]);
  const library = useYearInReviewLibraryQuery({ variables: { year } });
  const nuts = useMarkerEventStatsQuery({
    variables: { kind: MarkerEventStatsKind.Orgasm, dateRange: added },
  });
  const facials = useMarkerEventStatsQuery({
    variables: { kind: MarkerEventStatsKind.Facial, dateRange: added },
  });
  const data = useMemo<IYearInReviewLibraryData | undefined>(
    () =>
      library.data && nuts.data && facials.data
        ? {
            library: library.data.yearInReviewLibrary,
            nuts: summarizeMarkerEvents(nuts.data.markerEventStats.events),
            facials: summarizeMarkerEvents(
              facials.data.markerEventStats.events
            ),
          }
        : undefined,
    [facials.data, library.data, nuts.data]
  );
  return {
    data,
    loading: library.loading || nuts.loading || facials.loading,
    error: library.error ?? nuts.error ?? facials.error,
  };
}

const MarkerQualityChart: React.FC<{
  title: string;
  page: "nut" | "facial";
  unit: [string, string];
  events: IYearInReviewMarkerEvents;
  year: number;
}> = ({ title, page, unit, events, year }) => (
  <StatsBarChart
    className="stats-small"
    title={title}
    unit={unit}
    variant="columns"
    emptyLabel={`No ${unit[1]} in the scenes added.`}
    data={MARKER_EVENT_QUALITIES.map((quality) => ({
      key: quality,
      label: MARKER_EVENT_QUALITY_LABELS[quality],
      count: events.byQuality[quality],
      color: QUALITY_COLORS[quality],
      to: yearInReviewStatsPath(
        yearInReviewFilteredPath(`/${page}stats`, page, {
          category: "quality",
          label: MARKER_EVENT_QUALITY_LABELS[quality],
          value: quality,
        }),
        year,
        StatsDateField.Added
      ),
      actionLabel: `View ${unit[1]}`,
    }))}
  />
);

function studioBars(scenes: LibraryScenes) {
  return scenes.studios.map((studio) => ({
    key: studio.studio_id,
    label: studio.studio_name,
    count: studio.count,
    to: `/studios/${studio.studio_id}`,
    actionLabel: "Open studio",
  }));
}

function sceneMonthBars(
  year: number,
  totals: readonly number[],
  field: StatsDateField
) {
  return yearInReviewMonthSeries(year, totals, getAppLocaleCustom()).map(
    (month) => ({
      key: month.key,
      label: month.label,
      count: month.count,
      to:
        month.count > 0
          ? yearInReviewStatsPath("/scenestats", year, field, month.month)
          : undefined,
      actionLabel: "View in Scene Stats",
    })
  );
}

export const YearInReviewLibrarySections: React.FC<{
  year: number;
  data: IYearInReviewLibraryData;
  description?: string;
}> = ({ year, data, description }) => {
  const { library, nuts, facials } = data;

  return (
    <>
      <StatsChartGroup
        className="stats-group--panel year-review-section"
        id="year-review-added"
        title={`Added in ${year}`}
        description={description}
      >
        <StatsBarChart
          title="Scenes Added by Month"
          unit={SCENE_UNIT}
          variant="columns"
          data={sceneMonthBars(
            year,
            library.added.by_month,
            StatsDateField.Added
          )}
        />
        <StatsBarChart
          title="Vatos Added by Month"
          unit={VATO_UNIT}
          variant="columns"
          data={yearInReviewMonthSeries(
            year,
            library.vatos_added_by_month,
            getAppLocaleCustom()
          )}
        />
        <StatsBarChart
          className="stats-small"
          variant="ranked"
          title="Studios Added"
          unit={SCENE_UNIT}
          emptyLabel={`No scenes added in ${year}.`}
          data={studioBars(library.added)}
          unknown={{ count: library.added.unknown_studio_count }}
        />
        <MarkerQualityChart
          title="Nuts Added"
          page="nut"
          unit={NUT_UNIT}
          events={nuts}
          year={year}
        />
        <MarkerQualityChart
          title="Facials Added"
          page="facial"
          unit={FACIAL_UNIT}
          events={facials}
          year={year}
        />
        {library.new_vatos.length > 0 && (
          <div className="stats-wide">
            <StatsTopCards
              title={`New Vatos of ${year}`}
              variant="vato"
              note="Vatos added to the library this year, most scenes first."
              emptyLabel=""
              items={library.new_vatos.map((vato) => ({
                key: vato.performer_id,
                title: vato.name,
                imagePath: vato.image_path,
                rating100: vato.rating100,
                value: `${vato.scene_count.toLocaleString(
                  getAppLocaleCustom()
                )} ${vato.scene_count === 1 ? "scene" : "scenes"}`,
                to: `/performers/${vato.performer_id}`,
              }))}
            />
          </div>
        )}
      </StatsChartGroup>
      <StatsChartGroup
        className="stats-group--panel year-review-section"
        id="year-review-released"
        title={`Released in ${year}`}
        description={description}
      >
        <StatsBarChart
          title="Scenes Released by Month"
          unit={SCENE_UNIT}
          variant="columns"
          data={sceneMonthBars(
            year,
            library.released.by_month,
            StatsDateField.Release
          )}
        />
        <StatsBarChart
          variant="ranked"
          title="Studios Released"
          unit={SCENE_UNIT}
          emptyLabel={`No scenes released in ${year}.`}
          data={studioBars(library.released)}
          unknown={{ count: library.released.unknown_studio_count }}
        />
      </StatsChartGroup>
    </>
  );
};
