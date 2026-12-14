import React from "react";
import { Link } from "react-router-dom";
import * as GQL from "src/core/generated-graphql";
import { LoadingIndicator } from "src/components/Shared/LoadingIndicator";
import { PerformerLink } from "src/components/Shared/TagLink";
import type { VersatilityCategory } from "./versatilityScale_custom";
import {
  cardRolePartnersCustom,
  type CardRolePartner,
} from "./cardRolePartners_custom";

// CUSTOM: portrait grid shown in versatility bar hovers.
export const MiniPartnerRows: React.FC<{
  partners: Array<{ id: string; name: string; image_path?: string | null }>;
  linkTarget?: React.HTMLAttributeAnchorTarget;
}> = ({ partners, linkTarget }) => (
  <div className="performer-hover-grid performer-partner-hover-grid">
    {partners.map((partner) => (
      <div
        className="performer-tag-container performer-hover-row"
        key={partner.id}
      >
        <Link
          to={`/performers/${partner.id}`}
          className="performer-tag performer-hover-image-link zoom-2"
          target={linkTarget}
          rel={linkTarget === "_blank" ? "noopener noreferrer" : undefined}
        >
          <img
            className="image-thumbnail performer-hover-image-thumbnail"
            alt={partner.name ?? ""}
            src={partner.image_path ?? ""}
          />
        </Link>
        <PerformerLink
          performer={partner}
          className="d-block"
          target={linkTarget}
        />
      </div>
    ))}
  </div>
);

// CUSTOM: versatility hover outside scenes (performer cards, Vato Detail).
// Loads the vato's partners when the popover opens; Apollo reuses them for his
// other bars.
export const PerformerCardRolePartners: React.FC<{
  performerId: string;
  category: VersatilityCategory;
  role: "top" | "bottom";
  /** Studio-scoped cards list only partners from that studio's scenes. */
  studio?: { id: string; depth: number };
  linkTarget?: React.HTMLAttributeAnchorTarget;
}> = ({ performerId, category, role, studio, linkTarget }) => {
  const { data, loading } = GQL.usePerformerCoPerformersMiniImagesQuery({
    variables: {
      performer_id: performerId,
      studio_id: studio?.id,
      studio_depth: studio?.depth,
    },
  });
  if (loading && !data) return <LoadingIndicator small inline message="" />;

  const partners: CardRolePartner[] = cardRolePartnersCustom(
    data?.performerCoPerformersByRole,
    category,
    role
  );
  return partners.length > 0 ? (
    <MiniPartnerRows linkTarget={linkTarget} partners={partners} />
  ) : (
    <span>None</span>
  );
};
