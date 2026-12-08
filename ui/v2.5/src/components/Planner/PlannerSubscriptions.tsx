import React, { useState } from "react";
import { Button, Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  faBellSlash,
  faPen,
  faPlus,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import * as GQL from "src/core/generated-graphql";
import { DateInput } from "src/components/Shared/DateInput";
import { Icon } from "src/components/Shared/Icon";
import { ModalComponent } from "src/components/Shared/Modal";
import { Studio, StudioSelect } from "src/components/Studios/StudioSelect";
import { useToast } from "src/hooks/Toast";
import { formatAppDateCustom } from "src/utils/appLocale_custom";
import {
  parsePlannerDay,
  plannerAddMonths,
  plannerDayString,
  plannerDaysLeft,
  plannerSubscriptionDueText,
  plannerSubscriptionLevel,
} from "./plannerReminders_custom";
import { PlannerStatus } from "./PlannerStatus";

type Subscription = GQL.PlannerSubscriptionDataFragment;

const refetchQueries = [{ query: GQL.PlannerSubscriptionsDocument }];

// Cancel-by presets end the day before the term renews.
const termPresets: [string, number][] = [
  ["1 month", 1],
  ["3 months", 3],
  ["1 year", 12],
];

const SubscriptionForm: React.FC<{
  subscription?: Subscription;
  onClose: () => void;
}> = ({ subscription, onClose }) => {
  const toast = useToast();
  const [studio, setStudio] = useState<Studio | null>(
    subscription?.studio ?? null
  );
  const [name, setName] = useState(subscription?.name ?? "");
  const [subscribedOn, setSubscribedOn] = useState(
    subscription?.subscribed_on ?? plannerDayString(new Date())
  );
  const [cancelBy, setCancelBy] = useState(subscription?.cancel_by ?? "");
  const [save, { loading }] = GQL.usePlannerSubscriptionSaveMutation({
    refetchQueries,
    awaitRefetchQueries: true,
  });
  const start = parsePlannerDay(subscribedOn);
  const valid =
    !!name.trim() && !!start && (!cancelBy || !!parsePlannerDay(cancelBy));

  async function onSave() {
    try {
      await save({
        variables: {
          input: {
            id: subscription?.id,
            name,
            studio_id: studio?.id ?? null,
            subscribed_on: subscribedOn,
            cancel_by: cancelBy || null,
          },
        },
      });
      onClose();
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <ModalComponent
      show
      header={subscription ? "Edit subscription" : "Add subscription"}
      icon={subscription ? faPen : faPlus}
      onHide={onClose}
      cancel={{ onClick: onClose }}
      accept={{ text: "Save", onClick: () => void onSave() }}
      disabled={!valid}
      isRunning={loading}
      dialogClassName="planner-dialog"
    >
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) void onSave();
        }}
      >
        <Form.Group>
          <Form.Label>Studio</Form.Label>
          <StudioSelect
            values={studio ? [studio] : []}
            onSelect={(items) => {
              const next = items[0] ?? null;
              if (next && (!name.trim() || name === studio?.name)) {
                setName(next.name);
              }
              setStudio(next);
            }}
            isClearable
            noSelectionString="Optional"
          />
        </Form.Group>
        <Form.Group>
          <Form.Label>Name</Form.Label>
          <Form.Control
            className="text-input"
            value={name}
            autoFocus={!subscription}
            onChange={(e) => setName(e.currentTarget.value)}
          />
        </Form.Group>
        <Form.Group>
          <Form.Label>Subscribed on</Form.Label>
          <DateInput value={subscribedOn} onValueChange={setSubscribedOn} />
        </Form.Group>
        <Form.Group>
          <Form.Label>Cancel by</Form.Label>
          <DateInput value={cancelBy} onValueChange={setCancelBy} />
          <div className="planner-presets">
            {termPresets.map(([label, months]) => (
              <Button
                key={label}
                size="sm"
                variant="secondary"
                disabled={!start}
                onClick={() => {
                  const end = plannerAddMonths(start!, months);
                  end.setDate(end.getDate() - 1);
                  setCancelBy(plannerDayString(end));
                }}
              >
                {label}
              </Button>
            ))}
            {cancelBy && (
              <Button size="sm" variant="link" onClick={() => setCancelBy("")}>
                Clear
              </Button>
            )}
          </div>
          <Form.Text muted>
            Reminders start 5 days before and stop when this is cleared.
          </Form.Text>
        </Form.Group>
      </Form>
    </ModalComponent>
  );
};

const RemoveDialog: React.FC<{
  subscription: Subscription;
  onClose: () => void;
}> = ({ subscription, onClose }) => {
  const toast = useToast();
  const [record, setRecord] = useState(!!subscription.studio);
  // The subscription ends on its cancel-by date, or today when it has none.
  const [date, setDate] = useState(
    subscription.cancel_by ?? plannerDayString(new Date())
  );
  const [destroy, { loading }] = GQL.usePlannerSubscriptionDestroyMutation({
    refetchQueries: [
      ...refetchQueries,
      ...(record ? [{ query: GQL.PlannerStudiosDocument }] : []),
    ],
    awaitRefetchQueries: true,
  });

  async function onRemove() {
    try {
      await destroy({
        variables: {
          id: subscription.id,
          studio_last_subscribed_on: record && date ? date : null,
        },
      });
      onClose();
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <ModalComponent
      show
      header={`Remove ${subscription.name}?`}
      icon={faTrash}
      onHide={onClose}
      cancel={{ onClick: onClose }}
      accept={{
        text: "Remove",
        variant: "danger",
        onClick: () => void onRemove(),
      }}
      isRunning={loading}
      dialogClassName="planner-dialog"
    >
      {subscription.studio ? (
        <>
          <Form.Check
            id="planner-record-studio"
            checked={record}
            onChange={() => setRecord(!record)}
            label={`Save to Studios as ${subscription.studio.name}'s last subscription`}
          />
          {record && (
            <DateInput
              groupClassName="planner-record-date"
              value={date}
              onValueChange={setDate}
            />
          )}
        </>
      ) : (
        <p className="mb-0">It stops all reminders for this subscription.</p>
      )}
    </ModalComponent>
  );
};

export const PlannerSubscriptions: React.FC = () => {
  const toast = useToast();
  const { data, loading } = GQL.usePlannerSubscriptionsQuery();
  const [save] = GQL.usePlannerSubscriptionSaveMutation({ refetchQueries });
  const [editing, setEditing] = useState<Subscription | "new">();
  const [removing, setRemoving] = useState<Subscription>();
  const subscriptions = data?.plannerSubscriptions ?? [];
  const now = new Date();

  async function stopReminders(s: Subscription) {
    try {
      await save({
        variables: {
          input: {
            id: s.id,
            name: s.name,
            studio_id: s.studio?.id ?? null,
            subscribed_on: s.subscribed_on,
            cancel_by: null,
          },
        },
      });
      toast.success(`Reminders stopped for ${s.name}`);
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <section className="planner-panel">
      <header className="planner-panel-header">
        <h3>Active subscriptions</h3>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Icon icon={faPlus} /> Add
        </Button>
      </header>
      {!loading && subscriptions.length === 0 && (
        <p className="planner-empty">No active subscriptions.</p>
      )}
      <ul className="planner-rows">
        {subscriptions.map((s) => {
          const daysLeft = plannerDaysLeft(s.cancel_by, now);
          const level = plannerSubscriptionLevel(daysLeft);
          return (
            <li key={s.id} className={level ? `planner-row-${level}` : ""}>
              <div className="planner-row-main">
                <strong>
                  {s.studio ? (
                    <Link to={`/studios/${s.studio.id}`}>{s.name}</Link>
                  ) : (
                    s.name
                  )}
                </strong>
                <small>
                  Subscribed {formatAppDateCustom(s.subscribed_on)}
                  {s.cancel_by &&
                    ` · Cancel by ${formatAppDateCustom(s.cancel_by)}`}
                </small>
              </div>
              {daysLeft !== undefined ? (
                <PlannerStatus level={level}>
                  {plannerSubscriptionDueText(daysLeft)}
                </PlannerStatus>
              ) : (
                <PlannerStatus>No reminder</PlannerStatus>
              )}
              <div className="planner-row-actions">
                {s.cancel_by && (
                  <Button
                    variant="minimal"
                    title="Stop reminders (clears Cancel by)"
                    onClick={() => void stopReminders(s)}
                  >
                    <Icon icon={faBellSlash} />
                  </Button>
                )}
                <Button
                  variant="minimal"
                  title="Edit"
                  onClick={() => setEditing(s)}
                >
                  <Icon icon={faPen} />
                </Button>
                <Button
                  variant="minimal"
                  className="planner-delete"
                  title="Remove"
                  onClick={() => setRemoving(s)}
                >
                  <Icon icon={faTrash} />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && (
        <SubscriptionForm
          subscription={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {removing && (
        <RemoveDialog
          subscription={removing}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </section>
  );
};
