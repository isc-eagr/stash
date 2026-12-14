// CUSTOM: Year in Review. Height and verga of the vatos you came to, and the
// Sex and Oral top → bottom ethnicity grids, from the main library.
import React, { useMemo } from "react";
import { StatsDateField } from "src/core/generated-graphql";
import { StatsBarChart } from "src/components/StatsBarChart_custom";
import { useVatoStatsCompactQuery } from "src/components/VatoStats/useVatoStatsCompactQuery_custom";
import { VatoStatsRolePairGrids } from "src/components/VatoStats/VatoStatsRolePairGrids_custom";
import type { VatoStatsPerformer } from "src/components/VatoStats/vatoStatsCompactData_custom";
import {
  vatoHeightBucket,
  vatoVergaBucket,
} from "src/components/VatoStats/vatoStatsMetrics_custom";
import {
  yearInReviewFilteredPath,
  yearInReviewRanges,
  yearInReviewStatsPath,
  yearInReviewVatoBuckets,
} from "./yearInReview_custom";

const VATO_UNIT: [string, string] = ["vato", "vatos"];

// Each vato counts once; categories match Vato Stats' chart filters.
const CHARTS: Array<{
  category: string;
  title: string;
  bucket: (vato: VatoStatsPerformer) => string | undefined;
  label: (key: string) => string;
}> = [
  {
    category: "height",
    title: "Height",
    bucket: (vato) => vatoHeightBucket(vato.height_cm),
    label: (key) => key,
  },
  {
    category: "penis",
    title: "Verga",
    bucket: (vato) => vatoVergaBucket(vato.penis_length),
    label: (key) => `${key} cm`,
  },
];

export const YearInReviewVatos: React.FC<{ year: number }> = ({ year }) => {
  // A stable range: the compact query refetches when it changes.
  const range = useMemo(() => yearInReviewRanges(year).range, [year]);
  const { data, loading } = useVatoStatsCompactQuery(
    undefined,
    undefined,
    range
  );
  const vatos = data.vatoStatsPerformers;
  const charts = useMemo(
    () =>
      CHARTS.map((chart) => ({
        ...chart,
        ...yearInReviewVatoBuckets(vatos, chart.bucket, chart.label),
      })),
    [vatos]
  );
  // Vato Stats with the same O-date year, optionally filtered to one bar.
  const vatoStats = (filter?: {
    category: string;
    label: string;
    value: string;
  }) =>
    yearInReviewStatsPath(
      filter
        ? yearInReviewFilteredPath("/vatostats", "vato", filter)
        : "/vatostats",
      year,
      StatsDateField.ODate
    );

  if (loading) return null;

  return (
    <>
      {charts.map((chart) => (
        <StatsBarChart
          key={chart.category}
          title={chart.title}
          unit={VATO_UNIT}
          sortable
          data={chart.data.map((bucket) => ({
            ...bucket,
            to: vatoStats({
              category: chart.category,
              label: bucket.label,
              value: bucket.key,
            }),
            actionLabel: "View in Vato Stats",
          }))}
          emptyLabel={`No ${chart.title.toLowerCase()} set for these vatos.`}
          unknown={{ count: chart.unknownCount, to: vatoStats() }}
        />
      ))}
      <VatoStatsRolePairGrids dateRange={range} vatos={vatos} />
    </>
  );
};
