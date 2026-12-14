import { useDeletionGuard } from "src/components/Shared/DeletionGuard"; // CUSTOM
import { Tabs, Tab, Form } from "react-bootstrap";
import React, { useEffect, useMemo, useState } from "react";
import { useHistory, Redirect, RouteComponentProps } from "react-router-dom";
import { FormattedMessage, useIntl } from "react-intl";
import { Helmet } from "react-helmet";
import cx from "classnames";
import Mousetrap from "mousetrap";

import * as GQL from "src/core/generated-graphql";
import {
  useFindStudio,
  useStudioUpdate,
  useStudioDestroy,
  mutateMetadataAutoTag,
} from "src/core/StashService";
import { DetailsEditNavbar } from "src/components/Shared/DetailsEditNavbar";
import { ModalComponent } from "src/components/Shared/Modal";
import { LoadingIndicator } from "src/components/Shared/LoadingIndicator";
import { ErrorMessage } from "src/components/Shared/ErrorMessage";
import { useToast } from "src/hooks/Toast";
import { useConfigurationContext } from "src/hooks/Config";
import { StudioScenesPanel } from "./StudioScenesPanel";
import { StudioGalleriesPanel } from "./StudioGalleriesPanel";
import { StudioImagesPanel } from "./StudioImagesPanel";
import { StudioChildrenPanel } from "./StudioChildrenPanel";
import { StudioPerformersPanel } from "./StudioPerformersPanel";
import { StudioEditPanel } from "./StudioEditPanel";
import {
  CompressedStudioDetailsPanel,
  StudioDetailsPanel,
} from "./StudioDetailsPanel";
import { StudioGroupsPanel } from "./StudioGroupsPanel";
import { StudioExtraCounts } from "./StudioExtraCounts"; // CUSTOM
import { StudioStatsPanel } from "./StudioStatsPanel"; // CUSTOM
import { StudioVatoStatsPanel } from "./StudioVatoStatsPanel"; // CUSTOM
import { StudioOStatsPanel } from "./StudioOStatsPanel"; // CUSTOM
import { StudioMarkerEventStatsPanel } from "./StudioMarkerEventStatsPanel"; // CUSTOM
import { StudioHeaderInsights } from "./StudioHeaderInsights"; // CUSTOM
import { StudioSiteSyncButton } from "./StudioSiteSyncButton"; // CUSTOM
import { faTrashAlt } from "@fortawesome/free-solid-svg-icons";
import { RatingSystem } from "src/components/Shared/Rating/RatingSystem";
import { DetailImage } from "src/components/Shared/DetailImage";
import { useRatingKeybinds } from "src/hooks/keybinds";
import { useLoadStickyHeader } from "src/hooks/detailsPanel";
import { useScrollToTopOnMount } from "src/hooks/scrollToTop";
import { BackgroundImage } from "src/components/Shared/DetailsPage/BackgroundImage";
import {
  TabTitleCounter,
  useTabKey,
} from "src/components/Shared/DetailsPage/Tabs";
import { DetailTitle } from "src/components/Shared/DetailsPage/DetailTitle";
import { FavoriteIcon } from "src/components/Shared/FavoriteIcon";
import { ExternalLinkButtons } from "src/components/Shared/ExternalLinksButton";
import { AliasList } from "src/components/Shared/DetailsPage/AliasList";
import { HeaderImage } from "src/components/Shared/DetailsPage/HeaderImage";
import { goBackOrReplace } from "src/utils/history";
import { PatchComponent } from "src/patch";
import { OCounterButton } from "src/components/Shared/CountButton";
import { OrganizedButton } from "src/components/Scenes/SceneDetails/OrganizedButton";

interface IProps {
  studio: GQL.StudioDetailDataFragment; // CUSTOM: was StudioDataFragment
  tabKey?: TabKey;
  statsYear?: string; // CUSTOM
  statsMonth?: string; // CUSTOM
}

interface IStudioParams {
  id: string;
  tab?: string;
  year?: string; // CUSTOM
  month?: string; // CUSTOM
}

const validTabs = [
  "default",
  "scenes",
  "galleries",
  "images",
  "performers",
  "groups",
  "childstudios",
  "stats", // CUSTOM
  "vatostats", // CUSTOM
  "ostats", // CUSTOM
  "nutstats", // CUSTOM
  "facialstats", // CUSTOM
] as const;
type TabKey = (typeof validTabs)[number];

function isTabKey(tab: string): tab is TabKey {
  return validTabs.includes(tab as TabKey);
}

const StudioTabs: React.FC<{
  tabKey?: TabKey;
  studio: GQL.StudioDetailDataFragment; // CUSTOM: was StudioDataFragment
  abbreviateCounter: boolean;
  showAllCounts?: boolean;
  statsYear?: string; // CUSTOM
  statsMonth?: string; // CUSTOM
}> = ({
  tabKey,
  studio,
  abbreviateCounter,
  showAllCounts = false,
  // CUSTOM: begin
  statsYear,
  statsMonth,
  // CUSTOM: end
}) => {
  const [showAllDetails, setShowAllDetails] = useState<boolean>(
    showAllCounts && studio.child_studios.length > 0
  );

  const sceneCount =
    (showAllDetails ? studio.scene_count_all : studio.scene_count) ?? 0;
  const galleryCount =
    (showAllDetails ? studio.gallery_count_all : studio.gallery_count) ?? 0;
  const imageCount =
    (showAllDetails ? studio.image_count_all : studio.image_count) ?? 0;
  const performerCount =
    (showAllDetails ? studio.performer_count_all : studio.performer_count) ?? 0;
  const groupCount =
    (showAllDetails ? studio.group_count_all : studio.group_count) ?? 0;

  const populatedDefaultTab = useMemo(() => {
    let ret: TabKey = "scenes";
    if (sceneCount === 0) {
      if (galleryCount !== 0) {
        ret = "galleries";
      } else if (imageCount !== 0) {
        ret = "images";
      } else if (performerCount !== 0) {
        ret = "performers";
      } else if (groupCount !== 0) {
        ret = "groups";
      } else if (studio.child_studios.length !== 0) {
        ret = "childstudios";
      }
    }

    return ret;
  }, [
    sceneCount,
    galleryCount,
    imageCount,
    performerCount,
    groupCount,
    studio,
  ]);

  const { activeTabKey, setTabKey } = useTabKey({
    tabKey,
    validTabs,
    defaultTabKey: populatedDefaultTab,
    baseURL: `/studios/${studio.id}`,
  });

  const contentSwitch = useMemo(() => {
    if (!studio.child_studios.length) {
      return null;
    }

    return (
      <div className="item-list-header">
        <Form.Check
          id="showSubContent"
          checked={showAllDetails}
          onChange={() => setShowAllDetails(!showAllDetails)}
          type="switch"
          label={<FormattedMessage id="include_sub_studio_content" />}
        />
      </div>
    );
  }, [showAllDetails, studio.child_studios.length]);

  return (
    <Tabs
      id="studio-tabs"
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
            count={sceneCount}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        {contentSwitch}
        <StudioScenesPanel
          active={activeTabKey === "scenes"}
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab
        eventKey="galleries"
        title={
          <TabTitleCounter
            messageID="galleries"
            count={galleryCount}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        {contentSwitch}
        <StudioGalleriesPanel
          active={activeTabKey === "galleries"}
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab
        eventKey="images"
        title={
          <TabTitleCounter
            messageID="images"
            count={imageCount}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        {contentSwitch}
        <StudioImagesPanel
          active={activeTabKey === "images"}
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab
        eventKey="performers"
        title={
          <TabTitleCounter
            messageID="performers"
            count={performerCount}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        {contentSwitch}
        <StudioPerformersPanel
          active={activeTabKey === "performers"}
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab
        eventKey="groups"
        title={
          <TabTitleCounter
            messageID="groups"
            count={groupCount}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        {contentSwitch}
        <StudioGroupsPanel
          active={activeTabKey === "groups"}
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab
        eventKey="childstudios"
        title={
          <TabTitleCounter
            messageID="subsidiary_studios"
            count={studio.child_studios.length}
            abbreviateCounter={abbreviateCounter}
          />
        }
      >
        <StudioChildrenPanel
          active={activeTabKey === "childstudios"}
          studio={studio}
        />
      </Tab>
      {/* CUSTOM: begin */}
      <Tab eventKey="stats" title="Scene Stats">
        {contentSwitch}
        <StudioStatsPanel
          month={statsMonth}
          studio={studio}
          showChildStudioContent={showAllDetails}
          year={statsYear}
        />
      </Tab>
      <Tab eventKey="vatostats" title="Vato Stats">
        {contentSwitch}
        <StudioVatoStatsPanel
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab eventKey="ostats" title="O Stats">
        {contentSwitch}
        <StudioOStatsPanel
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab eventKey="nutstats" title="Nut Stats">
        {contentSwitch}
        <StudioMarkerEventStatsPanel
          kind="nut"
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      <Tab eventKey="facialstats" title="Facial Stats">
        {contentSwitch}
        <StudioMarkerEventStatsPanel
          kind="facial"
          studio={studio}
          showChildStudioContent={showAllDetails}
        />
      </Tab>
      {/* CUSTOM: end */}
    </Tabs>
  );
};

const StudioPage: React.FC<IProps> = PatchComponent(
  "StudioPage",
  ({
    studio,
    tabKey,
    // CUSTOM: begin
    statsYear,
    statsMonth,
    // CUSTOM: end
  }) => {
    const history = useHistory();
    // CUSTOM: the O icon and count open this studio's O Stats tab.
    const openStudioOStats = () => history.push(`/studios/${studio.id}/ostats`);
    const Toast = useToast();
    const intl = useIntl();

    // Configuration settings
    const { configuration } = useConfigurationContext();
    const uiConfig = configuration?.ui;
    const abbreviateCounter = uiConfig?.abbreviateCounters ?? false;
    const enableBackgroundImage =
      uiConfig?.enableStudioBackgroundImage ?? false;
    const compactExpandedDetails = uiConfig?.compactExpandedDetails ?? false;

    const loadStickyHeader = useLoadStickyHeader();

    // Editing state
    const [isEditing, setIsEditing] = useState<boolean>(false);
    const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState<boolean>(false);

    // Editing studio state
    const [image, setImage] = useState<string | null>();
    const [encodingImage, setEncodingImage] = useState<boolean>(false);

    const [updateStudio] = useStudioUpdate();
    const [deleteStudio] = useStudioDestroy({ id: studio.id });

    const showAllCounts = uiConfig?.showChildStudioContent;

    const studioImage = useMemo(() => {
      const existingPath = studio.image_path;
      if (isEditing) {
        if (image === null && existingPath) {
          const studioImageURL = new URL(existingPath);
          studioImageURL.searchParams.set("default", "true");
          return studioImageURL.toString();
        } else if (image) {
          return image;
        }
      }

      return existingPath;
    }, [isEditing, image, studio.image_path]);

    function setFavorite(v: boolean) {
      if (studio.id) {
        updateStudio({
          variables: {
            input: {
              id: studio.id,
              favorite: v,
            },
          },
        });
      }
    }

    const [organizedLoading, setOrganizedLoading] = useState(false);

    async function onOrganizedClick() {
      if (!studio.id) return;

      setOrganizedLoading(true);
      try {
        await updateStudio({
          variables: {
            input: {
              id: studio.id,
              organized: !studio.organized,
            },
          },
        });
      } catch (e) {
        Toast.error(e);
      } finally {
        setOrganizedLoading(false);
      }
    }

    // set up hotkeys
    useEffect(() => {
      Mousetrap.bind("e", () => toggleEditing());
      Mousetrap.bind("d d", () => {
        setIsDeleteAlertOpen(true);
      });
      Mousetrap.bind("f", () => setFavorite(!studio.favorite));

      return () => {
        Mousetrap.unbind("e");
        Mousetrap.unbind("d d");
        Mousetrap.unbind("f");
      };
    });

    useRatingKeybinds(
      true,
      configuration?.ui.ratingSystemOptions?.type,
      setRating
    );

    async function onSave(input: GQL.StudioCreateInput) {
      await updateStudio({
        variables: {
          input: {
            id: studio.id,
            ...input,
          },
        },
      });
      toggleEditing(false);
      Toast.success(
        intl.formatMessage(
          { id: "toast.updated_entity" },
          { entity: intl.formatMessage({ id: "studio" }).toLocaleLowerCase() }
        )
      );
    }

    async function onAutoTag() {
      if (!studio.id) return;
      try {
        await mutateMetadataAutoTag({ studios: [studio.id] });
        Toast.success(intl.formatMessage({ id: "toast.started_auto_tagging" }));
      } catch (e) {
        Toast.error(e);
      }
    }

    async function onDelete() {
      try {
        await deleteStudio();
      } catch (e) {
        Toast.error(e);
        return;
      }

      goBackOrReplace(history, "/studios");
    }

    // CUSTOM: items with O's can't be deleted; warnings need confirming.
    const deletionGuard = useDeletionGuard(
      GQL.DeletionGuardEntity.Studio,
      [studio.id],
      isDeleteAlertOpen
    );

    function renderDeleteAlert() {
      return (
        <ModalComponent
          show={isDeleteAlertOpen}
          icon={faTrashAlt}
          accept={{
            text: intl.formatMessage({ id: "actions.delete" }),
            variant: "danger",
            onClick: onDelete,
          }}
          cancel={{ onClick: () => setIsDeleteAlertOpen(false) }}
          disabled={!deletionGuard.canDelete} // CUSTOM
        >
          <p>
            <FormattedMessage
              id="dialogs.delete_confirm"
              values={{
                entityName:
                  studio.name ??
                  intl.formatMessage({ id: "studio" }).toLocaleLowerCase(),
              }}
            />
          </p>
          {/* CUSTOM */}
          {deletionGuard.content}
        </ModalComponent>
      );
    }

    function toggleEditing(value?: boolean) {
      if (value !== undefined) {
        setIsEditing(value);
      } else {
        setIsEditing((e) => !e);
      }
      setImage(undefined);
    }

    function setRating(v: number | null) {
      if (studio.id) {
        updateStudio({
          variables: {
            input: {
              id: studio.id,
              rating100: v,
            },
          },
        });
      }
    }

    const headerClassName = cx("detail-header", {
      edit: isEditing,
      // CUSTOM: every detail always shows (no expand/collapse).
      "full-width": !compactExpandedDetails,
    });

    // CUSTOM: shared by edit mode (beside the form) and the profile rail.
    const headerImage = (
      <div className="detail-header-image-wrapper">
        <HeaderImage encodingImage={encodingImage}>
          {studioImage && (
            <DetailImage className="logo" alt={studio.name} src={studioImage} />
          )}
        </HeaderImage>
      </div>
    );

    return (
      <div id="studio-page" className="row">
        <Helmet>
          <title>{studio.name ?? intl.formatMessage({ id: "studio" })}</title>
        </Helmet>

        <div className={headerClassName}>
          <BackgroundImage
            imagePath={studio.image_path ?? undefined}
            show={enableBackgroundImage && !isEditing}
          />
          <div className="detail-container">
            {/* CUSTOM: studio image wrapper; outside edit mode it opens the profile rail. */}
            {isEditing && headerImage}
            <div className={cx("row", { "studio-rail-layout": !isEditing })}>
              <div
                className={cx("studio-head col", {
                  "studio-profile-rail": !isEditing,
                })}
              >
                {/* CUSTOM */}
                {!isEditing && headerImage}
                <DetailTitle name={studio.name ?? ""} classNamePrefix="studio">
                  <span className="name-icons">
                    <FavoriteIcon
                      favorite={studio.favorite}
                      onToggleFavorite={(v) => setFavorite(v)}
                    />
                    <OrganizedButton
                      loading={organizedLoading}
                      organized={studio.organized}
                      onClick={onOrganizedClick}
                    />
                    <ExternalLinkButtons urls={studio.urls} />
                  </span>
                </DetailTitle>

                <AliasList aliases={studio.aliases} />
                <div className="quality-group">
                  <RatingSystem
                    value={studio.rating100}
                    onSetRating={(value) => setRating(value)}
                    max={100} // CUSTOM
                    clickToRate
                    withoutContext
                  />
                  {/* CUSTOM: the O icon and count open the O Stats tab */}
                  {showAllCounts && studio.o_counter_all ? (
                    <OCounterButton
                      value={studio.o_counter_all}
                      onIncrement={openStudioOStats}
                      onValueClicked={openStudioOStats}
                    />
                  ) : !showAllCounts && studio.o_counter ? (
                    <OCounterButton
                      value={studio.o_counter}
                      onIncrement={openStudioOStats}
                      onValueClicked={openStudioOStats}
                    />
                  ) : null}
                  {/* CUSTOM: supplemental counts beside the rating. */}
                  {!isEditing && (
                    <StudioExtraCounts
                      studio={studio}
                      includeChildStudios={
                        !!showAllCounts && studio.child_studios.length > 0
                      }
                    />
                  )}
                </div>
                {!isEditing && (
                  <StudioDetailsPanel
                    studio={studio}
                    // CUSTOM: the rail stacks labels above values, so no label colons.
                    fullWidth={false}
                  />
                )}
                {isEditing ? (
                  <StudioEditPanel
                    studio={studio}
                    onSubmit={onSave}
                    onCancel={() => toggleEditing()}
                    onDelete={onDelete}
                    setImage={setImage}
                    setEncodingImage={setEncodingImage}
                  />
                ) : (
                  <DetailsEditNavbar
                    deletionGuard={{ entity: GQL.DeletionGuardEntity.Studio, id: studio.id }} // CUSTOM
                    objectName={
                      studio.name ?? intl.formatMessage({ id: "studio" })
                    }
                    isNew={false}
                    isEditing={isEditing}
                    onToggleEdit={() => toggleEditing()}
                    onSave={() => {}}
                    onImageChange={() => {}}
                    onClearImage={() => {}}
                    onAutoTag={onAutoTag}
                    autoTagDisabled={studio.ignore_auto_tag}
                    // CUSTOM: studio site sync
                    customButtons={
                      studio.site_sync ? (
                        <StudioSiteSyncButton
                          studioID={studio.id}
                          site={studio.site_sync}
                        />
                      ) : undefined
                    }
                    onDelete={onDelete}
                    overflowMenu // CUSTOM
                  />
                )}
              </div>
              {/* CUSTOM: begin - header activity/quality and rating averages */}
              {!isEditing && (
                <div className="studio-header-insights-col col">
                  <StudioHeaderInsights
                    studio={studio}
                    includeChildStudios={
                      !!showAllCounts && studio.child_studios.length > 0
                    }
                  />
                </div>
              )}
              {/* CUSTOM: end */}
            </div>
          </div>
        </div>

        {!isEditing && loadStickyHeader && (
          <CompressedStudioDetailsPanel studio={studio} />
        )}

        <div className="detail-body">
          <div className="studio-body">
            <div className="studio-tabs">
              {!isEditing && (
                <StudioTabs
                  studio={studio}
                  tabKey={tabKey}
                  abbreviateCounter={abbreviateCounter}
                  showAllCounts={showAllCounts}
                  statsMonth={statsMonth} // CUSTOM
                  statsYear={statsYear} // CUSTOM
                />
              )}
            </div>
          </div>
        </div>
        {renderDeleteAlert()}
      </div>
    );
  }
);

const StudioLoader: React.FC<RouteComponentProps<IStudioParams>> = ({
  location,
  match,
}) => {
  const { id, tab, year, month } = match.params; // CUSTOM
  const { data, loading, error } = useFindStudio(id);

  useScrollToTopOnMount();

  if (loading) return <LoadingIndicator />;
  if (error) return <ErrorMessage error={error.message} />;
  if (!data?.findStudio)
    return <ErrorMessage error={`No studio found with id ${id}.`} />;

  if (tab && !isTabKey(tab)) {
    return (
      <Redirect
        to={{
          ...location,
          pathname: `/studios/${id}`,
        }}
      />
    );
  }

  // CUSTOM: begin
  return (
    <StudioPage
      statsMonth={month}
      statsYear={year}
      studio={data.findStudio}
      tabKey={tab as TabKey | undefined}
    />
  );
  // CUSTOM: end
};

export default StudioLoader;
