import React from "react";
import { Button } from "react-bootstrap";
import * as GQL from "src/core/generated-graphql";
import { DateInput } from "src/components/Shared/DateInput";
import { useToast } from "src/hooks/Toast";
import { formatAppDateCustom } from "src/utils/appLocale_custom";
import {
  parsePlannerDay,
  plannerAddMonths,
  plannerAgeText,
  plannerBackupLevel,
  plannerDayString,
} from "./plannerReminders_custom";
import { PlannerStatus } from "./PlannerStatus";

export const PlannerBackup: React.FC = () => {
  const toast = useToast();
  const { data, loading } = GQL.usePlannerSettingsQuery();
  const [update, { loading: saving }] = GQL.usePlannerSettingsUpdateMutation({
    refetchQueries: [{ query: GQL.PlannerSettingsDocument }],
  });
  const lastBackup = data?.plannerSettings.last_physical_backup ?? "";
  const day = parsePlannerDay(lastBackup);
  const now = new Date();
  const level = plannerBackupLevel(lastBackup, now);

  async function setDate(value: string) {
    if (value && !parsePlannerDay(value)) return;
    try {
      await update({
        variables: { input: { last_physical_backup: value || null } },
      });
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <section className="planner-panel planner-backup">
      <header className="planner-panel-header">
        <h3>Physical backup</h3>
        <Button
          size="sm"
          disabled={saving || lastBackup === plannerDayString(now)}
          onClick={() => void setDate(plannerDayString(now))}
        >
          Backed up today
        </Button>
      </header>
      <div className="planner-backup-body">
        <DateInput
          groupClassName="planner-backup-date"
          disabled={loading || saving}
          value={lastBackup}
          onValueChange={(value) => void setDate(value)}
          placeholder="Last backup"
        />
        {day ? (
          <PlannerStatus level={level} ok>
            {`${plannerAgeText(lastBackup, now)} ago`}
          </PlannerStatus>
        ) : (
          !loading && <PlannerStatus>Not set</PlannerStatus>
        )}
      </div>
      <small className="planner-hint">
        {day && !level
          ? `Reminders start ${formatAppDateCustom(plannerDayString(plannerAddMonths(day, 6)))}.`
          : day
            ? "Weekly after 6 months, 3 times a week after 9, daily after 12."
            : "Set the date of your last physical backup to get reminders."}
      </small>
    </section>
  );
};
