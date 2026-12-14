import { setAppLocaleCustom } from "src/utils/appLocale_custom"; // CUSTOM
import React, { Suspense, useEffect, useState } from "react";
import RemoteO from "./components/RemoteO/RemoteO"; // CUSTOM
import {
  Route,
  Switch,
  useHistory,
  useLocation,
  useRouteMatch,
} from "react-router-dom";
import { IntlProvider, CustomFormats, FormattedMessage } from "react-intl";
import { Helmet } from "react-helmet";
import cloneDeep from "lodash-es/cloneDeep";
import mergeWith from "lodash-es/mergeWith";
import { ToastProvider } from "src/hooks/Toast";
import { LightboxProvider } from "src/hooks/Lightbox/context";
import { MarkerQueueProvider } from "src/hooks/MarkerQueue"; // CUSTOM
import { ImageQueueProvider } from "src/hooks/ImageQueue"; // CUSTOM
import { SceneViewerQueueProvider } from "src/hooks/SceneViewerQueue"; // CUSTOM
import { initPolyfills } from "src/polyfills";

import locales, { NestedMessage, registerCountry } from "src/locales";
import {
  useConfiguration,
  useConfigureUI,
  useSystemStatus,
} from "src/core/StashService";
import flattenMessages from "./utils/flattenMessages";
import * as yup from "yup";
import Mousetrap from "mousetrap";
import MousetrapPause from "mousetrap-pause";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { MainNavbar } from "./components/MainNavbar";
import { PageNotFound } from "./components/PageNotFound";
import * as GQL from "./core/generated-graphql";
import { makeTitleProps } from "./hooks/title";
import { LoadingIndicator } from "./components/Shared/LoadingIndicator";

import {
  ConfigurationProvider,
  useConfigurationContextOptional,
} from "./hooks/Config";
import { ManualProvider } from "./components/Help/context";
import { InteractiveProvider } from "./hooks/Interactive/context";
import { ReleaseNotesDialog } from "./components/Dialogs/ReleaseNotesDialog";
import { releaseNotes } from "./docs/en/ReleaseNotes";
import { getPlatformURL } from "./core/createClient";
import { lazyComponent } from "./utils/lazyComponent";
import { isPlatformUniquelyRenderedByApple } from "./utils/apple";
import Event from "./hooks/event";

import { PluginRoutes, PluginsLoader } from "./plugins";

// import plugin_api to run code
import "./pluginApi";
import { ConnectionMonitor } from "./ConnectionMonitor";
import { TroubleshootingModeOverlay } from "./components/TroubleshootingMode/TroubleshootingModeOverlay";
import { PatchFunction } from "./patch";

import moment from "moment/min/moment-with-locales";
import { ErrorMessage } from "./components/Shared/ErrorMessage";
import cx from "classnames";
import Welcome from "./components/Setup/Welcome";
import { ApplicationThemeCustom } from "./components/ApplicationTheme_custom"; // CUSTOM
import { TaskProgressAchievementMonitor } from "./components/TaskProgress/TaskProgressAchievementMonitor"; // CUSTOM
import { PlannerReminderMonitor } from "./components/Planner/PlannerReminderMonitor"; // CUSTOM

const Performers = lazyComponent(
  () => import("./components/Performers/Performers")
);
const FrontPage = lazyComponent(
  () => import("./components/FrontPage/FrontPage")
);
const Scenes = lazyComponent(() => import("./components/Scenes/Scenes"));
const Settings = lazyComponent(() => import("./components/Settings/Settings"));
const Stats = lazyComponent(() => import("./components/Stats"));
// CUSTOM: begin - Scene rating Playground.
const Playground = lazyComponent(
  () => import("./components/Playground/Playground")
);
const YearInReview = lazyComponent(
  () => import("./components/YearInReview/YearInReview")
);
// CUSTOM: end
const OStats = lazyComponent(() => import("./components/OStats/OStats")); // CUSTOM
const SceneStats = lazyComponent(
  () => import("./components/SceneStats/SceneStats")
); // CUSTOM
const VatoStats = lazyComponent(
  () => import("./components/VatoStats/VatoStats")
); // CUSTOM
// CUSTOM: begin - Nut Stats and Facial Stats share one chunk.
const NutStats = lazyComponent<object>(() =>
  import("./components/MarkerEventStats/MarkerEventStats").then((module) => ({
    default: module.NutStats,
  }))
);
const FacialStats = lazyComponent<object>(() =>
  import("./components/MarkerEventStats/MarkerEventStats").then((module) => ({
    default: module.FacialStats,
  }))
);
// CUSTOM: end
const GEVILatest = lazyComponent(
  () => import("./components/GEVILatest/GEVILatest_custom")
); // CUSTOM
const TaskProgress = lazyComponent(() => import("./components/TaskProgress")); // CUSTOM
const Planner = lazyComponent(
  () => import("./components/Planner/Planner_custom")
); // CUSTOM
const StashDBMatchesReport = lazyComponent(
  () => import("./components/StashDBMatches/StashDBMatchesReport")
); // CUSTOM
const StashDBChangesReport = lazyComponent(
  () => import("./components/StashDBChanges/StashDBChangesReport")
); // CUSTOM
const Studios = lazyComponent(() => import("./components/Studios/Studios"));
const Galleries = lazyComponent(
  () => import("./components/Galleries/Galleries")
);

const Groups = lazyComponent(() => import("./components/Groups/Groups"));
const Tags = lazyComponent(() => import("./components/Tags/Tags"));
const Images = lazyComponent(() => import("./components/Images/Images"));
const UnifiedViewer = lazyComponent(
  () => import("./components/Viewers/UnifiedViewer")
); // CUSTOM
const Setup = lazyComponent(() => import("./components/Setup/Setup"));
const Migrate = lazyComponent(() => import("./components/Setup/Migrate"));

const SceneFilenameParser = lazyComponent(
  () => import("./components/SceneFilenameParser/SceneFilenameParser")
);
const SceneDuplicateChecker = lazyComponent(
  () => import("./components/SceneDuplicateChecker/SceneDuplicateChecker")
);

const appleRendering = isPlatformUniquelyRenderedByApple();

initPolyfills();

MousetrapPause(Mousetrap);

const intlFormats: CustomFormats = {
  date: {
    long: { year: "numeric", month: "long", day: "numeric" },
  },
};

const defaultLocale = "en-GB";

function languageMessageString(language: string) {
  return language.replace(/-/, "");
}

const AppContainer: React.FC<React.PropsWithChildren<unknown>> = PatchFunction(
  "App",
  (props: React.PropsWithChildren<unknown>) => {
    return <>{props.children}</>;
  }
) as React.FC;

const MainContainer: React.FC<React.PropsWithChildren<unknown>> = ({
  children,
}) => {
  // use optional here because the configuration may have be loading or errored
  const { configuration } = useConfigurationContextOptional() || {};
  const { sfwContentMode } = configuration?.interface || {};

  return (
    <div
      className={cx("main container-fluid", {
        apple: appleRendering,
        "sfw-content-mode": sfwContentMode,
      })}
    >
      {children}
    </div>
  );
};

function translateLanguageLocale(l: string) {
  // intl doesn't support all locales, so we need to map some to supported ones
  switch (l) {
    case "nn-NO":
      // use other Norwegian locale for intl
      return "nb-NO";
    default:
      return l;
  }
}

export const App: React.FC = () => {
  const config = useConfiguration();
  const [saveUI] = useConfigureUI();

  const { data: systemStatusData } = useSystemStatus();

  const language =
    config.data?.configuration?.interface?.language ?? defaultLocale;
  const intlLanguage = translateLanguageLocale(language);

  // use en-GB as default messages if any messages aren't found in the chosen language
  const [messages, setMessages] = useState<Record<string, string>>();
  const [customMessages, setCustomMessages] = useState<NestedMessage>();

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(getPlatformURL("customlocales"));
        if (res.ok) {
          setCustomMessages(await res.json());
        }
      } catch (err) {
        console.log(err);
      }
    })();
  }, []);

  useEffect(() => {
    const setLocale = async () => {
      const defaultMessageLanguage = languageMessageString(defaultLocale);
      const messageLanguage = languageMessageString(language);

      // register countries for the chosen language
      await registerCountry(language);

      const defaultMessages = (await locales[defaultMessageLanguage]()).default;
      const mergedMessages = cloneDeep(Object.assign({}, defaultMessages));
      const chosenMessages = (await locales[messageLanguage]()).default;

      mergeWith(
        mergedMessages,
        chosenMessages,
        customMessages,
        (objVal, srcVal) => {
          if (srcVal === "") {
            return objVal;
          }
        }
      );

      const newMessages = flattenMessages(mergedMessages);

      yup.setLocale({
        mixed: {
          required: newMessages["validation.required"],
        },
      });

      setAppLocaleCustom(intlLanguage); // CUSTOM
      setMessages(newMessages);
      moment.locale([language, defaultLocale]);
    };

    setLocale();
  }, [customMessages, language, intlLanguage]); // CUSTOM

  const location = useLocation();
  const history = useHistory();
  const setupMatch = useRouteMatch(["/setup", "/migrate", "/welcome"]);

  // dispatch event when location changes
  useEffect(() => {
    Event.dispatch("location", "", { location });
  }, [location]);

  // redirect to setup or migrate as needed
  useEffect(() => {
    if (!systemStatusData) {
      return;
    }

    const { status } = systemStatusData.systemStatus;

    if (
      location.pathname !== "/setup" &&
      status === GQL.SystemStatusEnum.Setup
    ) {
      // redirect to setup page
      history.push("/setup");
    }

    if (
      location.pathname !== "/migrate" &&
      status === GQL.SystemStatusEnum.NeedsMigration
    ) {
      // redirect to migrate page
      history.replace("/migrate");
    }
  }, [systemStatusData, history, location.pathname]);

  function maybeRenderNavbar() {
    // don't render navbar for setup views
    if (!setupMatch) {
      return <MainNavbar />;
    }
  }

  function renderContent() {
    if (!systemStatusData) {
      return <LoadingIndicator />;
    }

    return (
      <ErrorBoundary>
        {/* CUSTOM: opening a section loads its code quietly; the page then
            shows its own placeholders instead of the full-page overlay. */}
        <Suspense fallback={<LoadingIndicator inline message="" />}>
          <Switch>
            <Route exact path="/" component={FrontPage} />
            {/* CUSTOM: persistent paired mobile O remote */}
            <Route exact path="/remote/o" component={RemoteO} />
            <Route exact path="/viewer" component={UnifiedViewer} />
            <Route path="/scenes" component={Scenes} />
            <Route path="/images" component={Images} />
            <Route path="/galleries" component={Galleries} />
            <Route path="/performers" component={Performers} />
            <Route path="/tags" component={Tags} />
            <Route path="/studios" component={Studios} />
            <Route path="/groups" component={Groups} />
            {/* CUSTOM */}
            <Route path="/stats/playground" component={Playground} />
            <Route path="/stats/year/:year?" component={YearInReview} />
            <Route path="/stats" component={Stats} />
            <Route path="/scenestats/:year?/:month?" component={SceneStats} />{" "}
            {/* CUSTOM */}
            <Route path="/vatostats" component={VatoStats} /> {/* CUSTOM */}
            <Route path="/nutstats" component={NutStats} /> {/* CUSTOM */}
            <Route path="/facialstats" component={FacialStats} /> {/* CUSTOM */}
            <Route path="/gevi-latest" component={GEVILatest} /> {/* CUSTOM */}
            {/* CUSTOM */}
            <Route
              path="/stashdb-matches/report"
              component={StashDBMatchesReport}
            />
            {/* CUSTOM */}
            <Route path="/stashdb-changes" component={StashDBChangesReport} />
            <Route exact path="/ostats/timeline" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/vato/:performerId" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/scene/:sceneId" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/tag/:tagId" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/ethnicity/:ethnicity" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/country/:country" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/studio/:studioId" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/age/:performerAge" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route
              path="/ostats/release-year/:releaseYear"
              component={OStats}
            />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/rating/:ratingBucket" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/tier/:tier" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/unknown/:unknownCategory" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/ostats/:year?/:month?/:day?" component={OStats} />{" "}
            {/* CUSTOM */}
            <Route path="/task-progress" component={TaskProgress} />{" "}
            {/* CUSTOM */}
            <Route path="/planner" component={Planner} /> {/* CUSTOM */}
            <Route path="/settings" component={Settings} />
            <Route
              path="/sceneFilenameParser"
              component={SceneFilenameParser}
            />
            <Route
              path="/sceneDuplicateChecker"
              component={SceneDuplicateChecker}
            />
            <Route path="/setup" component={Setup} />
            <Route path="/welcome" component={Welcome} />
            <Route path="/migrate" component={Migrate} />
            <PluginRoutes />
            <Route component={PageNotFound} />
          </Switch>
        </Suspense>
      </ErrorBoundary>
    );
  }

  function maybeRenderReleaseNotes() {
    if (setupMatch || !systemStatusData || config.loading || config.error) {
      return;
    }

    const lastNoteSeen = config.data?.configuration.ui.lastNoteSeen;
    const notes = releaseNotes.filter((n) => {
      return !lastNoteSeen || n.date > lastNoteSeen;
    });

    if (notes.length === 0) return;

    return (
      <ReleaseNotesDialog
        notes={notes}
        onClose={() => {
          saveUI({
            variables: {
              input: {
                ...config.data?.configuration.ui,
                lastNoteSeen: notes[0].date,
              },
            },
          });
        }}
      />
    );
  }

  const title = config.data?.configuration.ui.title || "Stash";
  const titleProps = makeTitleProps(title);
  const htmlAttributes = { lang: language };

  if (!messages) {
    return null;
  }

  function renderSimple(content: React.ReactNode) {
    return (
      <IntlProvider
        locale={intlLanguage}
        messages={messages}
        formats={intlFormats}
      >
        <Helmet htmlAttributes={htmlAttributes} />
        <MainContainer>{content}</MainContainer>
      </IntlProvider>
    );
  }

  if (config.loading) {
    return renderSimple(<LoadingIndicator />);
  }

  if (config.error) {
    return renderSimple(
      <ErrorMessage
        message={
          <FormattedMessage
            id="errors.loading_type"
            values={{ type: "configuration" }}
          />
        }
        error={config.error.message}
      />
    );
  }

  return (
    <ErrorBoundary>
      <IntlProvider
        locale={intlLanguage}
        messages={messages}
        formats={intlFormats}
      >
        <ToastProvider>
          <MarkerQueueProvider>
            {/* CUSTOM: begin */}
            <SceneViewerQueueProvider>
              <ImageQueueProvider>
                <PluginsLoader
                  disableCustomizations={
                    config.data?.configuration?.interface
                      ?.disableCustomizations ?? false
                  }
                >
                  <AppContainer>
                    <ConfigurationProvider
                      configuration={config.data!.configuration}
                    >
                      {/* CUSTOM */}
                      <ApplicationThemeCustom />
                      {/* CUSTOM: Announce progress checkpoints from every app section. */}
                      {!setupMatch &&
                        systemStatusData?.systemStatus.status ===
                          GQL.SystemStatusEnum.Ok && (
                          <TaskProgressAchievementMonitor />
                        )}
                      {/* CUSTOM: Planner reminders toast from every app section. */}
                      {!setupMatch &&
                        systemStatusData?.systemStatus.status ===
                          GQL.SystemStatusEnum.Ok && <PlannerReminderMonitor />}
                      {maybeRenderReleaseNotes()}
                      <ConnectionMonitor />
                      <TroubleshootingModeOverlay />
                      <Suspense fallback={<LoadingIndicator />}>
                        <LightboxProvider>
                          <ManualProvider>
                            <InteractiveProvider>
                              <Helmet
                                {...titleProps}
                                htmlAttributes={htmlAttributes}
                              />
                              {maybeRenderNavbar()}
                              <MainContainer>{renderContent()}</MainContainer>
                            </InteractiveProvider>
                          </ManualProvider>
                        </LightboxProvider>
                      </Suspense>
                    </ConfigurationProvider>
                  </AppContainer>
                </PluginsLoader>
              </ImageQueueProvider>
            </SceneViewerQueueProvider>
          </MarkerQueueProvider>
          {/* CUSTOM: end */}
        </ToastProvider>
      </IntlProvider>
    </ErrorBoundary>
  );
};
