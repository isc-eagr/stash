import React, { useState } from "react";
import { Button, ButtonGroup, Form } from "react-bootstrap";
import { Link } from "react-router-dom";
import { faPen, faPlus, faTrash } from "@fortawesome/free-solid-svg-icons";
import { objectTitle } from "src/core/files";
import * as GQL from "src/core/generated-graphql";
import { DateInput } from "src/components/Shared/DateInput";
import { Icon } from "src/components/Shared/Icon";
import { ModalComponent } from "src/components/Shared/Modal";
import { Scene, SceneSelect } from "src/components/Scenes/SceneSelect";
import { Studio, StudioSelect } from "src/components/Studios/StudioSelect";
import { useToast } from "src/hooks/Toast";
import { formatAppDateCustom } from "src/utils/appLocale_custom";
import {
  parsePlannerDay,
  plannerAgeText,
  plannerStudioAgeLevel,
} from "./plannerReminders_custom";

type StudioRecord = GQL.PlannerStudioDataFragment;

const refetchQueries = [{ query: GQL.PlannerStudiosDocument }];

function recordInput(
  record: StudioRecord,
  changes: Partial<GQL.PlannerStudioInput> = {}
): GQL.PlannerStudioInput {
  return {
    id: record.id,
    studio_id: record.studio.id,
    last_subscribed_on: record.last_subscribed_on,
    resubscribe: record.resubscribe,
    last_scene_id: record.last_scene?.id ?? null,
    last_scene_title: record.last_scene_title,
    notes: record.notes,
    ...changes,
  };
}

const StudioForm: React.FC<{
  record?: StudioRecord;
  records: readonly StudioRecord[];
  onClose: () => void;
}> = ({ record: initial, records, onClose }) => {
  const toast = useToast();
  const [record, setRecord] = useState(initial);
  const [studio, setStudio] = useState<Studio | null>(initial?.studio ?? null);
  const [lastSubscribedOn, setLastSubscribedOn] = useState(
    initial?.last_subscribed_on ?? ""
  );
  const [resubscribe, setResubscribe] = useState(initial?.resubscribe ?? false);
  const [scene, setScene] = useState<Scene | null>(initial?.last_scene ?? null);
  const [sceneTitle, setSceneTitle] = useState(initial?.last_scene_title ?? "");
  const [typed, setTyped] = useState(
    !!initial?.last_scene_title && !initial.last_scene
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [save, { loading }] = GQL.usePlannerStudioSaveMutation({
    refetchQueries,
    awaitRefetchQueries: true,
  });
  const valid =
    !!studio && (!lastSubscribedOn || !!parsePlannerDay(lastSubscribedOn));

  // Picking a studio that is already listed edits its record.
  function selectStudio(next: Studio | null) {
    setStudio(next);
    const existing = records.find((r) => r.studio.id === next?.id);
    if (!existing || existing.id === record?.id) return;
    setRecord(existing);
    setLastSubscribedOn(existing.last_subscribed_on ?? "");
    setResubscribe(existing.resubscribe);
    setScene(existing.last_scene ?? null);
    setSceneTitle(existing.last_scene_title ?? "");
    setTyped(!!existing.last_scene_title && !existing.last_scene);
    setNotes(existing.notes ?? "");
  }

  async function onSave() {
    if (!studio) return;
    try {
      await save({
        variables: {
          input: {
            id: record?.id,
            studio_id: studio.id,
            last_subscribed_on: lastSubscribedOn || null,
            resubscribe,
            last_scene_id: typed ? null : (scene?.id ?? null),
            last_scene_title: typed ? sceneTitle : null,
            notes,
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
      header={record ? "Edit studio" : "Add studio"}
      icon={record ? faPen : faPlus}
      onHide={onClose}
      cancel={{ onClick: onClose }}
      accept={{ text: "Save", onClick: () => void onSave() }}
      disabled={!valid}
      isRunning={loading}
      dialogClassName="planner-dialog"
    >
      <Form.Group>
        <Form.Label>Studio</Form.Label>
        <StudioSelect
          values={studio ? [studio] : []}
          onSelect={(items) => selectStudio(items[0] ?? null)}
        />
        {record && record.id !== initial?.id && (
          <Form.Text muted>Already listed: editing its record.</Form.Text>
        )}
      </Form.Group>
      <Form.Group>
        <Form.Label>Last subscription</Form.Label>
        <DateInput
          value={lastSubscribedOn}
          onValueChange={setLastSubscribedOn}
        />
      </Form.Group>
      <Form.Group>
        <Form.Check
          id="planner-resubscribe"
          checked={resubscribe}
          onChange={() => setResubscribe(!resubscribe)}
          label="Resubscribe for new content"
        />
      </Form.Group>
      <Form.Group>
        <div className="planner-label-row">
          <Form.Label>Last downloaded</Form.Label>
          <ButtonGroup size="sm">
            <Button
              variant={typed ? "secondary" : "primary"}
              onClick={() => setTyped(false)}
            >
              Library scene
            </Button>
            <Button
              variant={typed ? "primary" : "secondary"}
              onClick={() => setTyped(true)}
            >
              Not kept
            </Button>
          </ButtonGroup>
        </div>
        {typed ? (
          <Form.Control
            className="text-input"
            placeholder="Title of the last downloaded video"
            value={sceneTitle}
            onChange={(e) => setSceneTitle(e.currentTarget.value)}
          />
        ) : (
          <SceneSelect
            values={scene ? [scene] : []}
            onSelect={(items) => setScene(items[0] ?? null)}
            isClearable
          />
        )}
      </Form.Group>
      <Form.Group className="mb-0">
        <Form.Label>Notes</Form.Label>
        <Form.Control
          as="textarea"
          rows={2}
          className="text-input"
          value={notes}
          onChange={(e) => setNotes(e.currentTarget.value)}
        />
      </Form.Group>
    </ModalComponent>
  );
};

const LastDownloaded: React.FC<{ record: StudioRecord }> = ({ record }) => {
  const scene = record.last_scene;
  if (scene) {
    return (
      <span>
        <Link to={`/scenes/${scene.id}`}>{objectTitle(scene)}</Link>
        {scene.date && <small> · {formatAppDateCustom(scene.date)}</small>}
      </span>
    );
  }
  if (record.last_scene_title) {
    return (
      <span>
        {record.last_scene_title} <small>(not kept)</small>
      </span>
    );
  }
  return <span className="planner-muted">—</span>;
};

export const PlannerStudios: React.FC = () => {
  const toast = useToast();
  const { data, loading } = GQL.usePlannerStudiosQuery();
  const [save] = GQL.usePlannerStudioSaveMutation({ refetchQueries });
  const [destroy] = GQL.usePlannerStudioDestroyMutation({ refetchQueries });
  const [editing, setEditing] = useState<StudioRecord | "new">();
  const [removing, setRemoving] = useState<StudioRecord>();
  const [onlyResubscribe, setOnlyResubscribe] = useState(false);
  const records = data?.plannerStudios ?? [];
  const visible = onlyResubscribe
    ? records.filter((r) => r.resubscribe)
    : records;
  const now = new Date();

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (e) {
      toast.error(e);
    }
  }

  return (
    <section className="planner-panel">
      <header className="planner-panel-header">
        <h3>Studio subscriptions</h3>
        <div className="planner-panel-tools">
          <Form.Check
            id="planner-only-resubscribe"
            type="switch"
            checked={onlyResubscribe}
            onChange={() => setOnlyResubscribe(!onlyResubscribe)}
            label="Resubscribe only"
          />
          <Button size="sm" onClick={() => setEditing("new")}>
            <Icon icon={faPlus} /> Add
          </Button>
        </div>
      </header>
      {!loading && visible.length === 0 && (
        <p className="planner-empty">
          {records.length
            ? "No studios marked to resubscribe."
            : "Track when you last subscribed to a studio and what you downloaded."}
        </p>
      )}
      {visible.length > 0 && (
        <div className="planner-studios">
          <div className="planner-studios-head">
            <span>Studio</span>
            <span>Last subscription</span>
            <span>Resubscribe</span>
            <span>Last downloaded</span>
            <span />
          </div>
          {visible.map((r) => (
            <div key={r.id} className="planner-studio-row">
              <div className="planner-studio-name">
                {r.studio.image_path && (
                  <img src={r.studio.image_path} alt="" loading="lazy" />
                )}
                <div>
                  <Link to={`/studios/${r.studio.id}`}>{r.studio.name}</Link>
                  {r.notes && (
                    <small className="planner-notes">{r.notes}</small>
                  )}
                </div>
              </div>
              <div data-label="Last subscription">
                {r.last_subscribed_on ? (
                  <>
                    {formatAppDateCustom(r.last_subscribed_on)}
                    <small
                      className={
                        r.resubscribe
                          ? `planner-age-${plannerStudioAgeLevel(r.last_subscribed_on, now)}`
                          : undefined
                      }
                    >
                      {plannerAgeText(r.last_subscribed_on, now)} ago
                    </small>
                  </>
                ) : (
                  <span className="planner-muted">—</span>
                )}
              </div>
              <div data-label="Resubscribe">
                <Form.Check
                  id={`planner-resubscribe-${r.id}`}
                  checked={r.resubscribe}
                  title="Resubscribe for new content"
                  onChange={() =>
                    void run(() =>
                      save({
                        variables: {
                          input: recordInput(r, {
                            resubscribe: !r.resubscribe,
                          }),
                        },
                      })
                    )
                  }
                />
              </div>
              <div data-label="Last downloaded">
                <LastDownloaded record={r} />
              </div>
              <div className="planner-row-actions">
                <Button
                  variant="minimal"
                  title="Edit"
                  onClick={() => setEditing(r)}
                >
                  <Icon icon={faPen} />
                </Button>
                <Button
                  variant="minimal"
                  className="planner-delete"
                  title="Remove"
                  onClick={() => setRemoving(r)}
                >
                  <Icon icon={faTrash} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <StudioForm
          record={editing === "new" ? undefined : editing}
          records={records}
          onClose={() => setEditing(undefined)}
        />
      )}
      <ModalComponent
        show={!!removing}
        header={`Remove ${removing?.studio.name ?? ""}?`}
        icon={faTrash}
        onHide={() => setRemoving(undefined)}
        cancel={{ onClick: () => setRemoving(undefined) }}
        accept={{
          text: "Remove",
          variant: "danger",
          onClick: () => {
            const id = removing!.id;
            setRemoving(undefined);
            void run(() => destroy({ variables: { id } }));
          },
        }}
      >
        <p className="mb-0">The studio itself is not changed.</p>
      </ModalComponent>
    </section>
  );
};
