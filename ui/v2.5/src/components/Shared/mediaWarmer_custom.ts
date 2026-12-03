// CUSTOM: hidden, muted <video> elements that buffer upcoming playback points.
// Chromium and Firefox share buffered data between media elements playing the
// same URL (with the same CORS mode), so the visible player later seeks or
// loads into data that is already in memory.

export interface IMediaWarmTargetCustom {
  src: string;
  seconds: number;
  crossOrigin?: string | null;
}

// A warm-up that neither loads nor fails within this time stops blocking the
// ones behind it.
const WARM_STALL_MS = 30000;
const SAME_POSITION_SECONDS = 0.5;

function sameFile(a: IMediaWarmTargetCustom, b: IMediaWarmTargetCustom) {
  return a.src === b.src && (a.crossOrigin ?? null) === (b.crossOrigin ?? null);
}

export function sameMediaWarmTargetCustom(
  a: IMediaWarmTargetCustom,
  b: IMediaWarmTargetCustom
) {
  return (
    sameFile(a, b) && Math.abs(a.seconds - b.seconds) < SAME_POSITION_SECONDS
  );
}

/**
 * Picks an existing element for each wanted target, nearest first: one already
 * on that target, else one on the same file (a seek, no new download), else any
 * free one. `null` means a new element; unpicked elements are released.
 */
export function planMediaWarmersCustom(
  current: IMediaWarmTargetCustom[],
  wanted: IMediaWarmTargetCustom[]
): Array<number | null> {
  const used = new Set<number>();
  const plan: Array<number | null> = wanted.map(() => null);
  const pick = (
    i: number,
    matches: (target: IMediaWarmTargetCustom) => boolean
  ) => {
    const index = current.findIndex((t, j) => !used.has(j) && matches(t));
    if (index < 0) return;
    used.add(index);
    plan[i] = index;
  };

  wanted.forEach((target, i) => {
    pick(i, (t) => sameMediaWarmTargetCustom(t, target));
  });
  wanted.forEach((target, i) => {
    if (plan[i] === null) pick(i, (t) => sameFile(t, target));
  });
  wanted.forEach((_, i) => {
    if (plan[i] === null) pick(i, () => true);
  });
  return plan;
}

function uniqueTargets(targets: IMediaWarmTargetCustom[]) {
  return targets.filter(
    (target, i) =>
      targets.findIndex((t) => sameMediaWarmTargetCustom(t, target)) === i
  );
}

interface IWarmerEntry {
  video: HTMLVideoElement;
  target: IMediaWarmTargetCustom;
  started: boolean;
  warm: boolean;
  token: number;
  cleanup?: () => void;
}

/** Warms targets one at a time, in the order given, so the nearest wins. */
export class MediaWarmerPoolCustom {
  private entries: IWarmerEntry[] = [];
  private container: HTMLDivElement | null = null;

  setTargets(targets: IMediaWarmTargetCustom[]) {
    const wanted = uniqueTargets(targets);
    const plan = planMediaWarmersCustom(
      this.entries.map((entry) => entry.target),
      wanted
    );
    const next = wanted.map((target, i) => {
      const index = plan[i];
      if (index === null) return this.createEntry(target);
      const entry = this.entries[index];
      if (!sameMediaWarmTargetCustom(entry.target, target)) {
        this.stop(entry);
        entry.target = target;
      }
      return entry;
    });
    this.entries
      .filter((entry) => !next.includes(entry))
      .forEach((entry) => {
        this.release(entry);
      });
    this.entries = next;
    this.pump();
  }

  dispose() {
    for (const entry of this.entries) this.release(entry);
    this.entries = [];
    this.container?.remove();
    this.container = null;
  }

  private createEntry(target: IMediaWarmTargetCustom): IWarmerEntry {
    if (!this.container) {
      this.container = document.createElement("div");
      this.container.style.display = "none";
      this.container.setAttribute("aria-hidden", "true");
      document.body.appendChild(this.container);
    }
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.playsInline = true;
    this.container.appendChild(video);
    return { video, target, started: false, warm: false, token: 0 };
  }

  private pump() {
    for (const entry of this.entries) {
      if (entry.warm) continue;
      if (!entry.started) this.start(entry);
      return;
    }
  }

  private start(entry: IWarmerEntry) {
    entry.started = true;
    entry.token += 1;
    const { token, video, target } = entry;
    const isCurrent = () => entry.token === token;

    const finish = () => {
      if (!isCurrent() || entry.warm) return;
      entry.warm = true;
      entry.cleanup?.();
      entry.cleanup = undefined;
      this.pump();
    };
    const checkReady = () => {
      if (
        !video.seeking &&
        video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA
      )
        finish();
    };
    const seek = () => {
      if (isCurrent()) video.currentTime = target.seconds;
    };
    const timeout = window.setTimeout(finish, WARM_STALL_MS);
    video.addEventListener("loadedmetadata", seek);
    video.addEventListener("seeked", checkReady);
    video.addEventListener("canplay", checkReady);
    video.addEventListener("error", finish);
    entry.cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener("loadedmetadata", seek);
      video.removeEventListener("seeked", checkReady);
      video.removeEventListener("canplay", checkReady);
      video.removeEventListener("error", finish);
    };

    const crossOrigin = target.crossOrigin ?? null;
    if (
      video.getAttribute("src") === target.src &&
      video.getAttribute("crossorigin") === crossOrigin &&
      video.readyState >= HTMLMediaElement.HAVE_METADATA
    ) {
      seek();
      return;
    }
    if (crossOrigin === null) video.removeAttribute("crossorigin");
    else video.setAttribute("crossorigin", crossOrigin);
    video.src = target.src;
    video.load();
  }

  private stop(entry: IWarmerEntry) {
    entry.token += 1;
    entry.cleanup?.();
    entry.cleanup = undefined;
    entry.started = false;
    entry.warm = false;
  }

  private release(entry: IWarmerEntry) {
    this.stop(entry);
    entry.video.removeAttribute("src");
    entry.video.load();
    entry.video.remove();
  }
}
