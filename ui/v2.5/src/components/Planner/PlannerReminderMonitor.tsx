import React, { useEffect } from "react";
import { useApolloClient } from "@apollo/client";
import { useHistory } from "react-router-dom";
import * as GQL from "src/core/generated-graphql";
import { useToast } from "src/hooks/Toast";
import {
  IPlannerReminder,
  PlannerReminderLevel,
  plannerReminders,
} from "./plannerReminders_custom";
import "./plannerToast_custom.scss";

const toastStyle: Record<
  PlannerReminderLevel,
  { priority: number; delay: number }
> = {
  yellow: { priority: 55, delay: 8000 },
  orange: { priority: 60, delay: 10000 },
  red: { priority: 65, delay: 12000 },
};

const ReminderContent: React.FC<{ reminder: IPlannerReminder }> = ({
  reminder,
}) => {
  const history = useHistory();
  return (
    <span
      className="planner-toast-content"
      role="link"
      title="Open Planner"
      onClick={(e) => {
        // The toast would otherwise open its error details dialog.
        e.stopPropagation();
        history.push("/planner?tab=reminders");
      }}
    >
      <strong>{reminder.title}</strong>
      <span>{reminder.detail}</span>
    </span>
  );
};

/**
 * Mounted app-wide. Each reminder slot toasts once across tabs and devices;
 * hidden tabs wait until they are seen.
 */
export const PlannerReminderMonitor: React.FC = () => {
  const client = useApolloClient();
  const { toast } = useToast();
  const subscriptions = GQL.usePlannerSubscriptionsQuery({
    pollInterval: 15 * 60000,
  });
  const settings = GQL.usePlannerSettingsQuery({ pollInterval: 15 * 60000 });
  const subscriptionData = subscriptions.data?.plannerSubscriptions;
  const lastBackup = settings.data?.plannerSettings.last_physical_backup;
  const loaded = !!settings.data;

  useEffect(() => {
    if (!subscriptionData || !loaded) return;
    const subscriptionList = subscriptionData;
    let claiming = false;
    async function check() {
      if (claiming || document.hidden) return;
      const due = plannerReminders(subscriptionList, lastBackup, new Date());
      if (!due.length) return;
      claiming = true;
      try {
        const result = await client.mutate<
          GQL.PlannerRemindersClaimMutation,
          GQL.PlannerRemindersClaimMutationVariables
        >({
          mutation: GQL.PlannerRemindersClaimDocument,
          variables: { claims: due.map(({ key, slot }) => ({ key, slot })) },
        });
        const claimed = new Set(result.data?.plannerRemindersClaim ?? []);
        for (const reminder of due.filter((r) => claimed.has(r.key))) {
          toast({
            content: <ReminderContent reminder={reminder} />,
            variant: "warning",
            className: `planner-toast-${reminder.level}`,
            enqueue: true,
            ...toastStyle[reminder.level],
          });
        }
      } catch {
        // Try again on the next check.
      } finally {
        claiming = false;
      }
    }
    const run = () => void check();
    run();
    const timer = setInterval(run, 60000);
    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
    };
  }, [client, toast, loaded, subscriptionData, lastBackup]);

  return null;
};
