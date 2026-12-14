import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useIntl } from "react-intl";
import cx from "classnames";
import type { ILoopSegmentInput } from "./multi-segment-loop";
import type { IMultiSegmentLoopController } from "./useMultiSegmentLoop_custom";
import type { IMultiSegmentLoopPresets } from "./useMultiSegmentLoopPresets_custom";
import {
  MultiSegmentLoopEditor,
  type ILoopMarkerOption,
} from "./MultiSegmentLoopEditor";

export interface ILoopOverlayPosition {
  x: number;
  y: number;
}

// Loop panel floating over the video. It lives inside the player element, so
// it stays usable in fullscreen, and drags anywhere by its title bar.
interface IMultiSegmentLoopOverlayProps {
  container: HTMLElement;
  loop: IMultiSegmentLoopController;
  presets?: IMultiSegmentLoopPresets;
  markers?: ILoopMarkerOption[];
  onAddMarker?: (segment: ILoopSegmentInput) => void;
  /** Dragged position, kept by the host so reopening restores it. */
  position?: ILoopOverlayPosition;
  onPositionChange: (position: ILoopOverlayPosition) => void;
  modalContainer?: HTMLElement | null;
  onClose: () => void;
}

export const MultiSegmentLoopOverlay: React.FC<
  IMultiSegmentLoopOverlayProps
> = ({
  container,
  loop,
  presets,
  markers,
  onAddMarker,
  position,
  onPositionChange,
  modalContainer,
  onClose,
}) => {
  const intl = useIntl();
  const panelRef = useRef<HTMLDivElement>(null);
  const [dragOffset, setDragOffset] = useState<ILoopOverlayPosition>();

  // Typing in the panel (preset names) must not reach the player's keys.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const onPanelKeyDown = (event: KeyboardEvent) => event.stopPropagation();
    panel.addEventListener("keydown", onPanelKeyDown);
    return () => panel.removeEventListener("keydown", onPanelKeyDown);
  }, []);

  useEffect(() => {
    if (!dragOffset) return;
    const onMove = (event: MouseEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      const bounds = container.getBoundingClientRect();
      const maxX = Math.max(bounds.width - panel.offsetWidth, 0);
      const maxY = Math.max(bounds.height - panel.offsetHeight, 0);
      onPositionChange({
        x: Math.min(
          Math.max(event.clientX - bounds.left - dragOffset.x, 0),
          maxX
        ),
        y: Math.min(
          Math.max(event.clientY - bounds.top - dragOffset.y, 0),
          maxY
        ),
      });
    };
    const onUp = () => setDragOffset(undefined);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, [container, dragOffset, onPositionChange]);

  function startDrag(event: React.MouseEvent) {
    const panel = panelRef.current;
    const target = event.target as HTMLElement;
    if (!panel || event.button !== 0) return;
    if (target.closest("button, input, label, a")) return;
    const rect = panel.getBoundingClientRect();
    setDragOffset({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    event.preventDefault();
  }

  return createPortal(
    <div
      ref={panelRef}
      className={cx("multi-segment-loop-overlay", {
        "is-dragging": !!dragOffset,
        "is-positioned": !!position,
      })}
      role="dialog"
      aria-label={intl.formatMessage({ id: "multi_segment_loop.title" })}
      style={position ? { left: position.x, top: position.y } : undefined}
    >
      <MultiSegmentLoopEditor
        loop={loop}
        presets={presets}
        markers={markers}
        onAddMarker={onAddMarker}
        modalContainer={modalContainer}
        onBarMouseDown={startDrag}
        onClose={onClose}
      />
    </div>,
    container
  );
};
