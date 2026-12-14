import { getAppLocaleCustom } from "src/utils/appLocale_custom"; // CUSTOM
import React from "react";
import { Icon } from "src/components/Shared/Icon";
import { faFingerprint } from "@fortawesome/free-solid-svg-icons";
import * as GQL from "src/core/generated-graphql";

interface IStudioExtraCountsProps {
  studio: GQL.StudioDetailDataFragment;
  includeChildStudios: boolean;
}

// CUSTOM: the StashDB Matches average beside the studio rating (Facials and
// Unique vatos were removed from the header).
export const StudioExtraCounts: React.FC<IStudioExtraCountsProps> = ({
  studio,
  includeChildStudios,
}) => {
  // CUSTOM: average StashDB Matches per scraped scene; display only, since
  // no page lists matches.
  function maybeRenderStashDBMatchesButton() {
    const average = includeChildStudios
      ? studio.average_stashdb_matches_all
      : studio.average_stashdb_matches;
    if (average === null || average === undefined) return null;

    return (
      <span
        className="scene-category-count stashdb-matches-average"
        title="Avg StashDB Matches per scene"
      >
        <Icon icon={faFingerprint} className="category-icon-fa" />
        <span>
          {average.toLocaleString(getAppLocaleCustom(), {
            maximumFractionDigits: 1,
          })}
        </span>
      </span>
    );
  }

  return (
    <span className="studio-extra-counts">
      {maybeRenderStashDBMatchesButton()}
    </span>
  );
};
