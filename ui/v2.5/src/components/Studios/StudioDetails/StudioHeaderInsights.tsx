import React from "react";
import { faFilm, faUser } from "@fortawesome/free-solid-svg-icons";
import { StudioSceneTypeTiles } from "../StudioSceneTypeTiles_custom";
import { StudioNutTile } from "../StudioNutTile_custom";
import { ActivityStatsCharts } from "src/components/Shared/ActivityStatsCharts_custom";
import { useRoleTags } from "src/hooks/useRoleTags";
import "src/components/Shared/statsPanel_custom.scss";
import { Icon } from "src/components/Shared/Icon";
import * as GQL from "src/core/generated-graphql";
import {
  StudioRatingAdvisorSection,
  studioRatingAdvisorSectionDefinitions,
} from "./StudioRatingAdvisorStats";
import {
  formatStudioHeaderRatingCustom,
  getStudioHeaderRatingPanelsCustom,
} from "./studioHeaderInsights_custom";

// CUSTOM: Scene Types and Nut tiles and the marker-time Activity Type bar in one
// stats panel (shared with Vato Detail) beside Vato averages, then Scene
// averages across the studio header. Quality lives in the Scene Stats tab.
interface IProps {
  studio: GQL.StudioDetailDataFragment;
  includeChildStudios: boolean;
}

export const StudioHeaderInsights: React.FC<IProps> = ({
  studio,
  includeChildStudios,
}) => {
  const roleTags = useRoleTags();
  const counts = includeChildStudios
    ? studio.studio_role_counts_all
    : studio.studio_role_counts;

  const { data } = GQL.useFindStudioRatingAdvisorStatsQuery({
    variables: { id: studio.id, depth: includeChildStudios ? -1 : 0 },
  });
  const stats = data?.findStudio?.studio_rating_advisor_stats;
  const { sceneKeys, showVatos } = getStudioHeaderRatingPanelsCustom(stats);
  const definition = (key: string) =>
    studioRatingAdvisorSectionDefinitions.find((d) => d.key === key)!;

  const { data: activityData } = GQL.useFindStudioActivityStatsQuery({
    variables: { id: studio.id, depth: includeChildStudios ? -1 : 0 },
  });
  const activityStats = activityData?.findStudio?.studio_activity_stats;
  const { data: castSplitData } = GQL.useFindStudioSceneTypeCastSplitQuery({
    variables: { id: studio.id, depth: includeChildStudios ? -1 : 0 },
  });
  const { data: nutData } = GQL.useFindStudioNutTypeCountsQuery({
    variables: { id: studio.id, depth: includeChildStudios ? -1 : 0 },
  });
  const nutCounts = nutData?.findStudio?.nut_type_counts;
  const hasActivity =
    !!activityStats &&
    activityStats.sex_seconds +
      activityStats.oral_seconds +
      activityStats.solo_seconds >
      0;

  const hasSceneTypes =
    !!counts &&
    counts.sex_scene_count + counts.oral_scene_count + counts.solo_scene_count >
      0;
  const hasRatings = sceneKeys.length > 0 || showVatos;
  if (!hasSceneTypes && !hasActivity && !hasRatings) return null;

  const vatoPanel = showVatos && stats && (
    <StudioRatingAdvisorSection
      className="rating-panel rating-panel--vato"
      definition={definition("performers")}
      stats={stats.performers}
      title={
        <>
          <Icon icon={faUser} />
          Vato averages
        </>
      }
    />
  );

  // Rail layout: Scene Types beside Vato averages, then Scene averages
  // full width with its criteria side by side.
  return (
    <div className="studio-header-insights">
      {(hasSceneTypes || hasActivity || vatoPanel) && (
        <div className="studio-header-insights__top">
          {(hasSceneTypes || hasActivity) && (
            <div className="studio-header-types stats-panel-custom">
              {hasSceneTypes && (
                <div className="performer-count-tiles performer-count-tiles--full performer-count-tiles--cast-split">
                  <StudioSceneTypeTiles
                    caption
                    size="full"
                    castSplit={castSplitData?.findStudio?.scene_type_cast_split}
                    counts={counts}
                    includeChildStudios={includeChildStudios}
                    studio={studio}
                    roleTags={roleTags}
                  />
                  {nutCounts && (
                    <>
                      <span
                        className="performer-count-tiles__divider"
                        aria-hidden
                      />
                      <StudioNutTile
                        counts={nutCounts}
                        depth={includeChildStudios ? -1 : 0}
                        studio={studio}
                      />
                    </>
                  )}
                </div>
              )}
              {hasActivity && (
                <ActivityStatsCharts
                  legend
                  only="activity"
                  stats={activityStats}
                />
              )}
            </div>
          )}
          {vatoPanel}
        </div>
      )}
      {stats && sceneKeys.length > 0 && (
        <section
          aria-label="Scene rating averages"
          className="rating-panel rating-panel--scenes"
        >
          <h4 className="rating-panel__title">
            <Icon icon={faFilm} />
            Scene averages
            <strong title="Overall scene rating">
              {formatStudioHeaderRatingCustom(
                stats.overall_scene_average_rating100
              )}
              /100
            </strong>
          </h4>
          <div className="rating-panel__sections">
            {sceneKeys.map((key) => (
              <StudioRatingAdvisorSection
                definition={definition(key)}
                key={key}
                stats={stats[key]}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
