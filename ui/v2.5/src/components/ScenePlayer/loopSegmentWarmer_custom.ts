// CUSTOM: buffer every multi-segment loop start (loop on or off) so jumping
// between segments seeks into data the browser already holds.
import { useEffect, useMemo, useRef, useState } from "react";
import type { VideoJsPlayer } from "video.js";
import type { ILoopSegment } from "./multi-segment-loop";
import { useMultiSegmentLoopSnapshot } from "./useMultiSegmentLoop_custom";
import {
  MediaWarmerPoolCustom,
  type IMediaWarmTargetCustom,
} from "src/components/Shared/mediaWarmer_custom";

const MAX_WARM_SEGMENTS = 8;

// Only a file stream shares the browser's media cache; DASH/HLS and
// transcodes change URL per seek.
export function isDirectFileStreamCustom(src: string) {
  try {
    return new URL(src, globalThis.location?.href).pathname.endsWith("/stream");
  } catch {
    return false;
  }
}

/** Segment starts in play order after the current one; the current one last. */
export function getLoopSegmentWarmTargetsCustom(
  segments: Pick<ILoopSegment, "start">[],
  currentIndex: number,
  src: string,
  crossOrigin: string | null,
  max = MAX_WARM_SEGMENTS
): IMediaWarmTargetCustom[] {
  const count = Math.min(segments.length, max);
  const from =
    currentIndex >= 0 && currentIndex < segments.length ? currentIndex : 0;
  return Array.from({ length: count }, (_, i) => ({
    src,
    crossOrigin,
    seconds: segments[(from + 1 + i) % segments.length].start,
  }));
}

function playingFileCustom(player: VideoJsPlayer) {
  const src = player.currentSrc();
  if (player.readyState() < 1 || !src || !isDirectFileStreamCustom(src))
    return undefined;
  const tech = player.tech(true)?.el();
  return {
    src,
    crossOrigin: tech?.getAttribute("crossorigin") ?? null,
  };
}

export function useLoopSegmentWarmerCustom(player: VideoJsPlayer | undefined) {
  const plugin = useMemo(
    () =>
      player && !player.isDisposed() ? player.multiSegmentLoop() : undefined,
    [player]
  );
  const { segments, currentSegmentIndex } = useMultiSegmentLoopSnapshot(plugin);
  const [file, setFile] = useState<ReturnType<typeof playingFileCustom>>();
  const warmerRef = useRef<MediaWarmerPoolCustom>();

  useEffect(() => {
    const warmer = new MediaWarmerPoolCustom();
    warmerRef.current = warmer;
    return () => {
      warmer.dispose();
      warmerRef.current = undefined;
    };
  }, []);

  // Wait for the player's own load (it uses preload=none) and follow source changes.
  useEffect(() => {
    if (!player) {
      setFile(undefined);
      return;
    }
    const update = () => {
      const next = playingFileCustom(player);
      setFile((prev) =>
        prev?.src === next?.src && prev?.crossOrigin === next?.crossOrigin
          ? prev
          : next
      );
    };
    update();
    const events = ["loadstart", "loadedmetadata"];
    player.on(events, update);
    return () => {
      if (!player.isDisposed()) player.off(events, update);
    };
  }, [player]);

  useEffect(() => {
    warmerRef.current?.setTargets(
      file
        ? getLoopSegmentWarmTargetsCustom(
            segments,
            currentSegmentIndex,
            file.src,
            file.crossOrigin
          )
        : []
    );
  }, [currentSegmentIndex, file, segments]);
}
