import {
  usePerformerStudioCount,
  usePerformerMarkerCount,
} from "../performerDetailCounts_custom"; // CUSTOM
import React, { useEffect, useMemo, useState } from "react";
import type { ApolloQueryResult } from "@apollo/client"; // CUSTOM
import { Tabs, Tab } from "react-bootstrap"; // CUSTOM: Button, Col, Row unused
import { FormattedMessage, useIntl } from "react-intl";
import { useHistory, Redirect, RouteComponentProps } from "react-router-dom";
import { Helmet } from "react-helmet";
import cx from "classnames";
import Mousetrap from "mousetrap";
import * as GQL from "src/core/generated-graphql";
import "src/components/Shared/statsPanel_custom.scss"; // CUSTOM
import {
  useFindPerformer,
  usePerformerUpdate,
  usePerformerDestroy,
  mutateMetadataAutoTag,
} from "src/core/StashService";
import { DetailsEditNavbar } from "src/components/Shared/DetailsEditNavbar";
import { ErrorMessage } from "src/components/Shared/ErrorMessage";
// CUSTOM: Button imported above; removed unused ButtonGroup and duplicate import of react-bootstrap
import { LoadingIndicator } from "src/components/Shared/LoadingIndicator";
import { useToast } from "src/hooks/Toast";
import { useConfigurationContext } from "src/hooks/Config";
import { RatingAdvisorButton } from "src/components/Shared/RatingAdvisor_custom"; // CUSTOM
import { PerformerSceneAverageRating } from "../PerformerSceneRatingAdvisor_custom"; // CUSTOM
import { RatingCriteriaStrip } from "src/components/Shared/RatingCriteriaStrip_custom"; // CUSTOM
import { RatingAdvisorOTrackCustom } from "src/components/Shared/RatingAdvisorOTrack_custom"; // CUSTOM
import { Icon } from "src/components/Shared/Icon"; // CUSTOM
import { faUser } from "@fortawesome/free-solid-svg-icons"; // CUSTOM
import {
  CompressedPerformerDetailsPanel,
  PerformerDetailsPanel,
} from "./PerformerDetailsPanel";
import { PerformerScenesPanel } from "./PerformerScenesPanel";
import { PerformerGalleriesPanel } from "./PerformerGalleriesPanel";
import { PerformerGroupsPanel } from "./PerformerGroupsPanel";
import { PerformerImagesPanel } from "./PerformerImagesPanel";
import { PerformerMarkersPanel } from "./PerformerMarkersPanel"; // CUSTOM
import { PerformerAppearsWithPanel } from "./performerAppearsWithPanel";
// CUSTOM: begin
import { PerformerAppearsWithByRolePanel } from "./PerformerAppearsWithByRolePanel";
import { PerformerStudiosPanel } from "./PerformerStudiosPanel";
import { PerformerStatsPanel } from "./PerformerStatsPanel";
// CUSTOM: end
import { PerformerEditPanel } from "./PerformerEditPanel";
import { PerformerMergeModal } from "../PerformerMergeDialog";
import { SubmitStashBoxDraft } from "src/components/Dialogs/SubmitDraft"; // CUSTOM
import { DetailImage } from "src/components/Shared/DetailImage";
import { useLoadStickyHeader } from "src/hooks/detailsPanel";
import { useScrollToTopOnMount } from "src/hooks/scrollToTop";
import { ExternalLinkButtons } from "src/components/Shared/ExternalLinksButton";
import { BackgroundImage } from "src/components/Shared/DetailsPage/BackgroundImage";
import {
  TabTitleCounter,
  useTabKey,
} from "src/components/Shared/DetailsPage/Tabs";
import { DetailTitle } from "src/components/Shared/DetailsPage/DetailTitle";
import { FavoriteIcon } from "src/components/Shared/FavoriteIcon";
import { AliasList } from "src/components/Shared/DetailsPage/AliasList";
import { HeaderImage } from "src/components/Shared/DetailsPage/HeaderImage";
import { LightboxLink } from "src/hooks/Lightbox/LightboxLink";
import { PatchComponent } from "src/patch";
import { ILightboxImage } from "src/hooks/Lightbox/types";
import { goBackOrReplace } from "src/utils/history";
import { OCounterButton } from "src/components/Shared/CountButton";
// CUSTOM: begin
import { PerformerCategoryStrip } from "./PerformerCategoryStrip";
import { ActivityStatsCharts } from "src/components/Shared/ActivityStatsCharts_custom"; // CUSTOM
import { Counter } from "src/components/Shared/Counter";
import { PerformerImageManager } from "./PerformerImageManager";
import { PerformerVersatility } from "./PerformerVersatility_custom"; // CUSTOM
import {
  usePerformerCardRoleStats,
  withExactPerformerMarkerCounts,
} from "../performerRoleStats_custom"; // CUSTOM
// CUSTOM: end

interface IProps {
  performer: GQL.PerformerDataFragment;
  tabKey?: TabKey;
  refetch: () => Promise<ApolloQueryResult<GQL.FindPerformerProfileQuery>>; // CUSTOM
}

interface IPerformerParams {
  id: string;
  tab?: string;
}

const validTabs = [
  "default",
  "scenes",
  "galleries",
  "images",
  "groups",
  // CUSTOM: begin
  "markers",
  "studios",
  "stats",
  // CUSTOM: end
  "appearswith",
  "appearswithbyrole", // CUSTOM
] as const;
type TabKey = (typeof validTabs)[number];

function isTabKey(tab: string): tab is TabKey {
  return validTabs.includes(tab as TabKey);
}

const PerformerTabs: React.FC<{
  tabKey?: TabKey;
  performer: GQL.PerformerDataFragment;
  abbreviateCounter: boolean;
}> = ({ tabKey, performer, abbreviateCounter }) => {
  // CUSTOM: begin - count-only queries for tab badges.
  const studiosCount = usePerformerStudioCount(performer.id);
  const performerMarkersCount = usePerformerMarkerCount(performer.id);
  // CUSTOM: end

  // CUSTOM: begin - fetch exact lightweight co-performer count for "Partners" tab
  const { data: coPerformerCountData } = GQL.usePerformerCoPerformerCountQuery({
    variables: { performer_id: performer.id },
  });
  const uniqueCoPerformerCount =
    coPerformerCountData?.performerCoPerformerCount ?? 0;
  // CUSTOM: end

  const populatedDefaultTab = useMemo(() => {
    let ret: TabKey = "scenes";
    if (performer.scene_count === 0) {
      if (performer.gallery_count !== 0) {
        ret = "galleries";
      } else if (performer.image_count !== 0) {
        ret = "images";
      } else if (performer.group_count !== 0) {
        ret = "groups";
      }
    }

    return ret;
  }, [performer]);

  const { activeTabKey, setTabKey } = useTabKey({
    tabKey,
    validTabs,
    defaultTabKey: populatedDefaultTab,
    baseURL: `/performers/${performer.id}`,
  });

  useEffect(() => {
    Mousetrap.bind("c", () => setTabKey("scenes"));
    Mousetrap.bind("g", () => setTabKey("galleries"));
    Mousetrap.bind("m", () => setTabKey("groups"));

    return () => {
      Mousetrap.unbind("c");
      Mousetrap.unbind("g");
      Mousetrap.unbind("m");
    };
  });

  return (
    <Tabs
      id="performer-tabs"
      mountOnEnter
      unmountOnExit
      activeKey={activeTabKey}
      onSelect={setTabKey}
    >
      <Tab
        eventKey="scenes"
        title={
          <TabTitleCounter
            messageID="scenes"
            count={performer.scene_count}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        <PerformerScenesPanel
          active={activeTabKey === "scenes"}
          performer={performer}
        />
      </Tab>

      <Tab
        eventKey="galleries"
        title={
          <TabTitleCounter
            messageID="galleries"
            count={performer.gallery_count}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        <PerformerGalleriesPanel
          active={activeTabKey === "galleries"}
          performer={performer}
        />
      </Tab>
      <Tab
        eventKey="images"
        title={
          <TabTitleCounter
            messageID="images"
            count={performer.image_count}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        <PerformerImagesPanel
          active={activeTabKey === "images"}
          performer={performer}
        />
      </Tab>
      <Tab
        eventKey="groups"
        title={
          <TabTitleCounter
            messageID="groups"
            count={performer.group_count}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        <PerformerGroupsPanel
          active={activeTabKey === "groups"}
          performer={performer}
        />
      </Tab>
      {/* CUSTOM: begin - Markers tab */}
      <Tab
        eventKey="markers"
        title={
          <>
            <FormattedMessage id="markers" defaultMessage="Markers" />
            <Counter
              count={performerMarkersCount}
              abbreviateCounter={abbreviateCounter}
              hideZero
            />
          </>
        }
      >
        <PerformerMarkersPanel
          active={activeTabKey === "markers"}
          performer={performer}
        />
      </Tab>
      {/* CUSTOM: end */}

      {/* CUSTOM: begin - hidden appears-with, appears-with-by-role, studios tabs */}
      {/* HIDDEN: This tab is hidden in this fork but kept for upstream merge compatibility */}
      {false && (
        <Tab
          eventKey="appearswith"
          title={
            <TabTitleCounter
              messageID="appears_with"
              count={performer.performer_count}
              abbreviateCounter={abbreviateCounter}
            />
          }
        >
          <PerformerAppearsWithPanel
            active={activeTabKey === "appearswith"}
            performer={performer}
          />
        </Tab>
      )}
      <Tab
        eventKey="appearswithbyrole"
        title={
          <>
            <FormattedMessage
              id="appears_with_by_role"
              defaultMessage="Partners"
            />
            {uniqueCoPerformerCount > 0 && (
              <Counter
                abbreviateCounter={abbreviateCounter}
                count={uniqueCoPerformerCount}
              />
            )}
          </>
        }
      >
        <PerformerAppearsWithByRolePanel
          active={activeTabKey === "appearswithbyrole"}
          performer={performer}
        />
      </Tab>
      <Tab
        eventKey="studios"
        title={
          <TabTitleCounter
            messageID="studios"
            count={studiosCount}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        <PerformerStudiosPanel
          active={activeTabKey === "studios"}
          performer={performer}
        />
      </Tab>
      <Tab eventKey="stats" title="Stats">
        <PerformerStatsPanel
          active={activeTabKey === "stats"}
          performer={performer}
        />
      </Tab>
      {/* CUSTOM: end */}
    </Tabs>
  );
};

interface IPerformerHeaderImageProps {
  activeImage: string | null | undefined;
  collapsed: boolean;
  encodingImage: boolean;
  lightboxImages: ILightboxImage[];
  performer: GQL.PerformerDataFragment;
  refetch: () => Promise<ApolloQueryResult<GQL.FindPerformerProfileQuery>>; // CUSTOM
}

const PerformerHeaderImage: React.FC<IPerformerHeaderImageProps> =
  PatchComponent(
    "PerformerHeaderImage",
    // CUSTOM: begin - PerformerImageManager, currentImage state
    ({ encodingImage, activeImage, performer, refetch }) => {
      const [currentImage, setCurrentImage] = React.useState(activeImage);

      React.useEffect(() => {
        setCurrentImage(activeImage);
      }, [activeImage]);

      // Build lightbox images with current image as the displayed one
      const currentLightboxImages = React.useMemo(
        () => [{ paths: { thumbnail: currentImage, image: currentImage } }],
        [currentImage]
      );

      return (
        <HeaderImage encodingImage={encodingImage}>
          <div className="d-flex flex-column align-items-center">
            {!!currentImage && (
              <PerformerImageManager
                performer={performer}
                onImageChange={setCurrentImage}
                refetch={refetch}
              >
                <LightboxLink images={currentLightboxImages}>
                  <DetailImage
                    className="performer"
                    src={currentImage}
                    alt={performer.name}
                  />
                </LightboxLink>
              </PerformerImageManager>
            )}
          </div>
        </HeaderImage>
      );
    }
  );
// CUSTOM: end

const PerformerPage: React.FC<IProps> = PatchComponent(
  "PerformerPage",
  ({ performer, tabKey, refetch }) => {
    // CUSTOM: added refetch
    const Toast = useToast();
    const history = useHistory();
    const intl = useIntl();
    const roleStatPerformers = useMemo(
      () => [{ id: performer.id }],
      [performer.id]
    ); // CUSTOM
    const roleStatsByPerformer = usePerformerCardRoleStats(roleStatPerformers); // CUSTOM
    const roleStats = withExactPerformerMarkerCounts(
      roleStatsByPerformer.get(performer.id),
      performer
    ); // CUSTOM
    const { data: castSplitData } = GQL.useFindPerformerSceneTypeCastSplitQuery(
      { variables: { id: performer.id } }
    ); // CUSTOM
    const hasActivityStats = // CUSTOM
      performer.activity_stats.sex_seconds +
        performer.activity_stats.oral_seconds +
        performer.activity_stats.solo_seconds >
      0;

    // Configuration settings
    const { configuration } = useConfigurationContext();
    const uiConfig = configuration?.ui;
    const abbreviateCounter = uiConfig?.abbreviateCounters ?? false;
    const enableBackgroundImage =
      uiConfig?.enablePerformerBackgroundImage ?? false;
    const compactExpandedDetails = uiConfig?.compactExpandedDetails ?? false;

    const [isEditing, setIsEditing] = useState<boolean>(false);
    const [isMerging, setIsMerging] = useState<boolean>(false);
    const [image, setImage] = useState<string | null>();
    const [encodingImage, setEncodingImage] = useState<boolean>(false);
    const loadStickyHeader = useLoadStickyHeader();
    const openVatoOStats = () => {
      window.open(
        `/ostats/vato/${performer.id}`,
        "_blank",
        "noopener,noreferrer"
      );
    }; // CUSTOM

    const activeImage = useMemo(() => {
      const performerImage = performer.image_path;
      if (isEditing) {
        if (image === null && performerImage) {
          const performerImageURL = new URL(performerImage);
          performerImageURL.searchParams.set("default", "true");
          return performerImageURL.toString();
        } else if (image) {
          return image;
        }
      }
      return performerImage;
    }, [image, isEditing, performer.image_path]);

    const lightboxImages = useMemo(
      () => [{ paths: { thumbnail: activeImage, image: activeImage } }],
      [activeImage]
    );

    const [updatePerformer] = usePerformerUpdate();
    const [deletePerformer, { loading: isDestroying }] = usePerformerDestroy();

    async function onAutoTag() {
      try {
        await mutateMetadataAutoTag({ performers: [performer.id] });
        Toast.success(intl.formatMessage({ id: "toast.started_auto_tagging" }));
      } catch (e) {
        Toast.error(e);
      }
    }

    // CUSTOM: begin - Merge and Submit live in the More actions menu.
    const [showDraftModal, setShowDraftModal] = useState(false);
    const stashBoxes = configuration?.general.stashBoxes ?? [];
    const extraActions = [
      {
        label: `${intl.formatMessage({ id: "actions.merge" })}...`,
        onClick: () => setIsMerging(true),
      },
      ...(stashBoxes.length
        ? [
            {
              label: intl.formatMessage({ id: "actions.submit_stash_box" }),
              onClick: () => setShowDraftModal(true),
            },
          ]
        : []),
    ];

    function renderSubmitDraftDialog() {
      if (!stashBoxes.length) return;
      return (
        <SubmitStashBoxDraft
          type="performer"
          boxes={stashBoxes}
          entity={performer}
          show={showDraftModal}
          onHide={() => setShowDraftModal(false)}
        />
      );
    }
    // CUSTOM: end

    function renderMergeDialog() {
      if (!performer.id) return;
      return (
        <PerformerMergeModal
          show={isMerging}
          onClose={(mergedId) => {
            setIsMerging(false);
            if (mergedId !== undefined && mergedId !== performer.id) {
              // By default, the merge destination is the current performer, but
              // the user can change it, in which case we need to redirect.
              history.replace(`/performers/${mergedId}`);
            }
          }}
          performers={[performer]}
        />
      );
    }

    // set up hotkeys
    useEffect(() => {
      Mousetrap.bind("e", () => toggleEditing());
      Mousetrap.bind("f", () => setFavorite(!performer.favorite));

      return () => {
        Mousetrap.unbind("e");
        Mousetrap.unbind("f");
      };
    });

    async function onSave(input: GQL.PerformerCreateInput) {
      await updatePerformer({
        variables: {
          input: {
            id: performer.id,
            ...input,
          },
        },
      });
      toggleEditing(false);
      Toast.success(
        intl.formatMessage(
          { id: "toast.updated_entity" },
          {
            entity: intl.formatMessage({ id: "performer" }).toLocaleLowerCase(),
          }
        )
      );
    }

    async function onDelete() {
      try {
        await deletePerformer({ variables: { id: performer.id } });
      } catch (e) {
        Toast.error(e);
        return;
      }

      goBackOrReplace(history, "/performers");
    }

    function toggleEditing(value?: boolean) {
      if (value !== undefined) {
        setIsEditing(value);
      } else {
        setIsEditing((e) => !e);
      }
      setImage(undefined);
    }

    function setFavorite(v: boolean) {
      if (performer.id) {
        updatePerformer({
          variables: {
            input: {
              id: performer.id,
              favorite: v,
            },
          },
        });
      }
    }

    if (isDestroying)
      // CUSTOM: begin - consistent entity vocabulary.
      return (
        <LoadingIndicator
          message={`Deleting vato ${performer.id}: ${performer.name}`}
        />
      );
    // CUSTOM: end

    const headerClassName = cx("detail-header", {
      edit: isEditing,
      // CUSTOM: every detail always shows (no expand/collapse).
      "full-width": !compactExpandedDetails,
    });

    // CUSTOM: begin - photo and identity, shared by edit mode and the rail
    const headerImage = (
      <PerformerHeaderImage
        activeImage={activeImage}
        collapsed={false} // CUSTOM: no expand/collapse
        encodingImage={encodingImage}
        lightboxImages={lightboxImages}
        performer={performer}
        refetch={refetch}
      />
    );

    const identity = (
      <div className="performer-head-identity">
        <DetailTitle
          name={performer.name}
          disambiguation={performer.disambiguation ?? undefined}
          classNamePrefix="performer"
        >
          <span className="name-icons">
            <FavoriteIcon
              favorite={performer.favorite}
              onToggleFavorite={(v) => setFavorite(v)}
            />
            <ExternalLinkButtons urls={performer.urls ?? undefined} />
          </span>
        </DetailTitle>
        <AliasList aliases={performer.alias_list} />
        <div className="quality-group">
          <RatingAdvisorButton
            entityType="performer"
            entityId={performer.id}
            rating100={performer.rating100}
            ratingScores={performer.rating_scores}
            onRatingSaved={refetch}
          />{" "}
          <PerformerSceneAverageRating performerId={performer.id} />
          {!!performer.o_counter && (
            <OCounterButton
              value={performer.o_counter}
              onIncrement={openVatoOStats}
              onValueClicked={openVatoOStats}
            />
          )}
        </div>
        {/* CUSTOM: his O Count bonus track, outside the Rating Advisor */}
        {!isEditing && !!performer.o_counter && (
          <div className="performer-o-track" title="O Count bonus">
            <RatingAdvisorOTrackCustom
              count={performer.o_counter}
              entityId={performer.id}
              entityType="performer"
              flat
            />
          </div>
        )}
      </div>
    );
    // CUSTOM: end

    return (
      <div id="performer-page" className="row">
        <Helmet>
          <title>{performer.name}</title>
        </Helmet>

        <div className={headerClassName}>
          <BackgroundImage
            imagePath={activeImage ?? undefined}
            show={enableBackgroundImage && !isEditing}
          />
          {/* CUSTOM: begin - photo card rail outside edit mode: the photo
          carries his name and ratings, the buttons sit under it, and the
          details, then stats beside Vato rating and Versatility, fill the right side. Edit mode keeps
          the photo beside the form. */}
          <div className="detail-container">
            {isEditing ? (
              <>
                {headerImage}
                <div className="row performer-header-content">
                  <div className="performer-head col">
                    <div className="performer-head-top">{identity}</div>
                    <div className="performer-head-body">
                      <div className="performer-head-details">
                        <PerformerEditPanel
                          performer={performer}
                          isVisible={isEditing}
                          onSubmit={onSave}
                          onCancel={() => toggleEditing()}
                          setImage={setImage}
                          setEncodingImage={setEncodingImage}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="performer-rail-layout">
                <aside
                  className={cx("performer-photo-rail performer-head", {
                    "performer-photo-rail--no-photo": !activeImage,
                  })}
                >
                  <div className="performer-photo-rail__photo">
                    {headerImage}
                    {identity}
                  </div>
                  <DetailsEditNavbar
                    deletionGuard={{ entity: GQL.DeletionGuardEntity.Performer, id: performer.id }} // CUSTOM
                    objectName={
                      performer?.name ?? intl.formatMessage({ id: "performer" })
                    }
                    onToggleEdit={() => toggleEditing()}
                    onDelete={onDelete}
                    onAutoTag={onAutoTag}
                    autoTagDisabled={performer.ignore_auto_tag}
                    isNew={false}
                    isEditing={false}
                    onSave={() => {}}
                    onImageChange={() => {}}
                    overflowMenu
                    extraActions={extraActions}
                  />
                </aside>
                <div className="performer-rail-insights">
                  <div className="performer-rail-details">
                    <PerformerDetailsPanel
                      performer={performer}
                      fullWidth={false}
                    />
                  </div>
                  <div className="performer-rail-insights__top">
                    <div className="performer-header-activity stats-panel-custom">
                      {/* Scene Types tiles, then the marker-time Activity Type bar */}
                      <PerformerCategoryStrip
                        performer={performer}
                        globalStatsOverride={roleStats} // retain exact marker badge values
                        tiles="full"
                        castSplit={
                          castSplitData?.findPerformer?.scene_type_cast_split
                        }
                        flushMargins
                        inPerformerTabs // scene and marker links open his tabs
                      />
                      {hasActivityStats && (
                        <ActivityStatsCharts
                          className="performer-header-activity-type"
                          legend
                          only="activity"
                          stats={performer.activity_stats}
                        />
                      )}
                    </div>
                    <div className="performer-rail-side">
                      <RatingCriteriaStrip
                        className="rating-panel rating-panel--vato"
                        entityId={performer.id}
                        entityType="performer"
                        header={
                          <h4 className="rating-panel__title">
                            <Icon icon={faUser} />
                            Vato rating
                          </h4>
                        }
                        oCount={performer.o_counter}
                        ratingScores={performer.rating_scores}
                      />
                      {roleStats && (
                        <div className="performer-versatility-box stats-panel-custom">
                          <PerformerVersatility
                            className="performer-versatility--detail"
                            performer={performer} // partner counts link to role-filtered scenes
                            inPerformerTabs // on his Scenes and Markers tabs
                            partnerHover // partner portraits on hover, like cards
                            oralBottomedPartners={
                              roleStats.oral_with_bottom_count
                            }
                            oralToppedPartners={roleStats.oral_with_top_count}
                            sexBottomedPartners={
                              roleStats.sex_with_bottom_count
                            }
                            sexToppedPartners={roleStats.sex_with_top_count}
                            facialBottomedPartners={
                              roleStats.facial_with_bottom_count
                            }
                            facialToppedPartners={
                              roleStats.facial_with_top_count
                            }
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* CUSTOM: end */}
        </div>

        {!isEditing && loadStickyHeader && (
          <CompressedPerformerDetailsPanel performer={performer} />
        )}

        <div className="detail-body">
          <div className="performer-body">
            <div className="performer-tabs">
              {!isEditing && (
                <PerformerTabs
                  tabKey={tabKey}
                  performer={performer}
                  abbreviateCounter={abbreviateCounter}
                />
              )}
            </div>
          </div>
        </div>
        {renderMergeDialog()}
        {/* CUSTOM */}
        {renderSubmitDraftDialog()}
      </div>
    );
  }
);

const PerformerLoader: React.FC<RouteComponentProps<IPerformerParams>> = ({
  location,
  match,
}) => {
  const { id, tab } = match.params;
  const { data, loading, error, refetch } = useFindPerformer(id); // CUSTOM: added refetch

  useScrollToTopOnMount();

  // CUSTOM: begin - wrap refetch to force network-only fetch
  // Wrap refetch to force network-only fetch (bypass Apollo cache)
  const forceRefetch = React.useCallback(async () => {
    return refetch({
      fetchPolicy: "network-only",
    } as unknown as Parameters<typeof refetch>[0]);
  }, [refetch]);
  // CUSTOM: end

  if (loading) return <LoadingIndicator />;
  if (error) return <ErrorMessage error={error.message} />;
  if (!data?.findPerformer)
    // CUSTOM: begin - consistent entity vocabulary.
    return <ErrorMessage error={`No vato found with id ${id}.`} />;
  // CUSTOM: end

  if (tab && !isTabKey(tab)) {
    return (
      <Redirect
        to={{
          ...location,
          pathname: `/performers/${id}`,
        }}
      />
    );
  }

  return (
    <PerformerPage
      performer={data.findPerformer}
      tabKey={tab as TabKey | undefined}
      refetch={forceRefetch} // CUSTOM
    />
  );
};

export default PerformerLoader;
