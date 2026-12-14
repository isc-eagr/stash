import React, { useState } from "react";
import { Button, Form } from "react-bootstrap";
import cx from "classnames";
import {
  faArrowUpRightFromSquare,
  faGripVertical,
  faPen,
  faPlus,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import * as GQL from "src/core/generated-graphql";
import { ExternalLink } from "src/components/Shared/ExternalLink";
import { Icon } from "src/components/Shared/Icon";
import { ModalComponent } from "src/components/Shared/Modal";
import { useToast } from "src/hooks/Toast";

type Item = GQL.PlannerListItemDataFragment;

/** Drag and arrow-key handlers for an open item. */
interface IReorder {
  dragging: boolean;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragEnd: () => void;
  onMove: (step: -1 | 1) => void;
}

/** Returns ids with id moved to where target is. */
function moveId(ids: string[], id: string, target: string) {
  const from = ids.indexOf(id);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return ids;
  const ret = [...ids];
  ret.splice(from, 1);
  ret.splice(to, 0, id);
  return ret;
}

function linkHost(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const ItemRow: React.FC<{
  item: Item;
  withUrl: boolean;
  onUpdate: (input: GQL.PlannerListItemUpdateInput) => Promise<void>;
  onDelete: (ids: string[]) => Promise<void>;
  reorder?: IReorder;
}> = ({ item, withUrl, onUpdate, onDelete, reorder }) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);
  const [url, setUrl] = useState(item.url ?? "");

  function cancelEdit() {
    setName(item.name);
    setUrl(item.url ?? "");
    setEditing(false);
  }

  function finishEdit() {
    setEditing(false);
    const input: GQL.PlannerListItemUpdateInput = { id: item.id };
    const trimmed = name.trim();
    if (trimmed && trimmed !== item.name) input.name = trimmed;
    else setName(item.name);
    if (withUrl && url.trim() !== (item.url ?? "")) input.url = url.trim();
    if (input.name !== undefined || input.url !== undefined) {
      void onUpdate(input);
    }
  }

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") finishEdit();
    if (e.key === "Escape") cancelEdit();
  };

  return (
    <li
      className={cx("planner-list-item", {
        checked: item.checked,
        dragging: reorder?.dragging,
      })}
      onDragOver={(e) => {
        if (!reorder) return;
        e.preventDefault();
        reorder.onDragOver();
      }}
    >
      {reorder && !editing && (
        <span
          className="planner-drag-handle"
          draggable
          tabIndex={0}
          role="button"
          title="Drag to reorder (or use arrow keys)"
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", item.id);
            const row = e.currentTarget.closest("li");
            if (row) e.dataTransfer.setDragImage(row, 16, 16);
            reorder.onDragStart();
          }}
          onDragEnd={reorder.onDragEnd}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            reorder.onMove(e.key === "ArrowUp" ? -1 : 1);
          }}
        >
          <Icon icon={faGripVertical} />
        </span>
      )}
      <Form.Check
        id={`planner-item-${item.id}`}
        checked={item.checked}
        onChange={() => void onUpdate({ id: item.id, checked: !item.checked })}
        label={editing ? "" : item.name}
        title={item.checked ? "Mark as not done" : "Mark as done"}
      />
      {!editing && item.url && (
        <ExternalLink
          className="planner-item-link"
          href={item.url}
          title={item.url}
        >
          {linkHost(item.url)} <Icon icon={faArrowUpRightFromSquare} />
        </ExternalLink>
      )}
      {editing && (
        <div
          className="planner-item-edit"
          // Moving between the name and link fields keeps editing.
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              finishEdit();
            }
          }}
        >
          <Form.Control
            className="text-input"
            size="sm"
            autoFocus
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            onKeyDown={keys}
          />
          {withUrl && (
            <Form.Control
              className="text-input"
              size="sm"
              placeholder="Link"
              value={url}
              onChange={(e) => setUrl(e.currentTarget.value)}
              onKeyDown={keys}
            />
          )}
        </div>
      )}
      <div className="planner-row-actions">
        {!editing && (
          <Button
            variant="minimal"
            title={withUrl ? "Edit" : "Rename"}
            onClick={() => setEditing(true)}
          >
            <Icon icon={faPen} />
          </Button>
        )}
        <Button
          variant="minimal"
          className="planner-delete"
          title="Delete"
          onClick={() => void onDelete([item.id])}
        >
          <Icon icon={faTrash} />
        </Button>
      </div>
    </li>
  );
};

/** A simple named checklist; checked items move to a Done group. */
export const PlannerList: React.FC<{
  list: GQL.PlannerListKind;
  title: string;
  placeholder: string;
  empty: string;
  /** Items can carry an optional link. */
  withUrl?: boolean;
}> = ({ list, title, placeholder, empty, withUrl = false }) => {
  const toast = useToast();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [clearing, setClearing] = useState(false);
  const refetchQueries = [
    { query: GQL.PlannerListItemsDocument, variables: { list } },
  ];
  const { data, loading } = GQL.usePlannerListItemsQuery({
    variables: { list },
  });
  const [create, { loading: creating }] = GQL.usePlannerListItemCreateMutation({
    refetchQueries,
    awaitRefetchQueries: true,
  });
  const [update] = GQL.usePlannerListItemUpdateMutation({ refetchQueries });
  const [destroy] = GQL.usePlannerListItemsDestroyMutation({ refetchQueries });
  const [saveOrder] = GQL.usePlannerListItemsReorderMutation({
    refetchQueries,
    awaitRefetchQueries: true,
  });
  // Ids in their dragged order until the saved order is back.
  const [order, setOrder] = useState<string[]>();
  const [dragId, setDragId] = useState<string>();
  const items = data?.plannerListItems ?? [];
  const savedOpen = items.filter((i) => !i.checked);
  const open = order
    ? order.flatMap((id) => savedOpen.find((i) => i.id === id) ?? [])
    : savedOpen;
  const done = items.filter((i) => i.checked);

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
    } catch (e) {
      toast.error(e);
    }
  }

  const onUpdate = (input: GQL.PlannerListItemUpdateInput) =>
    run(() => update({ variables: { input } }));
  const onDelete = (ids: string[]) =>
    run(() => destroy({ variables: { ids } }));

  async function commitOrder(ids: string[]) {
    if (ids.join() !== savedOpen.map((i) => i.id).join()) {
      setOrder(ids);
      await run(() => saveOrder({ variables: { ids } }));
    }
    setOrder(undefined);
  }

  function reorderFor(item: Item, index: number): IReorder | undefined {
    if (open.length < 2) return undefined;
    const ids = open.map((i) => i.id);
    return {
      dragging: dragId === item.id,
      onDragStart: () => {
        setOrder(ids);
        setDragId(item.id);
      },
      onDragOver: () => {
        if (dragId && dragId !== item.id)
          setOrder(moveId(ids, dragId, item.id));
      },
      onDragEnd: () => {
        setDragId(undefined);
        void commitOrder(ids);
      },
      onMove: (step) => {
        const target = ids[index + step];
        if (target && !order) void commitOrder(moveId(ids, item.id, target));
      },
    };
  }

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    await run(async () => {
      await create({
        variables: { list, name: trimmed, url: url.trim() || null },
      });
      setName("");
      setUrl("");
    });
  }

  return (
    <section className="planner-panel planner-list">
      <header className="planner-panel-header">
        <h3>
          {title}
          {open.length > 0 && (
            <span className="planner-count">{open.length}</span>
          )}
        </h3>
      </header>
      <Form className="planner-add" onSubmit={(e) => void onAdd(e)}>
        <Form.Control
          className="text-input"
          placeholder={placeholder}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        {withUrl && (
          <Form.Control
            className="text-input planner-add-link"
            placeholder="Link (optional)"
            value={url}
            onChange={(e) => setUrl(e.currentTarget.value)}
          />
        )}
        <Button type="submit" disabled={!name.trim() || creating} title="Add">
          <Icon icon={faPlus} />
        </Button>
      </Form>
      {!loading && items.length === 0 && (
        <p className="planner-empty">{empty}</p>
      )}
      <ul className="planner-list-items">
        {open.map((item, index) => (
          <ItemRow
            key={item.id}
            item={item}
            withUrl={withUrl}
            onUpdate={onUpdate}
            onDelete={onDelete}
            reorder={reorderFor(item, index)}
          />
        ))}
      </ul>
      {done.length > 0 && (
        <>
          <div className="planner-done-heading">
            <span>Done ({done.length})</span>
            <Button size="sm" variant="link" onClick={() => setClearing(true)}>
              Clear done
            </Button>
          </div>
          <ul className="planner-list-items">
            {done.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                withUrl={withUrl}
                onUpdate={onUpdate}
                onDelete={onDelete}
              />
            ))}
          </ul>
        </>
      )}
      <ModalComponent
        show={clearing}
        header={`Delete ${done.length} done ${done.length === 1 ? "item" : "items"}?`}
        icon={faTrash}
        onHide={() => setClearing(false)}
        cancel={{ onClick: () => setClearing(false) }}
        accept={{
          text: "Delete",
          variant: "danger",
          onClick: () => {
            setClearing(false);
            void onDelete(done.map((i) => i.id));
          },
        }}
      >
        <p className="mb-0">{`They are removed from ${title}.`}</p>
      </ModalComponent>
    </section>
  );
};
