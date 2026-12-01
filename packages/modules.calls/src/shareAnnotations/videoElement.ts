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
function carriesTrack(video: HTMLVideoElement, mediaStreamTrackId: string): boolean {
  const stream = video.srcObject;
  return (
    stream instanceof MediaStream &&
    stream.getVideoTracks().some((track) => track.id === mediaStreamTrackId)
  );
}

function findVideoElement(mediaStreamTrackId: string): HTMLVideoElement | null {
  let best: HTMLVideoElement | null = null;
  let bestArea = -1;
  for (const root of documentsToSearch()) {
    for (const video of root.querySelectorAll('video')) {
      if (!carriesTrack(video, mediaStreamTrackId)) continue;
      const area = Math.max(0, video.clientWidth) * Math.max(0, video.clientHeight);
      if (area > bestArea) {
        best = video;
        bestArea = area;
      }
    }
  }
  return best;
}

export function useVideoElement(mediaStreamTrackId: string | undefined): HTMLVideoElement | null {
  const [element, setElement] = useState<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!mediaStreamTrackId) {
      setElement(null);
      return;
    }
    // The tile can remount on layout changes (grid <-> focus, pin, carousel),
    // so the element is re-resolved instead of being captured once.
    const resolve = () => {
      setElement((current) => {
        const next = findVideoElement(mediaStreamTrackId);
        if (next) return next === current ? current : next;
        // A layout switch unmounts the tile a moment before the new one mounts.
        if (current && carriesTrack(current, mediaStreamTrackId)) return current;
        return null;
      });
    };
    const observed = new Set<Document>();
    const observer = new MutationObserver(resolve);
    const observe = (root: Document) => {
      if (observed.has(root)) return;
      observed.add(root);
      observer.observe(root.documentElement, { childList: true, subtree: true });
      root.addEventListener('fullscreenchange', resolve);
      root.defaultView?.addEventListener('resize', resolve);
    };
    const scan = () => {
      for (const root of documentsToSearch()) observe(root);
      resolve();
    };
    scan();
    window.addEventListener(CALL_OVERLAY_CHANGE_EVENT, scan);
    const interval = window.setInterval(scan, 500);
    return () => {
      observer.disconnect();
      for (const root of observed) {
        root.removeEventListener('fullscreenchange', resolve);
        root.defaultView?.removeEventListener('resize', resolve);
      }
      window.removeEventListener(CALL_OVERLAY_CHANGE_EVENT, scan);
      window.clearInterval(interval);
    };
  }, [mediaStreamTrackId]);

  return element;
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
