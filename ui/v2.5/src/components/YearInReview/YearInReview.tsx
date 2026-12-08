// CUSTOM: Year in Review. One calendar year: the O's (by O date) with their
// rhythm, rankings, vatos and scenes, then the library (scenes and vatos
// added, scenes released, nuts and facials added).
import React, { useMemo } from "react";
import { gql } from "@apollo/client";
import { Alert } from "react-bootstrap";
import { Helmet } from "react-helmet";
import { Link, useParams } from "react-router-dom";
import cx from "classnames";
import {
  StatsDateField,
  useYearInReviewLibraryYearsQuery,
} from "src/core/generated-graphql";
import { useConfigurationContext } from "src/hooks/Config";
import { ErrorMessage } from "src/components/Shared/ErrorMessage";
import { StatsPageSkeleton } from "src/components/Shared/CardGridSkeleton_custom";
import {
  StatsBarChart,
  type IStatsBarDatum,
} from "src/components/StatsBarChart_custom";
import {
  StatsChartGroup,
  StatsCountryFlag,
  StatsKpiRow,
  type IStatsKpi,
} from "src/components/StatsCharts_custom";
import { StatsPage } from "src/components/StatsPage_custom";
import { StatsTopCards } from "src/components/StatsTopCards_custom";
import { OStatsCalendarHeatmap } from "src/components/OStats/OStatsCalendarHeatmap_custom";
import { summarizeOStatsCalendar } from "src/components/OStats/oStatsCalendar_custom";
import { oStatsYears } from "src/components/OStats/oStatsDateSeries_custom";
import {
  O_STATS_UNKNOWN_BUCKET,
  oStatsBucketCounts,
  oStatsRatingBucket,
  oStatsTierBucket,
  type OStatsSceneCount,
} from "src/components/OStats/oStatsSceneBuckets_custom";
import { metallicRatingChartBucket } from "src/utils/metallicRatingChart_custom";
import { statsMetallicColor } from "src/utils/statsChartColors_custom";
import { partitionOStatsMarkerTagCountsCustom } from "src/components/OStats/oStatsMarkerTagCharts_custom";
import { useTitleProps } from "src/hooks/title";
import {
  formatAppDateCustom,
  getAppLocaleCustom,
} from "src/utils/appLocale_custom";
import { statsCountryName } from "src/utils/statsCountry_custom";
import { cleanStatsValueCustom } from "src/utils/statsValues_custom";
import {
  parseYearInReviewYear,
  yearInReviewBusiest,
  yearInReviewChange,
  yearInReviewElapsedDays,
  yearInReviewHourSeries,
  yearInReviewMovers,
  yearInReviewMonths,
  yearInReviewNewcomers,
  yearInReviewOStatsPath,
  yearInReviewPath,
  yearInReviewRanges,
  yearInReviewStatsPath,
  yearInReviewVideoLength,
  yearInReviewWeekdays,
  yearInReviewYears,
  type IYearInReviewMover,
} from "./yearInReview_custom";
import { YearInReviewMovers } from "./YearInReviewMovers";
import {
  useYearInReviewLibrary,
  YearInReviewLibrarySections,
  type IYearInReviewLibraryData,
  type IYearInReviewMarkerEvents,
} from "./YearInReviewLibrary";
import { YearInReviewTopNuts } from "./YearInReviewTopNuts";
import { YearInReviewVatos } from "./YearInReviewVatos";

// CUSTOM: begin - amateur instance O's join the year.
import {
  OStatsEventMomentsDocument,
  type OStatsEventMomentsQuery,
} from "src/core/generated-graphql";
import { OStatsAmateurNotice } from "src/components/OStats/OStatsAmateurNotice_custom";
import {
  useAmateurOStatsCustom,
  useBothOStatsQueriesCustom,
  type IAmateurOStats,
} from "src/components/OStats/useAmateurOStats_custom";
import {
  type AmateurMarked,
  amateurRowKeyCustom,
  byCountDescCustom,
  markAmateurCustom,
  mergeSortedCustom,
  mergeTagCountsByNameCustom,
  oStatsRecordsCustom,
  oStatsRecordsEndDayCustom,
  oStatsTagPathCustom,
  sumCountsByKeyCustom,
  sumCountsWithUnknownCustom,
  withAmateurSourceCustom,
} from "src/components/OStats/oStatsAmateur_custom";
import { formatStatsLocalDate } from "src/utils/statsDateRange_custom";
// CUSTOM: end
import "src/components/OStats/OStats.scss";
import "./YearInReview.scss";

const YEAR_IN_REVIEW_YEARS = gql`
  query YearInReviewYears {
    years: sceneOYearCounts {
      year
      count
    }
  }
`;

const YEAR_IN_REVIEW = gql`
  query YearInReview(
    $year: Int!
    $yearBefore: Int!
    $yearAfter: Int!
    $range: StatsDateRangeInput!
    $before: StatsDateRangeInput!
    $lastYear: StatsDateRangeInput!
  ) {
    byScene: sceneOCountsByScene(date_range: $range) {
      scene_id
      title
      screenshot_path
      rating100
      tag_ids
      has_royal_sapphire_bonus
      count
    }
    byPerformer: sceneOCountsByPerformer(date_range: $range) {
      performer_id
      performer_name
      image_path
      rating100
      count
    }
    performersBefore: sceneOCountsByPerformer(date_range: $before) {
      performer_id
    }
    byStudio: sceneOCountsByStudio(date_range: $range) {
      counts {
        studio_id
        studio_name
        count
      }
      unknown_count
    }
    byTag: sceneOCountsByTag(date_range: $range) {
      tag_id
      tag_name
      count
    }
    withoutMarkerTags: sceneOCountWithoutMarkerTags(date_range: $range)
    studiosLastYear: sceneOCountsByStudio(date_range: $lastYear) {
      counts {
        studio_id
        studio_name
        count
      }
      unknown_count
    }
    tagsLastYear: sceneOCountsByTag(date_range: $lastYear) {
      tag_id
      tag_name
      count
    }
    byEthnicity: sceneOCountsByEthnicity(date_range: $range) {
      ethnicity
      count
    }
    byCountry: sceneOCountsByCountry(date_range: $range) {
      country
      count
    }
    byAge: sceneOCountsByPerformerAge(date_range: $range) {
      counts {
        age
        count
      }
      unknown_count
    }
    byReleaseYear: sceneOCountsByReleaseYear(date_range: $range) {
      counts {
        year
        count
      }
      unknown_count
    }
    longestPeriodWithoutO(date_range: $range) {
      days
      start_date
      end_date
    }
    days: sceneOCalendarDayCounts(year: $year) {
      date
      count
    }
    daysBefore: sceneOCalendarDayCounts(year: $yearBefore) {
      date
      count
    }
    daysAfter: sceneOCalendarDayCounts(year: $yearAfter) {
      date
      count
    }
  }
`;

interface IDayCount {
  date: string;
  count: number;
}

type TagCount = { tag_id: string; tag_name: string; count: number };
type CountsWithUnknown<T> = { counts: T[]; unknown_count: number };

interface IYearInReviewData {
  byScene: Array<{
    scene_id: string;
    title?: string | null;
    screenshot_path: string;
    rating100?: number | null;
    tag_ids: string[];
    has_royal_sapphire_bonus: boolean;
    count: number;
    amateur?: boolean; // CUSTOM
  }>;
  byPerformer: Array<{
    performer_id: string;
    performer_name: string;
    image_path?: string | null;
    rating100?: number | null;
    count: number;
    amateur?: boolean; // CUSTOM
  }>;
  performersBefore: Array<{ performer_id: string; amateur?: boolean }>;
  byStudio: CountsWithUnknown<{
    studio_id: string;
    studio_name: string;
    count: number;
    amateur?: boolean; // CUSTOM
  }>;
  studiosLastYear: IYearInReviewData["byStudio"];
  byTag: TagCount[];
  amateurByTag?: TagCount[]; // CUSTOM: joined by name after role splits
  tagsLastYear: TagCount[];
  amateurTagsLastYear?: TagCount[]; // CUSTOM
  withoutMarkerTags: number;
  byEthnicity: Array<{ ethnicity: string; count: number }>;
  byCountry: Array<{ country: string; count: number }>;
  byAge: CountsWithUnknown<{ age: number; count: number }>;
  byReleaseYear: CountsWithUnknown<{ year: number; count: number }>;
  longestPeriodWithoutO?: {
    days: number;
    start_date: string;
    end_date: string;
  } | null;
  days: IDayCount[];
  daysBefore: IDayCount[];
  daysAfter: IDayCount[];
}

// CUSTOM: begin - the year across both instances. Scenes, vatos and studios
// stay separate; value-keyed counts add up; tags join by name later.
interface IYearInReviewYearsData {
  years: Array<{ year: number; count: number }>;
}

function mergeYearInReviewYearsCustom(
  main: IYearInReviewYearsData,
  amateur: IYearInReviewYearsData
): IYearInReviewYearsData {
  return {
    years: sumCountsByKeyCustom(
      main.years,
      amateur.years,
      (item) => item.year
    ).sort((a, b) => a.year - b.year),
  };
}

function sumDaysCustom(main: IDayCount[], amateur: IDayCount[]) {
  return sumCountsByKeyCustom(main, amateur, (day) => day.date);
}

function unknownKey(value: string) {
  return cleanStatsValueCustom(value) ?? "";
}

function mergeStudioCountsCustom(
  main: IYearInReviewData["byStudio"],
  amateur: IYearInReviewData["byStudio"]
): IYearInReviewData["byStudio"] {
  return {
    counts: mergeSortedCustom(
      main.counts,
      markAmateurCustom(amateur.counts),
      byCountDescCustom
    ),
    unknown_count: main.unknown_count + amateur.unknown_count,
  };
}

function mergeYearInReviewCustom(
  main: IYearInReviewData,
  amateur: IYearInReviewData
): IYearInReviewData {
  return {
    byScene: mergeSortedCustom(
      main.byScene,
      markAmateurCustom(amateur.byScene),
      byCountDescCustom
    ),
    byPerformer: mergeSortedCustom(
      main.byPerformer,
      markAmateurCustom(amateur.byPerformer),
      byCountDescCustom
    ),
    performersBefore: [
      ...main.performersBefore,
      ...markAmateurCustom(amateur.performersBefore),
    ],
    byStudio: mergeStudioCountsCustom(main.byStudio, amateur.byStudio),
    studiosLastYear: mergeStudioCountsCustom(
      main.studiosLastYear,
      amateur.studiosLastYear
    ),
    byTag: main.byTag,
    amateurByTag: amateur.byTag,
    tagsLastYear: main.tagsLastYear,
    amateurTagsLastYear: amateur.tagsLastYear,
    withoutMarkerTags: main.withoutMarkerTags + amateur.withoutMarkerTags,
    byEthnicity: sumCountsByKeyCustom(
      main.byEthnicity,
      amateur.byEthnicity,
      (item) => unknownKey(item.ethnicity)
    ).sort(byCountDescCustom),
    byCountry: sumCountsByKeyCustom(main.byCountry, amateur.byCountry, (item) =>
      unknownKey(item.country)
    ),
    byAge: sumCountsWithUnknownCustom(
      main.byAge,
      amateur.byAge,
      (item) => item.age
    ),
    byReleaseYear: sumCountsWithUnknownCustom(
      main.byReleaseYear,
      amateur.byReleaseYear,
      (item) => item.year
    ),
    longestPeriodWithoutO: main.longestPeriodWithoutO,
    days: sumDaysCustom(main.days, amateur.days),
    daysBefore: sumDaysCustom(main.daysBefore, amateur.daysBefore),
    daysAfter: sumDaysCustom(main.daysAfter, amateur.daysAfter),
  };
}

function mergeYearInReviewMomentsCustom(
  main: OStatsEventMomentsQuery,
  amateur: OStatsEventMomentsQuery
): OStatsEventMomentsQuery {
  return { moments: [...main.moments, ...amateur.moments] };
}
// CUSTOM: end

const O_UNIT: [string, string] = ["O", "O's"];
const DAY_UNIT: [string, string] = ["day", "days"];

const SECTIONS = [
  { id: "year-review-os", label: "O's", needsOs: true },
  { id: "year-review-top", label: "Rankings", needsOs: true },
  { id: "year-review-vatos", label: "Vatos", needsOs: true },
  { id: "year-review-scenes", label: "Scenes", needsOs: true },
  { id: "year-review-added", label: "Added", needsOs: false },
  { id: "year-review-released", label: "Released", needsOs: false },
];

function count(value: number) {
  return value.toLocaleString(getAppLocaleCustom());
}

function units(value: number, [one, many]: [string, string]) {
  return `${count(value)} ${value === 1 ? one : many}`;
}

function dateSpan(start: string, end: string) {
  return start === end
    ? formatAppDateCustom(start)
    : `${formatAppDateCustom(start)} – ${formatAppDateCustom(end)}`;
}

// "4 GOAT · 12 Really Hot"; nothing when neither happened.
function qualityDetail(events: IYearInReviewMarkerEvents) {
  const parts = [
    events.byQuality.GOAT > 0 ? `${count(events.byQuality.GOAT)} GOAT` : "",
    events.byQuality.REALLY_HOT > 0
      ? `${count(events.byQuality.REALLY_HOT)} Really Hot`
      : "",
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : undefined;
}

function libraryKpis(
  year: number,
  data: IYearInReviewLibraryData
): IStatsKpi[] {
  const { library, nuts, facials } = data;
  const sceneTotal = (byMonth: readonly number[]) =>
    byMonth.reduce((sum, value) => sum + value, 0);
  const hours = (seconds: number) =>
    seconds > 0
      ? `${yearInReviewVideoLength(seconds, getAppLocaleCustom())} of video`
      : undefined;
  return [
    {
      key: "added",
      label: "Scenes added",
      value: count(sceneTotal(library.added.by_month)),
      detail: hours(library.added.duration),
      to: yearInReviewStatsPath("/scenestats", year, StatsDateField.Added),
      action: "View in Scene Stats",
    },
    {
      key: "released",
      label: "Scenes released",
      value: count(sceneTotal(library.released.by_month)),
      detail: hours(library.released.duration),
      to: yearInReviewStatsPath("/scenestats", year, StatsDateField.Release),
      action: "View in Scene Stats",
    },
    {
      key: "vatos",
      label: "New vatos",
      value: count(library.new_vatos.length),
    },
    {
      key: "nuts",
      label: "Nuts added",
      value: count(nuts.total),
      detail: qualityDetail(nuts),
      to: yearInReviewStatsPath("/nutstats", year, StatsDateField.Added),
      action: "View in Nut Stats",
    },
    {
      key: "facials",
      label: "Facials added",
      value: count(facials.total),
      detail: qualityDetail(facials),
      to: yearInReviewStatsPath("/facialstats", year, StatsDateField.Added),
      action: "View in Facial Stats",
    },
  ];
}

const YearInReviewJump: React.FC<{ hasOs: boolean }> = ({ hasOs }) => (
  <nav className="year-review-jump" aria-label="Sections">
    {SECTIONS.filter((section) => hasOs || !section.needsOs).map((section) => (
      <button
        className="stats-chip"
        key={section.id}
        onClick={() =>
          document
            .getElementById(section.id)
            ?.scrollIntoView({ behavior: "smooth", block: "start" })
        }
        type="button"
      >
        {section.label}
      </button>
    ))}
  </nav>
);

const YearInReviewContent: React.FC<{
  year: number;
  years: number[];
  yearCounts: ReadonlyMap<number, number>;
  amateur: IAmateurOStats; // CUSTOM
}> = ({ year, years, yearCounts, amateur }) => {
  const { configuration } = useConfigurationContext();
  const { oStatsExcludedTagIds, oralTagId, sexTagId, soloTagId } =
    configuration?.ui?.roleTagIds ?? {};
  const library = useYearInReviewLibrary(year);
  // CUSTOM: begin - the year's numbers also read the amateur instance.
  const { range: yearRange, before } = yearInReviewRanges(year);
  const { range: lastYear } = yearInReviewRanges(year - 1);
  const options = {
    variables: {
      year,
      yearBefore: year - 1,
      yearAfter: year + 1,
      range: yearRange,
      before,
      lastYear,
    },
  };
  const { data, error, loading, amateurFailed } =
    useBothOStatsQueriesCustom<IYearInReviewData>(
      amateur,
      YEAR_IN_REVIEW,
      options,
      options,
      mergeYearInReviewCustom
    );
  // Every dated O's time: the hour chart, and the dry spell with amateur O's.
  const momentsOptions = { variables: { dateRange: yearRange } };
  const moments = useBothOStatsQueriesCustom<OStatsEventMomentsQuery>(
    amateur,
    OStatsEventMomentsDocument,
    momentsOptions,
    momentsOptions,
    mergeYearInReviewMomentsCustom
  );
  // CUSTOM: end
  const calendar = useMemo(
    () =>
      summarizeOStatsCalendar(
        year,
        new Map(
          [
            ...(data?.daysBefore ?? []),
            ...(data?.days ?? []),
            ...(data?.daysAfter ?? []),
          ].map((day) => [day.date, day.count])
        )
      ),
    [data, year]
  );
  const months = useMemo(
    () => yearInReviewMonths(year, data?.days ?? [], getAppLocaleCustom()),
    [data?.days, year]
  );
  const weekdays = useMemo(
    () => yearInReviewWeekdays(year, data?.days ?? [], getAppLocaleCustom()),
    [data?.days, year]
  );
  // CUSTOM: each instance splits its tags by its own role tags, then the
  // lists join by tag name (as on O Stats).
  const tags = useMemo(() => {
    const amateurRoles = amateur.ui?.roleTagIds ?? {};
    const split = (main: TagCount[] = [], other: TagCount[] = []) => {
      const mainSplit = partitionOStatsMarkerTagCountsCustom(
        main,
        { oralTagId, sexTagId, soloTagId },
        oStatsExcludedTagIds
      );
      const otherSplit = partitionOStatsMarkerTagCountsCustom(
        other,
        {
          oralTagId: amateurRoles.oralTagId,
          sexTagId: amateurRoles.sexTagId,
          soloTagId: amateurRoles.soloTagId,
        },
        amateurRoles.oStatsExcludedTagIds
      );
      return {
        activity: mergeTagCountsByNameCustom(
          mainSplit.activityTypeCounts,
          otherSplit.activityTypeCounts
        ),
        markers: mergeTagCountsByNameCustom(
          mainSplit.markerTagCounts,
          otherSplit.markerTagCounts
        ),
      };
    };
    return {
      ...split(data?.byTag, data?.amateurByTag),
      lastYearMarkers: split(data?.tagsLastYear, data?.amateurTagsLastYear)
        .markers,
    };
  }, [
    amateur.ui,
    data?.amateurByTag,
    data?.amateurTagsLastYear,
    data?.byTag,
    data?.tagsLastYear,
    oStatsExcludedTagIds,
    oralTagId,
    sexTagId,
    soloTagId,
  ]);
  const hours = useMemo(
    () =>
      yearInReviewHourSeries(moments.data?.moments ?? [], getAppLocaleCustom()),
    [moments.data?.moments]
  );

  if (error) return <ErrorMessage error={error.message} />;
  if (library.error) return <ErrorMessage error={library.error.message} />;
  if (loading || moments.loading || !data || !library.data) {
    return (
      <div className="stats-page-loading">
        <StatsPageSkeleton message="Loading the year..." />
      </div>
    );
  }

  const total = data.byScene.reduce((sum, scene) => sum + scene.count, 0);
  // Years before reliable O-date tracking have O's but no tracked days; they
  // show the library only.
  const hasOs = total > 0 && (yearCounts.get(year) ?? 0) > 0;
  const change = yearInReviewChange(total, yearCounts.get(year - 1), year - 1);
  // CUSTOM: begin - the dry spell over both instances' O days.
  const dry =
    amateur.active && moments.data && !moments.amateurFailed
      ? oStatsRecordsCustom(
          moments.data.moments.map((moment) => moment.day),
          oStatsRecordsEndDayCustom(
            yearRange.to,
            formatStatsLocalDate(new Date())
          )
        ).longestPeriodWithoutO
      : data.longestPeriodWithoutO;
  // An amateur vato is new against the amateur's earlier vatos only.
  const newVatos = yearInReviewNewcomers(
    data.byPerformer,
    data.performersBefore.map((performer) =>
      amateurRowKeyCustom(performer.performer_id, performer.amateur)
    ),
    (performer) =>
      amateurRowKeyCustom(performer.performer_id, performer.amateur)
  );
  const oStats = (path: string, isAmateur?: boolean) =>
    yearInReviewOStatsPath(withAmateurSourceCustom(path, isAmateur), year);
  const vatoCard = (performer: IYearInReviewData["byPerformer"][number]) => ({
    key: amateurRowKeyCustom(performer.performer_id, performer.amateur),
    title: performer.performer_name,
    imagePath: performer.image_path,
    rating100: performer.rating100,
    value: units(performer.count, O_UNIT),
    meta: performer.amateur ? "Amateur" : undefined,
    to: oStats(`/ostats/vato/${performer.performer_id}`, performer.amateur),
  });
  // CUSTOM: end
  const oBars = <T,>(
    items: readonly T[],
    toBar: (item: T) => {
      key: string;
      label: string;
      count: number;
      path: string;
    }
  ): IStatsBarDatum[] =>
    items.map((item) => {
      const { path, ...bar } = toBar(item);
      return { ...bar, to: oStats(path), actionLabel: "View O events for" };
    });
  const unknownCount = <T extends { count: number }>(
    items: readonly T[],
    value: (item: T) => string
  ) =>
    items.find((item) => cleanStatsValueCustom(value(item)) === undefined)
      ?.count ?? 0;

  const busiestMonth = yearInReviewBusiest(months);
  const favoriteDay = yearInReviewBusiest(weekdays);
  const peakHour = yearInReviewBusiest(hours);
  const heroKpis: IStatsKpi[] = [
    ...(hasOs
      ? [
          {
            key: "total",
            label: "O's",
            value: count(total),
            detail: change,
            to: oStats("/ostats"),
            action: "View in O Stats",
          },
          {
            key: "active",
            label: "Active days",
            value: count(calendar.activeDays),
            detail: `of ${count(yearInReviewElapsedDays(year))}`,
          },
        ]
      : []),
    ...libraryKpis(year, library.data),
  ];
  const rhythmKpis: IStatsKpi[] = [
    {
      key: "streak",
      label: "Longest streak",
      value: units(calendar.longestStreak, DAY_UNIT),
      detail: calendar.longestStreakRange
        ? dateSpan(
            calendar.longestStreakRange.start,
            calendar.longestStreakRange.end
          )
        : undefined,
      title: "Counted whole when it runs over New Year",
    },
    ...(calendar.bestDay
      ? [
          {
            key: "best",
            label: "Best day",
            value: units(calendar.bestDay.count, O_UNIT),
            detail: formatAppDateCustom(calendar.bestDay.date),
            to: `/ostats/${calendar.bestDay.date.split("-").map(Number).join("/")}`,
          },
        ]
      : []),
    ...(dry
      ? [
          {
            key: "dry",
            label: "Longest without an O",
            value: units(dry.days, DAY_UNIT),
            detail: dateSpan(dry.start_date, dry.end_date),
          },
        ]
      : []),
    ...(busiestMonth
      ? [
          {
            key: "month",
            label: "Busiest month",
            value: new Date(
              Date.UTC(year, busiestMonth.month - 1, 1)
            ).toLocaleString(getAppLocaleCustom(), {
              month: "long",
              timeZone: "UTC",
            }),
            detail: units(busiestMonth.count, O_UNIT),
            to: `/ostats/${year}/${busiestMonth.month}`,
          },
        ]
      : []),
    ...(favoriteDay
      ? [
          {
            key: "weekday",
            label: "Favorite day",
            value: favoriteDay.longLabel,
            detail: units(favoriteDay.count, O_UNIT),
          },
        ]
      : []),
    ...(peakHour
      ? [
          {
            key: "hour",
            label: "Peak hour",
            value: new Date(2024, 0, 1, peakHour.hour).toLocaleString(
              getAppLocaleCustom(),
              { hour: "numeric", minute: "2-digit" }
            ),
            detail: units(peakHour.count, O_UNIT),
            title: "Local time of the hour with the most O's",
          },
        ]
      : []),
    {
      key: "per-day",
      label: "Per active day",
      value: (calendar.activeDays > 0
        ? total / calendar.activeDays
        : 0
      ).toLocaleString(getAppLocaleCustom(), { maximumFractionDigits: 1 }),
      detail: "O's on days with any",
    },
  ];
  const libraryNote = amateur.active ? "Main library only." : undefined;

  // Rating and metallic tier of the scenes, weighted by the year's O's.
  // CUSTOM: amateur scenes use the amateur's own metallic tier settings.
  const ratingMix = oStatsBucketCounts(
    data.byScene,
    oStatsRatingBucket,
    (key) => ({
      label: key,
      sortValue: Number(key.split("-")[0]),
    })
  );
  const tierMix = oStatsBucketCounts(
    data.byScene,
    (scene: AmateurMarked<OStatsSceneCount>) =>
      oStatsTierBucket(scene, scene.amateur ? amateur.ui : configuration?.ui),
    (key) => {
      const bucket = metallicRatingChartBucket(undefined, key);
      return {
        label: bucket?.label ?? key,
        sortValue: bucket?.sortValue ?? 99,
      };
    }
  );

  // Movers compare shares of each year's O's; a studio that only had O's
  // last year links to last year.
  const studioTotal = (studios: IYearInReviewData["byStudio"]) =>
    studios.counts.reduce((sum, studio) => sum + studio.count, 0) +
    studios.unknown_count;
  const moverTotals = {
    current: studioTotal(data.byStudio),
    previous: studioTotal(data.studiosLastYear),
  };
  const studioKey = (studio: IYearInReviewData["byStudio"]["counts"][number]) =>
    amateurRowKeyCustom(studio.studio_id, studio.amateur);
  const studioLabel = (
    studio: IYearInReviewData["byStudio"]["counts"][number]
  ) =>
    studio.amateur ? `${studio.studio_name} (Amateur)` : studio.studio_name;
  const studioMovers = yearInReviewMovers(
    data.byStudio.counts,
    data.studiosLastYear.counts,
    studioKey,
    studioLabel,
    moverTotals
  );
  const studioPaths = new Map(
    [...data.studiosLastYear.counts, ...data.byStudio.counts].map((studio) => [
      studioKey(studio),
      withAmateurSourceCustom(
        `/ostats/studio/${studio.studio_id}`,
        studio.amateur
      ),
    ])
  );
  const tagKey = (tag: { tag_name: string }) => tag.tag_name.toLowerCase();
  const tagMovers = yearInReviewMovers(
    tags.markers,
    tags.lastYearMarkers,
    tagKey,
    (tag) => tag.tag_name,
    moverTotals
  );
  const tagPaths = new Map(
    [...tags.lastYearMarkers, ...tags.markers].map((tag) => [
      tagKey(tag),
      oStatsTagPathCustom(tag),
    ])
  );
  const moverLink =
    (paths: ReadonlyMap<string, string>) => (mover: IYearInReviewMover) =>
      yearInReviewOStatsPath(
        paths.get(mover.key) ?? "/ostats",
        mover.count > 0 ? year : year - 1
      );

  return (
    <>
      <YearInReviewJump hasOs={hasOs} />
      {/* CUSTOM */}
      <OStatsAmateurNotice
        amateur={amateur}
        failed={amateurFailed || moments.amateurFailed}
      />
      <div className="year-review-hero-kpis">
        <StatsKpiRow items={heroKpis} label={`${year} key numbers`} />
      </div>
      {!hasOs && (
        <Alert variant="secondary">No dated O&apos;s in {year}.</Alert>
      )}
      {hasOs && (
        <>
          <StatsChartGroup
            className="stats-group--panel year-review-section"
            id="year-review-os"
            title="Your O's"
            description="Read by O date."
          >
            <div className="stats-wide">
              <StatsKpiRow items={rhythmKpis} label={`${year} rhythm`} />
            </div>
            <StatsBarChart
              title="O's by Month"
              unit={O_UNIT}
              variant="columns"
              data={months.map((month) => ({
                key: month.key,
                label: month.label,
                count: month.count,
                to:
                  month.count > 0
                    ? `/ostats/${year}/${month.month}`
                    : undefined,
                actionLabel: "View O events for",
              }))}
            />
            <StatsBarChart
              title="O's by Weekday"
              unit={O_UNIT}
              variant="columns"
              data={weekdays.map(({ key, label, count }) => ({
                key,
                label,
                count,
              }))}
            />
            <StatsBarChart
              className="stats-wide"
              title="O's by Hour"
              unit={O_UNIT}
              variant="columns"
              data={hours.map(({ key, label, count }) => ({
                key,
                label,
                count,
              }))}
            />
            <div className="stats-wide">
              <OStatsCalendarHeatmap
                fixedYear={year}
                years={years}
                amateur={amateur} // CUSTOM
              />
            </div>
          </StatsChartGroup>

          <section className="year-review-rankings" id="year-review-top">
            <StatsTopCards
              title={`Top Vatos of ${year}`}
              variant="vato"
              note="An O counts for every vato in its scene."
              emptyLabel={`No O's in ${year}.`}
              items={data.byPerformer.map(vatoCard)}
            />
            <StatsTopCards
              title={`Top Scenes of ${year}`}
              variant="scene"
              emptyLabel={`No O's in ${year}.`}
              items={data.byScene.map((scene) => ({
                key: amateurRowKeyCustom(scene.scene_id, scene.amateur), // CUSTOM
                title: scene.title || `Scene ${scene.scene_id}`,
                imagePath: scene.screenshot_path,
                rating100: scene.rating100,
                value: units(scene.count, O_UNIT),
                meta: scene.amateur ? "Amateur" : undefined, // CUSTOM
                to: oStats(`/ostats/scene/${scene.scene_id}`, scene.amateur),
              }))}
            />
            {newVatos.length > 0 && (
              <StatsTopCards
                title="New Favorites"
                variant="vato"
                note={`Vatos whose first dated O came in ${year}.`}
                emptyLabel=""
                items={newVatos.map(vatoCard)}
              />
            )}
            <YearInReviewTopNuts year={year} />
          </section>

          <StatsChartGroup
            className="stats-group--panel year-review-section"
            id="year-review-vatos"
            title="The Vatos You Came To"
            description={`Age, ethnicity and country count O's; height and verga count each vato once.${
              amateur.active
                ? " Height, verga and the grids are main library only."
                : ""
            }`}
          >
            <StatsBarChart
              className="stats-wide"
              title="By Vato Age"
              data={oBars(
                data.byAge.counts.slice().sort((a, b) => a.age - b.age),
                (item) => ({
                  key: String(item.age),
                  label: String(item.age),
                  count: item.count,
                  path: `/ostats/age/${item.age}`,
                })
              )}
              unit={O_UNIT}
              total={total}
              totalNote="An O counts once for each vato age in its scene, so bars can overlap."
              sortable
              unknown={{
                count: data.byAge.unknown_count,
                to: oStats("/ostats/unknown/performer-age"),
              }}
            />
            <StatsBarChart
              variant="ranked"
              title="Top Ethnicities"
              data={oBars(
                data.byEthnicity.filter(
                  (item) => cleanStatsValueCustom(item.ethnicity) !== undefined
                ),
                (item) => ({
                  key: item.ethnicity,
                  label: item.ethnicity,
                  count: item.count,
                  path: `/ostats/ethnicity/${encodeURIComponent(item.ethnicity)}`,
                })
              )}
              unit={O_UNIT}
              total={total}
              totalNote="An O counts once for each vato ethnicity in its scene, so bars can overlap."
              unknown={{
                count: unknownCount(data.byEthnicity, (item) => item.ethnicity),
                to: oStats("/ostats/ethnicity/Unknown"),
              }}
            />
            <StatsBarChart
              variant="ranked"
              title="Top Countries"
              data={oBars(
                data.byCountry
                  .filter(
                    (item) => cleanStatsValueCustom(item.country) !== undefined
                  )
                  .map((item) => ({
                    ...item,
                    label: statsCountryName(item.country),
                  }))
                  .sort(
                    (a, b) =>
                      b.count - a.count || a.label.localeCompare(b.label)
                  ),
                (item) => ({
                  key: item.country,
                  label: item.label,
                  count: item.count,
                  path: `/ostats/country/${encodeURIComponent(item.country)}`,
                })
              ).map((bar) => ({
                ...bar,
                icon: <StatsCountryFlag country={bar.key} />,
              }))}
              unit={O_UNIT}
              total={total}
              totalNote="An O counts once for each vato country in its scene, so bars can overlap."
              unknown={{
                count: unknownCount(data.byCountry, (item) => item.country),
                to: oStats("/ostats/country/Unknown"),
              }}
            />
            <YearInReviewVatos year={year} />
          </StatsChartGroup>

          <StatsChartGroup
            className="stats-group--panel year-review-section"
            id="year-review-scenes"
            title="The Scenes You Came To"
          >
            <StatsBarChart
              className="stats-wide"
              title="By Scene Release Year"
              data={oBars(oStatsYears(data.byReleaseYear.counts), (item) => ({
                key: String(item.value),
                label: String(item.value),
                count: item.count,
                path: `/ostats/release-year/${item.value}`,
              }))}
              unit={O_UNIT}
              total={total}
              sortable
              unknown={{
                count: data.byReleaseYear.unknown_count,
                to: oStats("/ostats/unknown/release-year"),
              }}
            />
            <StatsBarChart
              title="By Scene Rating"
              data={oBars(ratingMix.data, (bucket) => ({
                ...bucket,
                path: `/ostats/rating/${bucket.key}`,
              }))}
              unit={O_UNIT}
              total={total}
              sortable
              unknown={{
                count: ratingMix.unknownCount,
                to: oStats(`/ostats/rating/${O_STATS_UNKNOWN_BUCKET}`),
              }}
            />
            <StatsBarChart
              title="By Metallic Tier"
              data={oBars(tierMix.data, (bucket) => ({
                ...bucket,
                path: `/ostats/tier/${bucket.key}`,
              })).map((bar) => ({
                ...bar,
                color: statsMetallicColor(bar.key),
              }))}
              unit={O_UNIT}
              total={total}
              unknown={{
                count: tierMix.unknownCount,
                to: oStats(`/ostats/tier/${O_STATS_UNKNOWN_BUCKET}`),
              }}
            />
            <StatsBarChart
              variant="ranked"
              title="Top Studios"
              data={data.byStudio.counts.map((studio) => ({
                // CUSTOM: amateur studios stay separate bars.
                key: amateurRowKeyCustom(studio.studio_id, studio.amateur),
                label: studio.amateur
                  ? `${studio.studio_name} (Amateur)`
                  : studio.studio_name,
                count: studio.count,
                to: oStats(
                  `/ostats/studio/${studio.studio_id}`,
                  studio.amateur
                ),
                actionLabel: "View O events for",
              }))}
              unit={O_UNIT}
              total={total}
              unknown={{
                count: data.byStudio.unknown_count,
                to: oStats("/ostats/unknown/studio"),
              }}
            />
            <StatsBarChart
              variant="ranked"
              title="Top Tags"
              data={tags.markers.map((tag) => ({
                key: amateurRowKeyCustom(tag.tag_id, tag.amateur), // CUSTOM
                label: tag.tag_name,
                count: tag.count,
                to: yearInReviewOStatsPath(oStatsTagPathCustom(tag), year),
                actionLabel: "View O events for",
              }))}
              unit={O_UNIT}
              totalNote="An O counts once for each marker tag covering it, so bars can overlap."
              emptyLabel="No timestamped O's on tagged markers."
              unknown={{
                count: data.withoutMarkerTags,
                to: oStats("/ostats/unknown/marker-tag"),
              }}
            />
            {moverTotals.previous > 0 && (
              <>
                <YearInReviewMovers
                  title="Studio Movers"
                  previousYear={year - 1}
                  climbing={studioMovers.climbing}
                  dropping={studioMovers.dropping}
                  linkFor={moverLink(studioPaths)}
                />
                <YearInReviewMovers
                  title="Tag Movers"
                  previousYear={year - 1}
                  climbing={tagMovers.climbing}
                  dropping={tagMovers.dropping}
                  linkFor={moverLink(tagPaths)}
                />
              </>
            )}
            {tags.activity.length > 0 && (
              <StatsBarChart
                className="stats-wide"
                variant="ranked"
                title="By Activity Type"
                data={tags.activity.map((tag) => ({
                  key: amateurRowKeyCustom(tag.tag_id, tag.amateur), // CUSTOM
                  label: tag.tag_name,
                  count: tag.count,
                  to: yearInReviewOStatsPath(oStatsTagPathCustom(tag), year),
                  actionLabel: "View O events for",
                }))}
                unit={O_UNIT}
              />
            )}
          </StatsChartGroup>
        </>
      )}
      <YearInReviewLibrarySections
        year={year}
        data={library.data}
        description={libraryNote}
      />
    </>
  );
};

const YearInReview: React.FC = () => {
  const params = useParams<{ year?: string }>();
  // CUSTOM: years with O's on either instance, or scenes added.
  const amateur = useAmateurOStatsCustom();
  const { data, error, loading } =
    useBothOStatsQueriesCustom<IYearInReviewYearsData>(
      amateur,
      YEAR_IN_REVIEW_YEARS,
      {},
      {},
      mergeYearInReviewYearsCustom
    );
  const libraryYears = useYearInReviewLibraryYearsQuery();
  const { years, year } = useMemo(
    () =>
      yearInReviewYears(
        data?.years ?? [],
        parseYearInReviewYear(params.year),
        libraryYears.data?.yearInReviewLibraryYears
      ),
    [data?.years, libraryYears.data?.yearInReviewLibraryYears, params.year]
  );
  const yearCounts = useMemo(
    () => new Map((data?.years ?? []).map((item) => [item.year, item.count])),
    [data?.years]
  );
  const oYears = useMemo(
    () =>
      (data?.years ?? [])
        .filter((item) => item.count > 0)
        .map((item) => item.year),
    [data?.years]
  );
  const title = year ? `${year} in Review` : "Year in Review";
  const titleProps = useTitleProps(title);
  const pageError = error ?? libraryYears.error;

  if (loading || libraryYears.loading) {
    return (
      <>
        <Helmet {...titleProps} />
        <StatsPage loading loadingMessage="Loading the year..." />
      </>
    );
  }

  return (
    <StatsPage className="year-review-page">
      <Helmet {...titleProps} />
      <header className="year-review-hero">
        <h1>
          {year !== undefined ? (
            <>
              <span className="year-review-year">{year}</span>
              <span className="year-review-subtitle">in Review</span>
            </>
          ) : (
            "Year in Review"
          )}
        </h1>
        {years.length > 1 && (
          <nav className="year-review-years" aria-label="Year">
            {years.map((item) => (
              <Link
                aria-current={item === year ? "page" : undefined}
                className={cx("stats-chip", { active: item === year })}
                key={item}
                to={yearInReviewPath(item)}
              >
                {item}
              </Link>
            ))}
          </nav>
        )}
      </header>
      {pageError && <ErrorMessage error={pageError.message} />}
      {!pageError && year === undefined && (
        <Alert variant="secondary">No dated O&apos;s or scenes yet.</Alert>
      )}
      {!pageError && year !== undefined && (
        <YearInReviewContent
          key={year}
          year={year}
          years={oYears}
          yearCounts={yearCounts}
          amateur={amateur} // CUSTOM
        />
      )}
    </StatsPage>
  );
};

export default YearInReview;
