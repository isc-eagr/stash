import { formatAppDateCustom } from "src/utils/appLocale_custom"; // CUSTOM
import React, { MouseEvent, useMemo } from "react";
import { Button, ButtonGroup } from "react-bootstrap";
import cx from "classnames";
import * as GQL from "src/core/generated-graphql";
import { Icon } from "src/components/Shared/Icon";
import { GalleryLink, TagLink } from "src/components/Shared/TagLink";
import { HoverPopover } from "src/components/Shared/HoverPopover";
import { PerformerPopoverButton } from "src/components/Shared/PerformerPopoverButton";
import { GridCard } from "src/components/Shared/GridCard/GridCard";
import { RatingBanner } from "src/components/Shared/RatingBanner";
import {
  faBox,
  faImages,
  faSearch,
  faTag,
} from "@fortawesome/free-solid-svg-icons";
import { imageTitle } from "src/core/files";
import { PatchComponent } from "src/patch";
import { TruncatedText } from "../Shared/TruncatedText";
import { StudioOverlay } from "../Shared/GridCard/StudioOverlay";
import { OCounterButton } from "../Shared/CountButton";
import { useConfigurationContext } from "src/hooks/Config"; // CUSTOM
import {
  getRatingCardClass,
  isRatingCardHomePage,
} from "src/utils/ratingCardStyles_custom"; // CUSTOM
import { SortMetricBadgeCustom } from "../Shared/SortMetricBadge_custom"; // CUSTOM
import { getImageSortMetricCustom } from "./imageSortMetric_custom"; // CUSTOM
import {
  catalogCardSortHighlightClassCustom,
  hasCatalogCardSortValueCustom,
  isCatalogCardSortHighlightedCustom,
} from "../Shared/catalogCardSortHighlight_custom"; // CUSTOM

interface IImageCardProps {
  image: GQL.SlimImageDataFragment;
  cardWidth?: number;
  selecting?: boolean;
  selected?: boolean | undefined;
  zoomIndex: number;
  onSelectedChanged?: (selected: boolean, shiftKey: boolean) => void;
  onPreview?: (ev: MouseEvent) => void;
  activeSortBy?: string; // CUSTOM
  activeSortDirection?: GQL.SortDirectionEnum; // CUSTOM
}

const ImageCardPopovers = PatchComponent(
  "ImageCard.Popovers",
  (props: IImageCardProps) => {
    function maybeRenderTagPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count"
      );
      if (props.image.tags.length <= 0 && !highlighted) return;

      const popoverContent = props.image.tags.map((tag) => (
        <TagLink key={tag.id} tag={tag} linkType="image" />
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
            <span>{props.image.tags.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderPerformerPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "performer_count"
      );
      if (props.image.performers.length <= 0 && !highlighted) return;

      return (
        <PerformerPopoverButton
          performers={props.image.performers}
          linkType="image"
          className={catalogCardSortHighlightClassCustom(
            props.activeSortBy,
            "performer_count"
          )} // CUSTOM
        />
      );
    }

    function maybeRenderOCounter() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "o_counter"
      );
      if (props.image.o_counter || highlighted) {
        return (
          <OCounterButton
            className={catalogCardSortHighlightClassCustom(
              props.activeSortBy,
              "o_counter"
            )}
            value={props.image.o_counter ?? 0}
          />
        );
      }
    }

    function maybeRenderGallery() {
      if (props.image.galleries.length <= 0) return;

      const popoverContent = props.image.galleries.map((gallery) => (
        <GalleryLink key={gallery.id} gallery={gallery} />
      ));

      return (
        <HoverPopover
          className="gallery-count"
          placement="bottom"
          content={popoverContent}
        >
          <Button className="minimal">
            <Icon icon={faImages} />
            <span>{props.image.galleries.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderOrganized() {
      if (props.image.organized) {
        return (
          <div className="organized">
            <Button className="minimal">
              <Icon icon={faBox} />
            </Button>
          </div>
        );
      }
    }

    if (
      props.image.tags.length > 0 ||
      props.image.performers.length > 0 ||
      props.image.o_counter ||
      props.image.galleries.length > 0 ||
      props.image.organized ||
      isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count",
        "performer_count",
        "o_counter"
      ) // CUSTOM
    ) {
      return (
        <>
          <hr />
          <ButtonGroup className="card-popovers">
            {maybeRenderTagPopoverButton()}
            {maybeRenderPerformerPopoverButton()}
            {maybeRenderOCounter()}
            {maybeRenderGallery()}
            {maybeRenderOrganized()}
          </ButtonGroup>
        </>
      );
    }

    return null;
  }
);

const ImageCardDetails = PatchComponent(
  "ImageCard.Details",
  (props: IImageCardProps) => {
    const sortDirection =
      props.activeSortDirection ?? GQL.SortDirectionEnum.Asc; // CUSTOM
    const sortMetric = getImageSortMetricCustom(
      props.activeSortBy,
      props.image
    ); // CUSTOM
    const embeddedSortMetric =
      isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count",
        "performer_count",
        "o_counter"
      ) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "date") &&
        hasCatalogCardSortValueCustom(props.image.date)) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "rating") &&
        hasCatalogCardSortValueCustom(props.image.rating100)); // CUSTOM
    return (
      <div className="image-card__details">
        <SortMetricBadgeCustom
          metric={embeddedSortMetric ? undefined : sortMetric}
          sortDirection={sortDirection}
        />
        <span
          className={cx(
            "image-card__date",
            hasCatalogCardSortValueCustom(props.image.date) &&
              catalogCardSortHighlightClassCustom(props.activeSortBy, "date")
          )}
        >
          {formatAppDateCustom(props.image.date) /* CUSTOM */}
        </span>
        <TruncatedText
          className="image-card__description"
          text={props.image.details}
          lineCount={3}
        />
      </div>
    );
  }
);

const ImageCardOverlays = PatchComponent(
  "ImageCard.Overlays",
  (props: IImageCardProps) => {
    const ret = useMemo(() => {
      return (
        <StudioOverlay studio={props.image.studio} disabled={props.selecting} />
      );
    }, [props.image.studio, props.selecting]);

    return ret;
  }
);

const ImageCardImage = PatchComponent(
  "ImageCard.Image",
  (props: IImageCardProps) => {
    const file = useMemo(
      () =>
        props.image.visual_files.length > 0
          ? props.image.visual_files[0]
          : undefined,
      [props.image]
    );

    function isPortrait() {
      const width = file?.width ? file.width : 0;
      const height = file?.height ? file.height : 0;
      return height > width;
    }

    const source =
      props.image.paths.preview !== ""
        ? (props.image.paths.preview ?? "")
        : (props.image.paths.thumbnail ?? "");
    const video = source.includes("preview");
    const ImagePreview = video ? "video" : "img";

    return (
      <>
        <div className={cx("image-card-preview", { portrait: isPortrait() })}>
          <ImagePreview
            loop={video}
            autoPlay={video}
            playsInline={video}
            className="image-card-preview-image"
            alt={props.image.title ?? ""}
            src={source}
          />
          {props.onPreview ? (
            <div className="preview-button">
              <Button onClick={props.onPreview}>
                <Icon icon={faSearch} />
              </Button>
            </div>
          ) : undefined}
        </div>
        <RatingBanner
          rating={props.image.rating100}
          compact
          className={catalogCardSortHighlightClassCustom(
            props.activeSortBy,
            "rating"
          )}
        />
      </>
    );
  }
);

export const ImageCard: React.FC<IImageCardProps> = PatchComponent(
  "ImageCard",
  (props: IImageCardProps) => {
    // CUSTOM: begin - premium/classic rating card styling
    const { configuration } = useConfigurationContext();
    const ratingCardTheme = configuration?.ui?.ratingCardTheme;
    const goatTagId = configuration?.ui?.roleTagIds?.goatTagId;
    const ratingCardClass = getRatingCardClass({
      rating: props.image.rating100,
      tags: props.image.tags,
      goatTagId,
      theme: ratingCardTheme,
      thresholds: configuration?.ui?.ratingCardThresholds,
      overrideTagIds: configuration?.ui?.ratingCardOverrideTagIds,
      disabled: isRatingCardHomePage(),
    });
    // CUSTOM: end

    return (
      <GridCard
        className={cx("image-card", `zoom-${props.zoomIndex}`, ratingCardClass)} // CUSTOM
        url={`/images/${props.image.id}`}
        width={props.cardWidth}
        title={imageTitle(props.image)}
        linkClassName="image-card-link"
        image={<ImageCardImage {...props} />}
        details={<ImageCardDetails {...props} />}
        overlays={<ImageCardOverlays {...props} />}
        popovers={<ImageCardPopovers {...props} />}
        selected={props.selected}
        selecting={props.selecting}
        onSelectedChanged={props.onSelectedChanged}
      />
    );
  }
);
