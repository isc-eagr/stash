import { formatAppDateCustom } from "src/utils/appLocale_custom"; // CUSTOM
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { Button, ButtonGroup, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useHistory } from "react-router-dom";
import cx from "classnames";
import * as GQL from "src/core/generated-graphql";
import { Icon } from "../Shared/Icon";
import { GalleryLink, TagLink, SceneMarkerLink } from "../Shared/TagLink";
import { HoverPopover } from "../Shared/HoverPopover";
import NavUtils from "src/utils/navigation";
import TextUtils from "src/utils/text";
import { SceneQueue } from "src/models/sceneQueue";
import { useConfigurationContext } from "src/hooks/Config";
import { SceneCardPerformerPopover } from "./SceneCardPerformerPopover_custom"; // CUSTOM
import { GridCard } from "../Shared/GridCard/GridCard";
import { RatingBanner } from "../Shared/RatingBanner";
import { FormattedMessage } from "react-intl";
import {
  faBox,
  faCopy,
  faFilm,
  faImages,
  faMapMarkerAlt,
  faTag,
} from "@fortawesome/free-solid-svg-icons";
import { objectPath, objectTitle } from "src/core/files";
import { PreviewScrubber } from "./PreviewScrubber";
import { PatchComponent } from "src/patch";
import { StudioOverlay } from "../Shared/GridCard/StudioOverlay";
import { GroupTag } from "../Groups/GroupTag";
import { FileSize } from "../Shared/FileSize";
import { OCounterButton } from "../Shared/CountButton";
import { defaultPreviewVolume } from "src/core/config";
import {
  getRatingCardClass,
  hasRoyalSapphireSceneMarker,
  isRatingCardHomePage,
} from "src/utils/ratingCardStyles_custom"; // CUSTOM
import { SceneCardInsights } from "./SceneCardInsights_custom"; // CUSTOM
import { SceneActivityBar } from "./SceneActivityBar_custom"; // CUSTOM
import { SceneRatingStrip } from "./SceneRatingStrip_custom"; // CUSTOM
import { SceneOutstandingCaption } from "./SceneOutstandingCaption_custom"; // CUSTOM
import { getSceneActivityMetrics } from "./sceneActivityMetricsData_custom"; // CUSTOM
import {
  getSceneActivityBarCustom,
  sceneActivityBarShowsSortCustom,
} from "./sceneActivityBarData_custom"; // CUSTOM
import type { SceneCardInsightPerformerRoleStats } from "./sceneCardInsightsData_custom"; // CUSTOM
import { SortMetricBadgeCustom } from "../Shared/SortMetricBadge_custom"; // CUSTOM
import { getSceneSortMetricCustom } from "./sceneSortMetric_custom"; // CUSTOM
import { StashDBMatchesCardButton } from "./SceneDetails/StashDBMatchesCount"; // CUSTOM
import {
  sceneOTotalCustom,
  sceneStashDBMatchesTotalCustom,
  sceneTotalHintCustom,
} from "./sceneReleaseTotals_custom"; // CUSTOM
import {
  catalogCardSortHighlightClassCustom,
  hasCatalogCardSortValueCustom,
  isCatalogCardSortHighlightedCustom,
} from "../Shared/catalogCardSortHighlight_custom"; // CUSTOM

interface IScenePreviewProps {
  isPortrait: boolean;
  image?: string;
  video?: string;
  soundActive: boolean;
  volume?: number;
  vttPath?: string;
  onScrubberClick?: (timestamp: number) => void;
  disabled?: boolean;
}

export const ScenePreview: React.FC<IScenePreviewProps> = React.memo(
  ({
    image,
    video,
    isPortrait,
    soundActive,
    vttPath,
    onScrubberClick,
    disabled,
    volume,
  }) => {
    const videoEl = useRef<HTMLVideoElement>(null);

    // CUSTOM: begin - keep one observer per preview and release it on unmount.
    useEffect(() => {
      const observedVideo = videoEl.current;
      if (!observedVideo) return;

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.intersectionRatio > 0)
            // Catch is necessary due to DOMException if user hovers before clicking on page
            observedVideo.play().catch(() => {});
          else observedVideo.pause();
        });
      });

      observer.observe(observedVideo);
      return () => {
        observer.disconnect();
        observedVideo.pause();
      };
    }, []);
    // CUSTOM: end

    useEffect(() => {
      if (videoEl?.current?.volume)
        videoEl.current.volume = soundActive ? (volume ?? 0) / 100 : 0;
    }, [volume, soundActive]);

    return (
      <div className={cx("scene-card-preview", { portrait: isPortrait })}>
        <img
          className="scene-card-preview-image"
          loading="lazy"
          src={image}
          alt=""
        />
        <video
          disableRemotePlayback
          // CUSTOM: hide browser PiP hover buttons on previews.
          disablePictureInPicture
          playsInline
          muted={!soundActive}
          className="scene-card-preview-video"
          loop
          preload="none"
          ref={videoEl}
          src={video}
        />
        <PreviewScrubber
          vttPath={vttPath}
          onClick={onScrubberClick}
          disabled={disabled}
        />
      </div>
    );
  }
);

interface ISceneCardProps {
  scene: GQL.SlimSceneDataFragment;
  width?: number;
  previewHeight?: number;
  index?: number;
  queue?: SceneQueue;
  compact?: boolean;
  selecting?: boolean;
  selected?: boolean | undefined;
  zoomIndex?: number;
  onSelectedChanged?: (selected: boolean, shiftKey: boolean) => void;
  fromGroupId?: string;
  activeSortBy?: string; // CUSTOM
  activeSortDirection?: GQL.SortDirectionEnum; // CUSTOM
  roleStatsByPerformer?: ReadonlyMap<
    string,
    SceneCardInsightPerformerRoleStats
  >; // CUSTOM
  roleStatsPending?: boolean; // CUSTOM
}

const Description: React.FC<{
  sceneNumber?: number;
  className?: string; // CUSTOM
}> = ({ sceneNumber, className }) => {
  if (!sceneNumber) return null;

  return (
    <>
      <hr />
      {sceneNumber !== undefined && (
        <span className={cx("scene-group-scene-number", className)}>
          <FormattedMessage id="scene" /> #{sceneNumber}
        </span>
      )}
    </>
  );
};

const SceneCardPopovers = React.memo(
  PatchComponent("SceneCard.Popovers", (props: ISceneCardProps) => {
    const file = useMemo(
      () => (props.scene.files.length > 0 ? props.scene.files[0] : undefined),
      [props.scene]
    );

    const sceneNumber = useMemo(() => {
      if (!props.fromGroupId) {
        return undefined;
      }

      const group = props.scene.groups.find(
        (g) => g.group.id === props.fromGroupId
      );
      return group?.scene_index ?? undefined;
    }, [props.fromGroupId, props.scene.groups]);

    function maybeRenderTagPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count"
      );
      if (props.scene.tags.length <= 0 && !highlighted) return;

      const popoverContent = props.scene.tags.map((tag) => (
        <TagLink key={tag.id} tag={tag} />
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
            <span>{props.scene.tags.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderPerformerPopoverButton() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "performer_count"
      );
      if (props.scene.performers.length <= 0 && !highlighted) return;

      // CUSTOM
      return (
        <SceneCardPerformerPopover
          scene={props.scene}
          className={catalogCardSortHighlightClassCustom(
            props.activeSortBy,
            "performer_count"
          )}
        />
      );
    }

    function maybeRenderGroupPopoverButton() {
      if (props.scene.groups.length <= 0) return;

      const popoverContent = props.scene.groups.map((sceneGroup) => (
        <GroupTag key={sceneGroup.group.id} group={sceneGroup.group} />
      ));

      return (
        <HoverPopover
          placement="bottom"
          content={popoverContent}
          className="group-count tag-tooltip"
        >
          <Button className="minimal">
            <Icon icon={faFilm} />
            <span>{props.scene.groups.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderSceneMarkerPopoverButton() {
      if (props.scene.scene_markers.length <= 0) return;

      const popoverContent = props.scene.scene_markers.map((marker) => {
        const markerWithScene = { ...marker, scene: { id: props.scene.id } };
        return <SceneMarkerLink key={marker.id} marker={markerWithScene} />;
      });

      return (
        <HoverPopover
          className="marker-count"
          placement="bottom"
          content={popoverContent}
        >
          <Button className="minimal">
            <Icon icon={faMapMarkerAlt} />
            <span>{props.scene.scene_markers.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderOCounter() {
      const highlighted = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "o_counter"
      );
      const oTotal = sceneOTotalCustom(props.scene); // CUSTOM: plus release O's
      if (oTotal.total || highlighted) {
        const hint = sceneTotalHintCustom(oTotal);
        return (
          <OCounterButton
            className={cx(
              catalogCardSortHighlightClassCustom(
                props.activeSortBy,
                "o_counter"
              ),
              hint.className
            )}
            value={oTotal.total}
            valueTitle={hint.title}
          />
        );
      }
    }

    function maybeRenderGallery() {
      if (props.scene.galleries.length <= 0) return;

      const popoverContent = props.scene.galleries.map((gallery) => (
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
            <span>{props.scene.galleries.length}</span>
          </Button>
        </HoverPopover>
      );
    }

    function maybeRenderOrganized() {
      if (props.scene.organized) {
        return (
          <OverlayTrigger
            overlay={<Tooltip id="organised-tooltip">{"Organized"}</Tooltip>}
            placement="bottom"
          >
            {/* CUSTOM: highlight the organized icon when it owns the sort. */}
            <div
              className={cx(
                "organized",
                catalogCardSortHighlightClassCustom(
                  props.activeSortBy,
                  "organized"
                )
              )}
            >
              <Button className="minimal">
                <Icon icon={faBox} />
              </Button>
            </div>
          </OverlayTrigger>
        );
      }
    }

    function maybeRenderDupeCopies() {
      const phash = file
        ? file.fingerprints.find((fp) => fp.type === "phash")
        : undefined;

      if (phash) {
        return (
          <div className="other-copies extra-scene-info">
            <Button
              href={NavUtils.makeScenesPHashMatchUrl(phash.value)}
              className="minimal"
            >
              <Icon icon={faCopy} />
            </Button>
          </div>
        );
      }
    }

    function maybeRenderPopoverButtonGroup() {
      const highlightsVisiblePopoverMetric = isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "tag_count",
        "performer_count",
        "o_counter",
        "group_scene_number"
      ); // CUSTOM
      // CUSTOM: keep insights visible even when the card has no popover controls
      const shouldRenderPopoverGroup =
        !props.compact &&
        (props.scene.tags.length > 0 ||
          props.scene.performers.length > 0 ||
          props.scene.groups.length > 0 ||
          props.scene.scene_markers.length > 0 ||
          sceneOTotalCustom(props.scene).total > 0 || // CUSTOM: plus release O's
          props.scene.galleries.length > 0 ||
          props.scene.organized ||
          !!sceneStashDBMatchesTotalCustom(props.scene) || // CUSTOM
          sceneNumber !== undefined ||
          highlightsVisiblePopoverMetric);

      return (
        <>
          {shouldRenderPopoverGroup && (
            <Description
              sceneNumber={sceneNumber}
              className={catalogCardSortHighlightClassCustom(
                props.activeSortBy,
                "group_scene_number"
              )}
            />
          )}
          {shouldRenderPopoverGroup && (
            <ButtonGroup className="card-popovers">
              {maybeRenderTagPopoverButton()}
              {maybeRenderPerformerPopoverButton()}
              {maybeRenderGroupPopoverButton()}
              {maybeRenderSceneMarkerPopoverButton()}
              {maybeRenderOCounter()}

              {maybeRenderGallery()}
              {/* CUSTOM */}
              <StashDBMatchesCardButton
                className={catalogCardSortHighlightClassCustom(
                  props.activeSortBy,
                  "stashdb_matches"
                )}
                total={sceneStashDBMatchesTotalCustom(props.scene)}
                stashIDs={props.scene.stash_ids}
              />
              {maybeRenderOrganized()}
              {maybeRenderDupeCopies()}
            </ButtonGroup>
          )}
        </>
      );
    }

    return <>{maybeRenderPopoverButtonGroup()}</>;
  })
);

const SceneCardDetails = React.memo(
  PatchComponent("SceneCard.Details", (props: ISceneCardProps) => {
    const { configuration } = useConfigurationContext(); // CUSTOM
    const sortDirection =
      props.activeSortDirection ?? GQL.SortDirectionEnum.Asc; // CUSTOM
    const roleTagIds = configuration?.ui?.roleTagIds;
    const activityMetrics = useMemo(
      () => getSceneActivityMetrics(props.scene, roleTagIds ?? {}),
      [props.scene, roleTagIds]
    ); // CUSTOM
    const activityBar = useMemo(
      () => getSceneActivityBarCustom(activityMetrics),
      [activityMetrics]
    ); // CUSTOM
    const sortMetric = getSceneSortMetricCustom(
      props.activeSortBy,
      props.scene,
      sortDirection,
      roleTagIds ?? {},
      props.fromGroupId,
      activityMetrics
    ); // CUSTOM
    const file = props.scene.files[0];
    const contextualGroupSceneNumber = props.fromGroupId
      ? props.scene.groups.find(
          (sceneGroup) => sceneGroup.group.id === props.fromGroupId
        )?.scene_index
      : undefined; // CUSTOM
    const embeddedSortMetric =
      sceneActivityBarShowsSortCustom(props.activeSortBy, activityBar) ||
      (!props.compact &&
        isCatalogCardSortHighlightedCustom(
          props.activeSortBy,
          "tag_count",
          "performer_count",
          "o_counter"
        )) ||
      (!props.compact &&
        ((isCatalogCardSortHighlightedCustom(
          props.activeSortBy,
          "stashdb_matches"
        ) &&
          !!sceneStashDBMatchesTotalCustom(props.scene)) ||
          (isCatalogCardSortHighlightedCustom(
            props.activeSortBy,
            "organized"
          ) &&
            props.scene.organized))) ||
      (!props.compact &&
        (contextualGroupSceneNumber ?? 0) > 0 &&
        isCatalogCardSortHighlightedCustom(
          props.activeSortBy,
          "group_scene_number"
        )) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "title") &&
        props.scene.title !== "" &&
        !!objectTitle(props.scene)) ||
      (isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "effective_date"
      ) &&
        hasCatalogCardSortValueCustom(props.scene.effective_date)) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "duration") &&
        (file?.duration ?? 0) > 0) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "resolution") &&
        !!file?.width &&
        !!file.height) ||
      (isCatalogCardSortHighlightedCustom(
        props.activeSortBy,
        "interactive_speed"
      ) &&
        hasCatalogCardSortValueCustom(props.scene.interactive_speed)) ||
      (isCatalogCardSortHighlightedCustom(props.activeSortBy, "rating") &&
        hasCatalogCardSortValueCustom(props.scene.rating100)); // CUSTOM

    return (
      <div className="scene-card__details">
        <SortMetricBadgeCustom
          metric={embeddedSortMetric ? undefined : sortMetric}
          sortDirection={sortDirection}
        />
        {/* CUSTOM: effective_date; date and insights share a line */}
        <div className="scene-meta-line">
          <span
            className={cx(
              "scene-card__date",
              hasCatalogCardSortValueCustom(props.scene.effective_date) &&
                catalogCardSortHighlightClassCustom(
                  props.activeSortBy,
                  "effective_date"
                )
            )}
          >
            {
              formatAppDateCustom(
                props.scene.effective_date ?? props.scene.date
              ) /* CUSTOM */
            }
          </span>
          <SceneCardInsights
            scene={props.scene}
            roleStatsByPerformer={props.roleStatsByPerformer}
            roleStatsPending={props.roleStatsPending}
          />
        </div>
        {/* CUSTOM: activity bar and rating strip replace the activity boxes */}
        <SceneActivityBar
          sceneId={props.scene.id}
          bar={activityBar}
          activity={activityMetrics?.activity ?? []}
          activeSortBy={props.activeSortBy}
          outstandingBatteries
        />
        <SceneRatingStrip scene={props.scene} nutReportInline />
        <span className="file-path extra-scene-info">
          {objectPath(props.scene)}
        </span>
        {/* CUSTOM: scene descriptions remain exclusive to scene detail pages */}
      </div>
    );
  })
);

const SceneCardOverlays = React.memo(
  PatchComponent("SceneCard.Overlays", (props: ISceneCardProps) => {
    const ret = useMemo(() => {
      return (
        <StudioOverlay studio={props.scene.studio} disabled={props.selecting} />
      );
    }, [props.scene.studio, props.selecting]);

    return ret;
  })
);

interface ISceneSpecsOverlay {
  scene: GQL.SlimSceneDataFragment;
  activeSortBy?: string; // CUSTOM
}

export const SceneSpecsOverlay: React.FC<ISceneSpecsOverlay> = React.memo(
  PatchComponent("SceneCard.SceneSpecs", ({ scene, activeSortBy }) => {
    const file = scene.files?.[0];
    if (!file) return null;
    return (
      <div className="scene-specs-overlay">
        <span className="overlay-filesize extra-scene-info">
          <FileSize size={file.size} />
        </span>
        {file.width && file.height ? (
          <span
            className={cx(
              "overlay-resolution",
              catalogCardSortHighlightClassCustom(activeSortBy, "resolution")
            )}
          >
            {TextUtils.resolution(file.width, file.height)}
          </span>
        ) : (
          ""
        )}
        {file.duration > 0 ? (
          <span
            className={cx(
              "overlay-duration",
              catalogCardSortHighlightClassCustom(activeSortBy, "duration")
            )}
          >
            {TextUtils.secondsToTimestamp(file.duration)}
          </span>
        ) : (
          ""
        )}
      </div>
    );
  })
);

const SceneCardImage = React.memo(
  PatchComponent("SceneCard.Image", (props: ISceneCardProps) => {
    const history = useHistory();
    const { configuration } = useConfigurationContext();
    const cont = configuration?.interface.continuePlaylistDefault ?? false;

    const file = useMemo(
      () => (props.scene.files.length > 0 ? props.scene.files[0] : undefined),
      [props.scene]
    );

    function maybeRenderInteractiveSpeedOverlay() {
      return (
        <div
          className={cx(
            "scene-interactive-speed-overlay",
            catalogCardSortHighlightClassCustom(
              props.activeSortBy,
              "interactive_speed"
            )
          )}
        >
          {props.scene.interactive_speed ?? ""}
        </div>
      );
    }

    const onScrubberClick = useCallback(
      (timestamp: number) => {
        if (props.selecting) return;
        const link = props.queue
          ? props.queue.makeLink(props.scene.id, {
              sceneIndex: props.index,
              continue: cont,
              start: timestamp,
            })
          : `/scenes/${props.scene.id}?t=${timestamp}`;

        history.push(link);
      },
      [props.selecting, props.queue, props.scene.id, props.index, cont, history]
    );

    function isPortrait() {
      const width = file?.width ? file.width : 0;
      const height = file?.height ? file.height : 0;
      return height > width;
    }

    return (
      <>
        <ScenePreview
          image={props.scene.paths.screenshot ?? undefined}
          video={props.scene.paths.preview ?? undefined}
          isPortrait={isPortrait()}
          soundActive={configuration?.interface?.soundOnPreview ?? false}
          volume={configuration?.ui.previewVolume ?? defaultPreviewVolume}
          vttPath={props.scene.paths.vtt ?? undefined}
          onScrubberClick={onScrubberClick}
          disabled={props.selecting}
        />
        {/* CUSTOM: the rating criteria strip below replaces the hover summary */}
        {props.scene.rating100 !== undefined &&
        props.scene.rating100 !== null ? (
          <RatingBanner
            rating={props.scene.rating100}
            compact
            className={catalogCardSortHighlightClassCustom(
              props.activeSortBy,
              "rating"
            )}
          />
        ) : null}
        <SceneSpecsOverlay
          scene={props.scene}
          activeSortBy={props.activeSortBy}
        />
        {maybeRenderInteractiveSpeedOverlay()}
        {/* CUSTOM: outstanding activity caption */}
        <SceneOutstandingCaption scene={props.scene} />
      </>
    );
  })
);

export const SceneCard = React.memo(
  PatchComponent("SceneCard", (props: ISceneCardProps) => {
    const { configuration } = useConfigurationContext();

    const file = useMemo(
      () => (props.scene.files.length > 0 ? props.scene.files[0] : undefined),
      [props.scene]
    );

    function zoomIndex() {
      if (!props.compact && props.zoomIndex !== undefined) {
        return `zoom-${props.zoomIndex}`;
      }

      return "";
    }

    function filelessClass() {
      if (!props.scene.files.length) {
        return "fileless";
      }

      return "";
    }

    // CUSTOM: begin - rating-based card styling
    function getRatingClass() {
      return getRatingCardClass({
        rating: props.scene.rating100,
        tags: props.scene.tags,
        goatTagId: configuration?.ui?.roleTagIds?.goatTagId,
        theme: configuration?.ui?.ratingCardTheme,
        thresholds: configuration?.ui?.ratingCardThresholds,
        overrideTagIds: configuration?.ui?.ratingCardOverrideTagIds,
        ratingScores: props.scene.rating_scores, // CUSTOM
        sceneHasRoyalSapphireBonus: hasRoyalSapphireSceneMarker(
          props.scene.scene_markers,
          configuration?.ui?.roleTagIds?.goatTagId,
          props.scene.scene_marker_tag_ancestors
        ), // CUSTOM
        disabled: isRatingCardHomePage(),
      });
    }
    // CUSTOM: end

    const cont = configuration?.interface.continuePlaylistDefault ?? false;

    const sceneLink = props.queue
      ? props.queue.makeLink(props.scene.id, {
          sceneIndex: props.index,
          continue: cont,
        })
      : `/scenes/${props.scene.id}`;
    const cardTitle = objectTitle(props.scene); // CUSTOM: highlight title sorts in place

    return (
      <GridCard
        className={`scene-card ${zoomIndex()} ${filelessClass()} ${getRatingClass()}`} // CUSTOM: getRatingClass
        url={sceneLink}
        title={
          cardTitle &&
          props.scene.title !== "" &&
          isCatalogCardSortHighlightedCustom(props.activeSortBy, "title") ? (
            <span className="catalog-sort-highlight">{cardTitle}</span>
          ) : (
            cardTitle
          )
        } // CUSTOM
        width={props.width}
        linkClassName="scene-card-link"
        thumbnailSectionClassName="video-section"
        resumeTime={props.scene.resume_time ?? undefined}
        duration={file?.duration ?? undefined}
        interactiveHeatmap={
          props.scene.interactive_speed
            ? (props.scene.paths.interactive_heatmap ?? undefined)
            : undefined
        }
        image={<SceneCardImage {...props} />}
        overlays={<SceneCardOverlays {...props} />}
        details={<SceneCardDetails {...props} />}
        popovers={<SceneCardPopovers {...props} />}
        selected={props.selected}
        selecting={props.selecting}
        onSelectedChanged={props.onSelectedChanged}
      />
    );
  })
);
