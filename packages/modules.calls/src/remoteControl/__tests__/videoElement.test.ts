import { describe, expect, it, vi } from 'vitest';
import { findVideoElement, videoLayerContainer } from '../../shareAnnotations/videoElement';

vi.mock('common.platform', () => ({
  CALL_OVERLAY_CHANGE_EVENT: 'overlaychange',
  electronCallOverlayDocument: () => null,
}));

function layout() {
  const stage = {};
  const root = {
    body: {},
    fullscreenElement: null as { contains(node: unknown): boolean } | null,
    querySelectorAll: () => videos,
  };
  function tile(width: number, staged = false) {
    return {
      ownerDocument: root,
      videoWidth: 1920,
      videoHeight: 1080,
      srcObject: { getVideoTracks: () => [{ id: 'screen' }] },
      getBoundingClientRect: () => ({ width, height: width }),
      checkVisibility: () => true,
      closest: (selector: string) => (selector === '.screen-share-stage' && staged ? stage : null),
    } as unknown as HTMLVideoElement;
  }
  const videos: HTMLVideoElement[] = [];
  const select = () => findVideoElement('screen', [root as unknown as Document]);
  return { root, stage, videos, tile, select };
}

describe('screen share input surface', () => {
  it('moves into the modal stage even when an underlying grid tile is larger', () => {
    const { root, stage, videos, tile, select } = layout();
    const grid = tile(900);
    const expanded = tile(800, true);
    videos.push(grid);
    expect(select()).toBe(grid);
    videos.push(expanded);
    expect(select()).toBe(expanded);
    expect(videoLayerContainer(expanded)).toBe(stage);
    videos.pop();
    expect(select()).toBe(grid);
    expect(videoLayerContainer(grid)).toBe(root.body);
    videos.pop();
    expect(select()).toBeNull();
  });

  it('prefers the browser fullscreen subtree and rebinds to its replacement video', () => {
    const { root, videos, tile, select } = layout();
    const old = tile(1000);
    const replacement = tile(700);
    videos.push(old, replacement);
    root.fullscreenElement = { contains: (node) => node === replacement };
    expect(select()).toBe(replacement);
    expect(videoLayerContainer(replacement)).toBe(root.fullscreenElement);
    root.fullscreenElement = null;
    expect(select()).toBe(old);
  });
});
