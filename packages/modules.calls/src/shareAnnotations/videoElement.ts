import { useEffect, useState } from 'react';
import { CALL_OVERLAY_CHANGE_EVENT, electronCallOverlayDocument } from 'common.platform';
import { containBox, type ContainBox } from './drawAnnotations';

function documentsToSearch(): Document[] {
  const overlay = electronCallOverlayDocument();
  return overlay && overlay !== document ? [document, overlay] : [document];
}

/**
 * Screen-share tiles live in `@xipkg/calls-ui`, so overlays are attached
 * imperatively to the `<video>` element that carries the matching track.
 * A track can be mounted more than once (thumbnail plus the main tile, or the
 * always-on-top call window); the largest visible picture is the one on screen.
 */
export function findVideoElement(
  mediaStreamTrackId: string,
  roots: Document[] = documentsToSearch(),
): HTMLVideoElement | null {
  let best: HTMLVideoElement | null = null;
  let bestPriority = -1;
  let bestArea = 0;
  for (const root of roots) {
    const fullscreen = root.fullscreenElement;
    for (const video of root.querySelectorAll('video')) {
      const stream = video.srcObject;
      if (!stream || !('getVideoTracks' in stream)) continue;
      if (!stream.getVideoTracks().some((track) => track.id === mediaStreamTrackId)) continue;
      if (video.closest('[inert]') || (fullscreen && !fullscreen.contains(video))) continue;
      if (video.checkVisibility?.({ visibilityProperty: true }) === false) continue;
      if (!video.videoWidth || !video.videoHeight) continue;
      const bounds = video.getBoundingClientRect();
      const area = bounds.width * bounds.height;
      const priority = fullscreen || video.closest('.screen-share-stage') ? 1 : 0;
      if (area > 0 && (priority > bestPriority || (priority === bestPriority && area > bestArea))) {
        best = video;
        bestArea = area;
        bestPriority = priority;
      }
    }
  }
  return best;
}

export function videoLayerContainer(video: HTMLVideoElement): HTMLElement {
  const doc = video.ownerDocument;
  const fullscreen = doc.fullscreenElement;
  const stage = video.closest<HTMLElement>('.screen-share-stage');
  if (stage && (!fullscreen || fullscreen.contains(stage))) return stage;
  if (fullscreen !== video && fullscreen?.contains(video)) return fullscreen as HTMLElement;
  return doc.body;
}

type VideoTarget = { video: HTMLVideoElement; container: HTMLElement };

export function useVideoTarget(mediaStreamTrackId: string | undefined): VideoTarget | null {
  const [target, setTarget] = useState<VideoTarget | null>(null);

  useEffect(() => {
    if (!mediaStreamTrackId) {
      setTarget(null);
      return;
    }
    // The tile can remount on layout changes (grid <-> focus, pin, carousel),
    // so the element is re-resolved instead of being captured once.
    const resolve = () => {
      const video = findVideoElement(mediaStreamTrackId);
      const container = video && videoLayerContainer(video);
      setTarget((previous) => {
        if (!video || !container) return null;
        return previous?.video === video && previous.container === container
          ? previous
          : { video, container };
      });
    };
    const observers = new Map<Document, MutationObserver>();
    const forget = (root: Document) => {
      observers.get(root)?.disconnect();
      observers.delete(root);
      root.removeEventListener('fullscreenchange', resolve);
      root.defaultView?.removeEventListener('resize', resolve);
    };
    const scan = () => {
      const roots = documentsToSearch();
      for (const root of observers.keys()) if (!roots.includes(root)) forget(root);
      for (const root of roots) {
        if (observers.has(root)) continue;
        const observer = new MutationObserver(resolve);
        observers.set(root, observer);
        observer.observe(root.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['inert'],
        });
        root.addEventListener('fullscreenchange', resolve);
        root.defaultView?.addEventListener('resize', resolve);
      }
      resolve();
    };
    scan();
    window.addEventListener(CALL_OVERLAY_CHANGE_EVENT, scan);
    const interval = window.setInterval(scan, 500);
    return () => {
      for (const root of observers.keys()) forget(root);
      window.removeEventListener(CALL_OVERLAY_CHANGE_EVENT, scan);
      window.clearInterval(interval);
    };
  }, [mediaStreamTrackId]);

  return target;
}

export function useVideoElement(mediaStreamTrackId: string | undefined): HTMLVideoElement | null {
  return useVideoTarget(mediaStreamTrackId)?.video ?? null;
}

function sameBox(a: ContainBox | null, b: ContainBox): boolean {
  return (
    a !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height
  );
}

/** Area of the element actually covered by the frame (`object-fit: contain`). */
export function useVideoContentBox(video: HTMLVideoElement): ContainBox | null {
  const [box, setBox] = useState<ContainBox | null>(null);

  useEffect(() => {
    const update = () => {
      const width = video.clientWidth;
      const height = video.clientHeight;
      if (width === 0 || height === 0) return;
      const next = containBox(width, height, video.videoWidth, video.videoHeight);
      setBox((current) => (sameBox(current, next) ? current : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(video);
    // Intrinsic size only becomes known once the first frames arrive, and it
    // changes whenever the sharer switches monitors or LiveKit re-encodes.
    video.addEventListener('loadedmetadata', update);
    video.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      video.removeEventListener('loadedmetadata', update);
      video.removeEventListener('resize', update);
    };
  }, [video]);

  return box;
}
