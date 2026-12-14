import { formatAppDateCustom } from "src/utils/appLocale_custom"; // CUSTOM
import { Button, ButtonGroup, OverlayTrigger, Tooltip } from "react-bootstrap";
import React, { MouseEvent, useMemo, useState } from "react";
import * as GQL from "src/core/generated-graphql";
import { GridCard } from "../Shared/GridCard/GridCard";
import { HoverPopover } from "../Shared/HoverPopover";
import { Icon } from "../Shared/Icon";
import { SceneLink, TagLink } from "../Shared/TagLink";
import { TruncatedText } from "../Shared/TruncatedText";
import { PerformerPopoverButton } from "../Shared/PerformerPopoverButton";
import { PopoverCountButton } from "../Shared/PopoverCountButton";
import NavUtils from "src/utils/navigation";
import { RatingBanner } from "../Shared/RatingBanner";
import {
  faBox,
  faPlayCircle,
  faSearch,
  faTag,
} from "@fortawesome/free-solid-svg-icons";
import { galleryTitle } from "src/core/galleries";
import { StudioOverlay } from "../Shared/GridCard/StudioOverlay";
import { GalleryPreviewScrubber } from "./GalleryPreviewScrubber";
import cx from "classnames";
import { PatchComponent } from "src/patch";
import { useConfigurationContext } from "src/hooks/Config"; // CUSTOM
import {
  getRatingCardClass,
  isRatingCardHomePage,
} from "src/utils/ratingCardStyles_custom"; // CUSTOM
import { SortMetricBadgeCustom } from "../Shared/SortMetricBadge_custom"; // CUSTOM
import { getGallerySortMetricCustom } from "./gallerySortMetric_custom"; // CUSTOM
import {
  catalogCardSortHighlightClassCustom,
  hasCatalogCardSortValueCustom,
  isCatalogCardSortHighlightedCustom,
} from "../Shared/catalogCardSortHighlight_custom"; // CUSTOM

interface IGalleryPreviewProps {
  gallery: GQL.SlimGalleryDataFragment;
  onScrubberClick?: (index: number) => void;
  onPreview?: (ev: MouseEvent) => void;
  disabled?: boolean;
}

export const GalleryPreview: React.FC<IGalleryPreviewProps> = React.memo(
  ({ gallery, onScrubberClick, onPreview, disabled }) => {
    const [imgSrc, setImgSrc] = useState<string | undefined>(
      gallery.paths.cover ?? undefined
    );

    return (
      <div className={cx("gallery-card-cover")}>
        {!!imgSrc && (
          <img
            loading="lazy"
            className="gallery-card-image"
            alt={gallery.title ?? ""}
            src={imgSrc}
          />
        )}
        {gallery.image_count > 0 && (
          <GalleryPreviewScrubber
            previewPath={gallery.paths.preview}
            defaultPath={gallery.paths.cover ?? ""}
            imageCount={gallery.image_count}
            onClick={onScrubberClick}
            onPathChanged={setImgSrc}
            disabled={disabled}
          />
        )}
        {onPreview && gallery.image_count > 0 ? (
          <div className="preview-button">
            <Button onClick={onPreview}>
              <Icon icon={faSearch} />
            </Button>
          </div>
        ) : undefined}
      </div>
    );
  }
);

interface IGalleryCardProps {
  gallery: GQL.SlimGalleryDataFragment;
  cardWidth?: number;
  selecting?: boolean;
  selected?: boolean | undefined;
  zoomIndex?: number;
  onSelectedChanged?: (selected: boolean, shiftKey: boolean) => void;
  onPreview?: (index: number, ev?: MouseEvent) => void;
  activeSortBy?: string; // CUSTOM
  activeSortDirection?: GQL.SortDirectionEnum; // CUSTOM
}

const GalleryCardPopovers = React.memo(
  PatchComponent("GalleryCard.Popovers", (props: IGalleryCardProps) => {
    function maybeRenderScenePopoverButton() {
      if (props.gallery.scenes.length === 0) return;

      const popoverContent = props.gallery.scenes.map((scene) => (
        <SceneLink key={scene.id} scene={scene} />
      ));

      return (
        <HoverPopover
          className="scene-count"
          placement="bottom"
          content={popoverContent}
        >
          <Button className="minimal">
            <Icon icon={faPlayCircle} />
            <span>{props.gallery.scenes.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderTagPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count"
      );
      if (props.gallery.tags.length <= 0 && !highlighted) return;

      const popoverContent = props.gallery.tags.map((tag) => (
        <TagLink key={tag.id} tag={tag} linkType="gallery" />
      ));

      return (
        <HoverPopover
          className={cx(
            "tag-count",
            catalogCardSortHighlightClassCustom(props.activeSortBy, "tag_count")
          )} // CUSTOM
          placement="bottom"
          content={popoverContent}
        >
          <Button className="minimal">
            <Icon icon={faTag} />
            <span>{props.gallery.tags.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderPerformerPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "performer_count"
      );
      if (props.gallery.performers.length <= 0 && !highlighted) return;

      return (
        <PerformerPopoverButton
          performers={props.gallery.performers}
          linkType="gallery"
          className={catalogCardSortHighlightClassCustom(
            props.activeSortBy,
            "performer_count"
          )} // CUSTOM
        />
      );
    }

    function maybeRenderImagesPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "images_count"
      );
      if (!props.gallery.image_count && !highlighted) return;

      return (
        <PopoverCountButton
          className={cx(
            "image-count",
            catalogCardSortHighlightClassCustom(
              props.activeSortBy,
              "images_count"
            )
          )} // CUSTOM
          type="image"
          count={props.gallery.image_count}
          url={NavUtils.makeGalleryImagesUrl(props.gallery)}
        />
      );
    }

    function maybeRenderOrganized() {
      if (props.gallery.organized) {
        return (
          <OverlayTrigger
            overlay={<Tooltip id="organised-tooltip">{"Organized"}</Tooltip>}
            placement="bottom"
          >
            <div className="organized">
              <Button className="minimal">
                <Icon icon={faBox} />
              </Button>
            </div>
          </OverlayTrigger>
        );
      }
    }

    function maybeRenderPopoverButtonGroup() {
      if (
        props.gallery.scenes.length > 0 ||
        props.gallery.performers.length > 0 ||
        props.gallery.tags.length > 0 ||
        props.gallery.organized ||
        props.gallery.image_count > 0 ||
        isCatalogCardSortHighlightedCustom(
          props.activeSortBy,
          "tag_count",
          "performer_count",
          "images_count"
        ) // CUSTOM
      ) {
        return (
          <>
            <hr />
            <ButtonGroup className="card-popovers">
              {maybeRenderImagesPopoverButton()}
              {maybeRenderTagPopoverButton()}
              {maybeRenderPerformerPopoverButton()}
              {maybeRenderScenePopoverButton()}
              {maybeRenderOrganized()}
            </ButtonGroup>
          </>
        );
      }
    }

    return <>{maybeRenderPopoverButtonGroup()}</>;
  })
);

const GalleryCardDetails = React.memo(
  PatchComponent("GalleryCard.Details", (props: IGalleryCardProps) => {
    const sortDirection =
      props.activeSortDirection ?? GQL.SortDirectionEnum.Asc; // CUSTOM
    const sortMetric = getGallerySortMetricCustom(
      props.activeSortBy,
      props.gallery
    ); // CUSTOM
    const embeddedSortMetric =
      isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count",
        "performer_count",
        "images_count"
      ) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "date") &&
        hasCatalogCardSortValueCustom(props.gallery.date)) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "rating") &&
        hasCatalogCardSortValueCustom(props.gallery.rating100)); // CUSTOM
    return (
      <div className="gallery-card__details">
        <SortMetricBadgeCustom
          metric={embeddedSortMetric ? undefined : sortMetric}
          sortDirection={sortDirection}
        />
        <span
          className={cx(
            "gallery-card__date",
            hasCatalogCardSortValueCustom(props.gallery.date) &&
              catalogCardSortHighlightClassCustom(props.activeSortBy, "date")
          )}
        >
          {formatAppDateCustom(props.gallery.date) /* CUSTOM */}
        </span>
        <TruncatedText
          className="gallery-card__description"
          text={props.gallery.details}
          lineCount={3}
        />
      </div>
    );
  })
);

const GalleryCardOverlays = React.memo(
  PatchComponent("GalleryCard.Overlays", (props: IGalleryCardProps) => {
    const ret = useMemo(() => {
      return (
        <StudioOverlay
          studio={props.gallery.studio}
          disabled={props.selecting}
        />
      );
    }, [props.gallery.studio, props.selecting]);

    return ret;
  })
);

const GalleryCardImage = React.memo(
  PatchComponent("GalleryCard.Image", (props: IGalleryCardProps) => {
    const onPreview = props.selecting ? undefined : props.onPreview;

    return (
      <>
        <GalleryPreview
          gallery={props.gallery}
          onScrubberClick={onPreview ? (i) => onPreview(i) : undefined}
          onPreview={onPreview ? (ev) => onPreview(0, ev) : undefined}
          disabled={props.selecting}
        />
        <RatingBanner
          rating={props.gallery.rating100}
          compact
          className={catalogCardSortHighlightClassCustom(
            props.activeSortBy,
            "rating"
          )}
        />
      </>
    );
  })
);

export const GalleryCard = React.memo(
  PatchComponent("GalleryCard", (props: IGalleryCardProps) => {
    // CUSTOM: begin - premium/classic rating card styling
    const { configuration } = useConfigurationContext();
    const ratingCardTheme = configuration?.ui?.ratingCardTheme;
    const goatTagId = configuration?.ui?.roleTagIds?.goatTagId;
    const ratingCardClass = getRatingCardClass({
      rating: props.gallery.rating100,
      tags: props.gallery.tags,
      goatTagId,
      theme: ratingCardTheme,
      thresholds: configuration?.ui?.ratingCardThresholds,
      overrideTagIds: configuration?.ui?.ratingCardOverrideTagIds,
      disabled: isRatingCardHomePage(),
    });
    // CUSTOM: end

    return (
      <GridCard
        className={cx(
          "gallery-card",
          `zoom-${props.zoomIndex}`,
          ratingCardClass
        )} // CUSTOM
        url={`/galleries/${props.gallery.id}`}
        width={props.cardWidth}
        title={galleryTitle(props.gallery)}
        linkClassName="gallery-card-header"
        image={<GalleryCardImage {...props} />}
        overlays={<GalleryCardOverlays {...props} />}
        details={<GalleryCardDetails {...props} />}
        popovers={<GalleryCardPopovers {...props} />}
        selected={props.selected}
        selecting={props.selecting}
        onSelectedChanged={props.onSelectedChanged}
      />
    );
  })
);
