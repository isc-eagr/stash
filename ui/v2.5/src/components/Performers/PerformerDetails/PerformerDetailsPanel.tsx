import { formatAppDateCustom } from "src/utils/appLocale_custom"; // CUSTOM
import React, { PropsWithChildren } from "react";
import { useIntl } from "react-intl";
import { TagLink } from "src/components/Shared/TagLink";
import * as GQL from "src/core/generated-graphql";
import TextUtils from "src/utils/text";
import { DetailItem } from "src/components/Shared/DetailItem";
import { CountryFlag } from "src/components/Shared/CountryFlag";
import { StashIDPill } from "src/components/Shared/StashID";
import {
  FormatAge,
  FormatCircumcised,
  FormatHeight,
  FormatPenisLength,
  FormatWeight,
  formatYearRange,
} from "../PerformerList";
import { PatchComponent } from "src/patch";
import { CustomFields } from "src/components/Shared/CustomFields";

interface IPerformerDetails {
  performer: GQL.PerformerDataFragment;
  collapsed?: boolean;
  fullWidth?: boolean;
  excludedFields?: readonly string[]; // CUSTOM: scene performer overview omissions
  linkTarget?: React.HTMLAttributeAnchorTarget; // CUSTOM: optional external navigation behavior
  ageFromDate?: string | null; // CUSTOM: scene date for the vato's age in that scene
}

const PerformerDetailGroup: React.FC<PropsWithChildren<IPerformerDetails>> =
  PatchComponent("PerformerDetailsPanel.DetailGroup", ({ children }) => {
    return <div className="detail-group">{children}</div>;
  });

export const PerformerDetailsPanel: React.FC<IPerformerDetails> =
  PatchComponent("PerformerDetailsPanel", (props) => {
    const {
      performer,
      fullWidth,
      collapsed,
      excludedFields = [],
      linkTarget,
      ageFromDate,
    } = props; // CUSTOM
    const isFieldExcluded = (field: string) => excludedFields.includes(field); // CUSTOM

    // Network state
    const intl = useIntl();

    function renderTagsField() {
      if (!performer.tags.length) {
        return;
      }
      return (
        <ul className="pl-0">
          {(performer.tags ?? []).map((tag) => (
            <TagLink
              key={tag.id}
              linkType="performer"
              tag={tag}
              target={linkTarget} // CUSTOM
            />
          ))}
        </ul>
      );
    }

    function renderStashIDs() {
      if (!performer.stash_ids.length) {
        return;
      }

      return (
        <ul className="pl-0">
          {performer.stash_ids.map((stashID) => (
            <li key={stashID.stash_id} className="row no-gutters">
              <StashIDPill stashID={stashID} linkType="performers" />
            </li>
          ))}
        </ul>
      );
    }

    const details = performer?.details
      ?.replace(/\[((?:http|www\.)[^\n\]]+)\]/gm, "")
      .trim();

    return (
      <PerformerDetailGroup {...props}>
        {performer.gender === GQL.GenderEnum.Male ? (
          <DetailItem
            id="gender"
            value={intl.formatMessage({
              id: "gender_types.MALE",
            })}
            fullWidth={fullWidth}
          />
        ) : (
          ""
        )}
        <DetailItem
          id="age"
          value={
            !fullWidth
              ? TextUtils.age(performer.birthdate, performer.death_date)
              : FormatAge(performer.birthdate, performer.death_date)
          }
          title={
            !fullWidth
              ? TextUtils.formatFuzzyDate(
                  intl,
                  performer.birthdate ?? undefined
                )
              : ""
          }
          fullWidth={fullWidth}
        />
        {/* CUSTOM: begin - age when the scene was made */}
        {!!ageFromDate && !!performer.birthdate && (
          <DetailItem
            id="age_in_scene"
            label="Age in scene"
            value={TextUtils.age(performer.birthdate, ageFromDate)}
            title={TextUtils.formatFuzzyDate(intl, ageFromDate)}
            fullWidth={fullWidth}
          />
        )}
        {/* CUSTOM: end */}
        <DetailItem
          id="death_date"
          // CUSTOM: DD-MMM-YYYY
          value={formatAppDateCustom(performer.death_date)}
          fullWidth={fullWidth}
        />
        {performer.country ? (
          <DetailItem
            id="country"
            value={
              <CountryFlag
                country={performer.country}
                className="mr-2"
                includeName={true}
              />
            }
            fullWidth={fullWidth}
          />
        ) : (
          ""
        )}
        <DetailItem
          id="ethnicity"
          value={performer?.ethnicity}
          fullWidth={fullWidth}
        />
        <DetailItem
          id="hair_color"
          value={performer?.hair_color}
          fullWidth={fullWidth}
        />
        <DetailItem
          id="eye_color"
          value={performer?.eye_color}
          fullWidth={fullWidth}
        />
        <DetailItem
          id="height"
          value={FormatHeight(performer.height_cm)}
          fullWidth={fullWidth}
        />
        <DetailItem
          id="weight"
          value={FormatWeight(performer.weight)}
          fullWidth={fullWidth}
        />
        <DetailItem
          id="penis_length"
          value={FormatPenisLength(performer.penis_length)}
          fullWidth={fullWidth}
        />
        <DetailItem
          id="circumcised"
          value={FormatCircumcised(performer.circumcised)}
          fullWidth={fullWidth}
        />
        {/* CUSTOM: begin - optional field omissions for compact overview surfaces */}
        {!isFieldExcluded("tattoos") && (
          <DetailItem
            id="tattoos"
            value={performer?.tattoos}
            fullWidth={fullWidth}
          />
        )}
        {!isFieldExcluded("piercings") && (
          <DetailItem
            id="piercings"
            value={performer?.piercings}
            fullWidth={fullWidth}
          />
        )}
        {/* CUSTOM: end */}
        <DetailItem
          id="career_length"
          value={formatYearRange(
            performer?.career_start,
            performer?.career_end
          )}
          fullWidth={fullWidth}
        />
        <DetailItem id="details" value={details} fullWidth={fullWidth} />
        {/* CUSTOM: scene performer overview shows tags under the name */}
        {!isFieldExcluded("tags") && (
          <DetailItem
            id="tags"
            value={renderTagsField()}
            fullWidth={fullWidth}
          />
        )}
        {/* CUSTOM: scene performer overview omits Stash IDs. */}
        {!isFieldExcluded("stash_ids") && (
          <DetailItem
            id="stash_ids"
            value={renderStashIDs()}
            fullWidth={fullWidth}
          />
        )}
        {(fullWidth || !collapsed) && (
          <CustomFields values={performer.custom_fields} />
        )}
      </PerformerDetailGroup>
    );
  });

export const CompressedPerformerDetailsPanel: React.FC<IPerformerDetails> =
  PatchComponent("CompressedPerformerDetailsPanel", ({ performer }) => {
    // Network state
    const intl = useIntl();

    function scrollToTop() {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    return (
      <div className="sticky detail-header">
        <div className="sticky detail-header-group">
          <a className="performer-name" onClick={() => scrollToTop()}>
            {performer.name}
          </a>
          {performer.gender === GQL.GenderEnum.Male ? (
            <>
              <span className="detail-divider">/</span>
              <span className="performer-gender">
                {intl.formatMessage({ id: "gender_types.MALE" })}
              </span>
            </>
          ) : (
            ""
          )}
          {performer.birthdate ? (
            <>
              <span className="detail-divider">/</span>
              <span
                className="performer-age"
                title={TextUtils.formatFuzzyDate(
                  intl,
                  performer.birthdate ?? undefined
                )}
              >
                {TextUtils.age(performer.birthdate, performer.death_date)}
              </span>
            </>
          ) : (
            ""
          )}
          {performer.country ? (
            <>
              <span className="detail-divider">/</span>
              <span className="performer-country">
                <CountryFlag
                  country={performer.country}
                  className="mr-2"
                  includeName={true}
                />
              </span>
            </>
          ) : (
            ""
          )}
        </div>
      </div>
    );
  });
