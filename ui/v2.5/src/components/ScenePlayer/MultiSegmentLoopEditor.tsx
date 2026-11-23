import React, { useEffect, useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import { useIntl } from "react-intl";
import cx from "classnames";
import {
  faArrowRight,
  faBookmark,
  faCheck,
  faEllipsisH,
  faGripVertical,
  faPlus,
  faRedo,
  faStopwatch,
  faTimes,
  faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { Icon } from "src/components/Shared/Icon";
import { usePointerSortableCustom } from "src/components/Shared/usePointerSortable_custom"; // CUSTOM
import { useToast } from "src/hooks/Toast";
import TextUtils from "src/utils/text";
import type { ILoopSegment, ILoopSegmentInput } from "./multi-segment-loop";
import type { IMultiSegmentLoopController } from "./useMultiSegmentLoop_custom";
import type { IMultiSegmentLoopPresets } from "./useMultiSegmentLoopPresets_custom";
import type { LoopSegmentEdge } from "./multiSegmentLoopState_custom";
import {
  useMultiSegmentLoopConfirm,
  type IMultiSegmentLoopConfirmRequest,
} from "./MultiSegmentLoopConfirm";
import {
  selectedMultiSegmentIdsToDelete,
  unselectedMultiSegmentIdsToDelete,
} from "./multiSegmentSelection_custom";

const formatLoopTime = (seconds: number) =>
  TextUtils.secondsToTimestamp(seconds, true);

const loopSegmentsDuration = (segments: ILoopSegment[]) =>
  segments.reduce((sum, segment) => sum + (segment.end - segment.start), 0);

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** A scene marker offered by the panel's Add from markers list. */
export interface ILoopMarkerOption {
  id: string;
  segment: ILoopSegmentInput;
}

type LoopPanelSection = "markers" | "more";

interface IMultiSegmentLoopEditorProps {
  loop: IMultiSegmentLoopController;
  presets?: IMultiSegmentLoopPresets;
  /** Scene markers that can be added in one click each. */
  markers?: ILoopMarkerOption[];
  onAddMarker?: (segment: ILoopSegmentInput) => void;
  /** Hosts confirmation dialogs, e.g. a fullscreen element. */
  modalContainer?: HTMLElement | null;
  /** The floating panel drags by its title bar and closes from it. */
  onBarMouseDown?: (event: React.MouseEvent) => void;
  onClose?: () => void;
}

export const MultiSegmentLoopEditor: React.FC<IMultiSegmentLoopEditorProps> = ({
  loop,
  presets,
  markers,
  onAddMarker,
  modalContainer,
  onBarMouseDown,
  onClose,
}) => {
  const intl = useIntl();
  const Toast = useToast();
  const { confirm, confirmModal } = useMultiSegmentLoopConfirm(modalContainer);
  const { segments, enabled, currentSegmentIndex, loopSingleId, pendingStart } =
    loop.state;

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [section, setSection] = useState<LoopPanelSection>();
  // The last loaded or saved preset; saving under its name needs no prompt.
  const [lastPresetName, setLastPresetName] = useState("");
  const [presetName, setPresetName] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);
  // CUSTOM: drag segment rows to reorder the loop (pointer only).
  const sortable = usePointerSortableCustom({
    count: segments.length,
    onMove: loop.reorder,
    keyboard: false,
  });

  // Drop selections for segments that no longer exist.
  useEffect(() => {
    const ids = new Set(segments.map((segment) => segment.id));
    setSelectedIds((current) => {
      const next = new Set([...current].filter((id) => ids.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [segments]);

  const totalDuration = useMemo(
    () => loopSegmentsDuration(segments),
    [segments]
  );
  const addedRanges = useMemo(
    () => new Set(segments.map((segment) => `${segment.start}-${segment.end}`)),
    [segments]
  );
  const allSelected =
    segments.length > 0 && selectedIds.size === segments.length;
  const unsaved = presets?.hasUnsavedSegments ?? segments.length > 0;
  const canAddMarkers = !!markers?.length;
  const message = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id: `multi_segment_loop.${id}` }, values);

  function toggleSection(next: LoopPanelSection) {
    setSection((current) => (current === next ? undefined : next));
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  // Unsaved segments are the only thing a confirmation protects.
  function confirmIfUnsaved(
    request: Omit<IMultiSegmentLoopConfirmRequest, "onConfirm">,
    action: () => void
  ) {
    if (!unsaved) action();
    else confirm({ ...request, onConfirm: action });
  }

  function clearAll() {
    confirmIfUnsaved(
      {
        header: message("clear_all"),
        message: message("clear_all_confirm", { count: segments.length }),
        confirmText: message("clear_all"),
      },
      () => {
        loop.clear();
        setSelectedIds(new Set());
      }
    );
  }

  function loadPreset(name: string) {
    if (!presets) return;
    confirmIfUnsaved(
      {
        header: message("load_preset"),
        message: message("load_preset_confirm", {
          name,
          count: segments.length,
        }),
        confirmText: message("replace"),
        variant: "primary",
      },
      () => {
        if (!presets.load(name)) return;
        setLastPresetName(name);
        setPresetName(name);
      }
    );
  }

  async function savePreset(name: string) {
    if (!presets) return;
    setSavingPreset(true);
    const saved = await presets.save(name);
    setSavingPreset(false);
    if (!saved) {
      Toast.error(message("save_preset_failed"));
      return;
    }
    setLastPresetName(name);
    setPresetName(name);
  }

  function requestSavePreset() {
    const name = presetName.trim();
    if (!presets || !name || !segments.length) return;
    const existing = presets.find(name);
    if (!existing || sameName(existing.name, lastPresetName)) {
      void savePreset(existing?.name ?? name);
      return;
    }
    confirm({
      header: message("replace_preset"),
      message: message("replace_preset_confirm", { name: existing.name }),
      confirmText: message("replace"),
      variant: "primary",
      onConfirm: () => void savePreset(existing.name),
    });
  }

  function deletePreset(name: string) {
    if (!presets) return;
    confirm({
      header: message("delete_preset"),
      message: message("delete_preset_confirm", { name }),
      confirmText: intl.formatMessage({ id: "actions.delete" }),
      onConfirm: async () => {
        if (!(await presets.remove(name))) {
          Toast.error(message("delete_preset_failed"));
        } else if (sameName(name, lastPresetName)) {
          setLastPresetName("");
        }
      },
    });
  }

  const stop = (fn: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation();
    fn();
  };

  const renderEdge = (segment: ILoopSegment, edge: LoopSegmentEdge) => (
    <div className={`msl-edge msl-edge-${edge}`}>
      <button
        type="button"
        className="msl-step"
        onClick={stop(() => loop.nudgeBoundary(segment.id, edge, -1))}
        title={message(`${edge}_earlier`)}
        aria-label={message(`${edge}_earlier`)}
      >
        −
      </button>
      <button
        type="button"
        className="msl-time"
        onClick={stop(() => loop.seek(segment[edge]))}
        title={message(`seek_${edge}`)}
      >
        {formatLoopTime(segment[edge])}
      </button>
      <button
        type="button"
        className="msl-step"
        onClick={stop(() => loop.nudgeBoundary(segment.id, edge, 1))}
        title={message(`${edge}_later`)}
        aria-label={message(`${edge}_later`)}
      >
        +
      </button>
      <button
        type="button"
        className="msl-step msl-now"
        onClick={stop(() => loop.setBoundaryToCurrentTime(segment.id, edge))}
        title={message(`${edge}_to_current_time`)}
        aria-label={message(`${edge}_to_current_time`)}
      >
        <Icon icon={faStopwatch} />
      </button>
    </div>
  );

  const renderSegment = (segment: ILoopSegment, index: number) => {
    const active = enabled && index === currentSegmentIndex;
    const repeating = loopSingleId === segment.id;
    const selected = selectedIds.has(segment.id);

    return (
      <div
        key={segment.id}
        ref={sortable.itemRef(index)}
        className={cx("msl-segment", sortable.itemClassName(index))}
      >
        <div
          className={cx("msl-row", { active, repeating, selected })}
          onClick={() => loop.jumpTo(index)}
          title={message("row_hint")}
        >
          <div className="msl-row-head">
            <button
              type="button"
              className="pointer-sort-handle msl-row-handle"
              title={message("reorder")}
              aria-label={message("reorder")}
              {...sortable.handleProps(index)}
            >
              <Icon icon={faGripVertical} />
            </button>
            <button
              type="button"
              className="msl-row-index"
              onClick={stop(() => toggleSelected(segment.id))}
              title={message("select_segment", { index: index + 1 })}
              aria-label={message("select_segment", { index: index + 1 })}
              aria-pressed={selected}
            >
              {selected ? <Icon icon={faCheck} /> : index + 1}
            </button>
            <span className="msl-row-title" title={segment.title}>
              {segment.title || message("segment", { index: index + 1 })}
            </span>
            <span className="msl-row-duration">
              {formatLoopTime(segment.end - segment.start)}
            </span>
            <span className="msl-row-spacer" />
            <button
              type="button"
              className={cx("msl-icon-btn", { on: repeating })}
              onClick={stop(() => loop.toggleLoopSingle(segment.id))}
              title={message(repeating ? "stop_repeating" : "repeat_segment")}
              aria-label={message(
                repeating ? "stop_repeating" : "repeat_segment"
              )}
              aria-pressed={repeating}
            >
              <Icon icon={faRedo} />
            </button>
            <button
              type="button"
              className="msl-icon-btn"
              onClick={stop(() => loop.removeSegments([segment.id]))}
              title={message("remove_segment")}
              aria-label={message("remove_segment")}
            >
              <Icon icon={faTrash} />
            </button>
          </div>
          <div className="msl-row-times">
            {renderEdge(segment, "start")}
            <Icon icon={faArrowRight} className="msl-row-arrow" />
            {renderEdge(segment, "end")}
          </div>
        </div>
      </div>
    );
  };

  const renderMarkers = () => (
    <div className="msl-section msl-marker-list">
      {markers?.map((marker) => {
        const added = addedRanges.has(
          `${marker.segment.start}-${marker.segment.end}`
        );
        return (
          <button
            type="button"
            key={marker.id}
            className={cx("msl-marker", { added })}
            disabled={added || !loop.ready}
            onClick={() =>
              onAddMarker
                ? onAddMarker(marker.segment)
                : loop.addSegments([marker.segment])
            }
            title={added ? message("marker_added") : message("add_marker")}
          >
            <Icon icon={added ? faCheck : faPlus} />
            <span className="msl-marker-title">{marker.segment.title}</span>
            <span className="msl-marker-time">
              {formatLoopTime(marker.segment.start)}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderMore = () => (
    <div className="msl-section msl-more">
      {presets && (
        <>
          <div className="msl-section-label">{message("presets")}</div>
          {presets.presets.length > 0 ? (
            <div className="msl-preset-chips">
              {presets.presets.map((preset) => (
                <span
                  key={preset.name}
                  className={cx("msl-preset", {
                    current: presets.matchingPresetName === preset.name,
                  })}
                >
                  <button
                    type="button"
                    className="msl-preset-load"
                    disabled={!loop.ready}
                    onClick={() => loadPreset(preset.name)}
                    title={message("load_preset_hint", { name: preset.name })}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    className="msl-preset-delete"
                    onClick={() => deletePreset(preset.name)}
                    title={message("delete_preset_hint", { name: preset.name })}
                    aria-label={message("delete_preset_hint", {
                      name: preset.name,
                    })}
                  >
                    <Icon icon={faTimes} />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <div className="msl-muted">{message("no_presets")}</div>
          )}
          {presets.canSave && (
            <div className="msl-preset-save">
              <Form.Control
                className="input-control"
                size="sm"
                value={presetName}
                placeholder={message("preset_name_placeholder")}
                onChange={(event) => setPresetName(event.target.value)}
              />
              <button
                type="button"
                className="msl-btn msl-btn-outline"
                disabled={
                  !presetName.trim() || !segments.length || savingPreset
                }
                onClick={requestSavePreset}
                title={
                  segments.length ? undefined : message("save_needs_segments")
                }
              >
                {intl.formatMessage({ id: "actions.save" })}
              </button>
            </div>
          )}
        </>
      )}
      <button
        type="button"
        className="msl-btn msl-btn-quiet"
        disabled={!segments.length}
        onClick={clearAll}
      >
        {message("clear_all")}
      </button>
    </div>
  );

  return (
    <div className="multi-segment-loop-editor">
      <div
        className={cx("msl-bar", { draggable: !!onBarMouseDown })}
        onMouseDown={onBarMouseDown}
      >
        {onBarMouseDown && (
          <Icon icon={faGripVertical} className="msl-bar-grip" />
        )}
        <Form.Check
          type="switch"
          id="multi-segment-loop-enabled"
          className="msl-switch"
          aria-label={message("loop")}
          title={message(enabled ? "turn_off" : "turn_on")}
          checked={enabled}
          disabled={!segments.length}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
            loop.setEnabled(event.target.checked)
          }
        />
        <span className="msl-summary">
          {segments.length > 0
            ? message("summary_short", {
                count: segments.length,
                duration: formatLoopTime(totalDuration),
              })
            : message("loop")}
        </span>
        <span className="msl-bar-spacer" />
        <button
          type="button"
          className={cx("msl-btn msl-btn-primary", {
            pending: pendingStart !== null,
          })}
          onClick={loop.markPoint}
          disabled={!loop.ready}
          title={
            pendingStart === null
              ? message("mark_start_hint")
              : message("mark_end_hint", {
                  start: formatLoopTime(pendingStart),
                })
          }
        >
          <Icon icon={faPlus} />
          {message(pendingStart === null ? "mark_start" : "mark_end")}
        </button>
        {pendingStart !== null && (
          <button
            type="button"
            className="msl-icon-btn"
            onClick={loop.cancelPending}
            title={intl.formatMessage({ id: "actions.cancel" })}
            aria-label={intl.formatMessage({ id: "actions.cancel" })}
          >
            <Icon icon={faTimes} />
          </button>
        )}
        {canAddMarkers && (
          <button
            type="button"
            className={cx("msl-icon-btn msl-icon-btn-boxed", {
              open: section === "markers",
            })}
            onClick={() => toggleSection("markers")}
            title={message("add_from_markers")}
            aria-label={message("add_from_markers")}
            aria-expanded={section === "markers"}
          >
            <Icon icon={faBookmark} />
          </button>
        )}
        <button
          type="button"
          className={cx("msl-icon-btn", { open: section === "more" })}
          onClick={() => toggleSection("more")}
          title={message("presets_and_more")}
          aria-label={message("presets_and_more")}
          aria-expanded={section === "more"}
        >
          <Icon icon={faEllipsisH} />
        </button>
        {onClose && (
          <button
            type="button"
            className="msl-icon-btn"
            onClick={onClose}
            title={intl.formatMessage({ id: "actions.close" })}
            aria-label={intl.formatMessage({ id: "actions.close" })}
          >
            <Icon icon={faTimes} />
          </button>
        )}
      </div>

      {section === "markers" && canAddMarkers && renderMarkers()}
      {section === "more" && renderMore()}

      {selectedIds.size > 0 && (
        <div className="msl-bulk">
          <span>{message("selected_count", { count: selectedIds.size })}</span>
          <span className="msl-bar-spacer" />
          <button
            type="button"
            className="msl-btn msl-btn-danger"
            onClick={() =>
              loop.removeSegments(
                selectedMultiSegmentIdsToDelete(segments, selectedIds)
              )
            }
          >
            {intl.formatMessage({ id: "actions.delete" })}
          </button>
          <button
            type="button"
            className="msl-btn msl-btn-quiet"
            disabled={allSelected}
            onClick={() =>
              loop.removeSegments(
                unselectedMultiSegmentIdsToDelete(segments, selectedIds)
              )
            }
          >
            {message("keep_selected")}
          </button>
          <button
            type="button"
            className="msl-icon-btn"
            onClick={() => setSelectedIds(new Set())}
            title={message("clear_selection")}
            aria-label={message("clear_selection")}
          >
            <Icon icon={faTimes} />
          </button>
        </div>
      )}

      {segments.length === 0 ? (
        <div className="msl-empty">{message("no_segments")}</div>
      ) : (
        <div className="msl-list">{segments.map(renderSegment)}</div>
      )}
      {confirmModal}
    </div>
  );
};
