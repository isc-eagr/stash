export interface IMarkerPreloadCandidateCustom {
  id: string;
  sceneId: string;
  releaseId?: string | null;
}

export function getNextSceneMarkerIndexCustom(
  markers: IMarkerPreloadCandidateCustom[],
  currentIndex: number,
  loopEnabled: boolean,
  loopSingleMarkerId: string | null
): number | undefined {
  const currentMarker = markers[currentIndex];
  if (!currentMarker || loopSingleMarkerId === currentMarker.id) {
    return undefined;
  }

  const maximumOffset = loopEnabled ? markers.length : markers.length - 1;
  for (let offset = 1; offset <= maximumOffset; offset += 1) {
    const candidateIndex = currentIndex + offset;
    if (!loopEnabled && candidateIndex >= markers.length) {
      break;
    }

    const wrappedIndex = candidateIndex % markers.length;
    if (
      markers[wrappedIndex].sceneId !== currentMarker.sceneId ||
      markers[wrappedIndex].releaseId !== currentMarker.releaseId
    ) {
      return wrappedIndex;
    }
  }

  return undefined;
}

// The markers that play after the current one, in order (the playlist wraps),
// skipping `skip`; none while a single marker repeats.
export function getUpcomingMarkerIndicesCustom(
  markers: IMarkerPreloadCandidateCustom[],
  currentIndex: number,
  count: number,
  loopSingleMarkerId: string | null,
  skip: (marker: IMarkerPreloadCandidateCustom) => boolean = () => false
): number[] {
  const currentMarker = markers[currentIndex];
  if (!currentMarker || loopSingleMarkerId === currentMarker.id) return [];

  const indices: number[] = [];
  for (
    let offset = 1;
    offset < markers.length && indices.length < count;
    offset += 1
  ) {
    const index = (currentIndex + offset) % markers.length;
    if (!skip(markers[index])) indices.push(index);
  }
  return indices;
}

export function markerPreloadMatchesCustom(
  preload:
    | {
        markerId: string;
        sceneId: string;
        releaseId?: string | null;
      }
    | null
    | undefined,
  marker: IMarkerPreloadCandidateCustom
) {
  return (
    preload?.markerId === marker.id &&
    preload.sceneId === marker.sceneId &&
    preload.releaseId === marker.releaseId
  );
}
