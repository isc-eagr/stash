import React from "react";
import { Nav } from "react-bootstrap";
import { Helmet } from "react-helmet";
import { useHistory, useLocation } from "react-router-dom";
import * as GQL from "src/core/generated-graphql";
import { useTitleProps } from "src/hooks/title";
import { PlannerBackup } from "./PlannerBackup";
import { PlannerList } from "./PlannerList";
import { PlannerStudios } from "./PlannerStudios";
import { PlannerSubscriptions } from "./PlannerSubscriptions";
import {
  PlannerReminderLevel,
  plannerReminders,
} from "./plannerReminders_custom";
import "./planner_custom.scss";

const tabs = ["reminders", "lists", "studios"] as const;
type Tab = (typeof tabs)[number];

const levelRank: PlannerReminderLevel[] = ["yellow", "orange", "red"];

const TabCount: React.FC<{ count: number; level?: PlannerReminderLevel }> = ({
  count,
  level,
}) =>
  count > 0 ? (
    <span className={`planner-count${level ? ` planner-count-${level}` : ""}`}>
      {count}
    </span>
  ) : null;

const Planner: React.FC = () => {
  const titleProps = useTitleProps("Planner");
  const history = useHistory();
  const location = useLocation();
  const requested = new URLSearchParams(location.search).get("tab");
  const tab: Tab = tabs.includes(requested as Tab)
    ? (requested as Tab)
    : "reminders";

  // Tab badges share the sections' cached queries.
  const subscriptions = GQL.usePlannerSubscriptionsQuery();
  const settings = GQL.usePlannerSettingsQuery();
  const checklist = GQL.usePlannerListItemsQuery({
    variables: { list: GQL.PlannerListKind.Checklist },
  });
  const studios = GQL.usePlannerStudiosQuery();
  const due = plannerReminders(
    subscriptions.data?.plannerSubscriptions ?? [],
    settings.data?.plannerSettings.last_physical_backup,
    new Date()
  );
  const dueLevel = due.reduce<PlannerReminderLevel | undefined>(
    (worst, r) =>
      !worst || levelRank.indexOf(r.level) > levelRank.indexOf(worst)
        ? r.level
        : worst,
    undefined
  );
  const openChecklist =
    checklist.data?.plannerListItems.filter((i) => !i.checked).length ?? 0;
  const resubscribe =
    studios.data?.plannerStudios.filter((s) => s.resubscribe).length ?? 0;

  return (
    <main className="planner-page">
      <Helmet {...titleProps} />
      <div className="planner-heading">
        <h2>Planner</h2>
      </div>
      <Nav
        variant="tabs"
        activeKey={tab}
        className="planner-tabs"
        onSelect={(key) =>
          history.replace({ ...location, search: `?tab=${key ?? "reminders"}` })
        }
      >
        <Nav.Item>
          <Nav.Link eventKey="reminders">
            Reminders <TabCount count={due.length} level={dueLevel} />
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey="lists">
            Lists <TabCount count={openChecklist} />
          </Nav.Link>
        </Nav.Item>
        <Nav.Item>
          <Nav.Link eventKey="studios">
            Studios <TabCount count={resubscribe} />
          </Nav.Link>
        </Nav.Item>
      </Nav>
      {tab === "reminders" && (
        <div className="planner-grid planner-grid-reminders">
          <PlannerSubscriptions />
          <PlannerBackup />
        </div>
      )}
      {tab === "lists" && (
        <div className="planner-grid">
          <PlannerList
            list={GQL.PlannerListKind.Checklist}
            title="Checklist"
            placeholder="Add a task"
            empty="Nothing needs attention."
          />
          <PlannerList
            list={GQL.PlannerListKind.Wishlist}
            title="Wishlist"
            placeholder="Add something you want"
            empty="Your wishlist is empty."
            withUrl
          />
        </div>
      )}
      {tab === "studios" && <PlannerStudios />}
    </main>
  );
};

export default Planner;
