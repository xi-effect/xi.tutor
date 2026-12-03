import { detectPlatform } from 'modules.shortcuts';

const MAX_ZOOM_STEP = 10;

/** Совпадает с normalizeWheel в ibodr: знак и перенос Shift → горизонталь вне macOS. */
export function normalizeBoardWheel(event: {
  deltaX: number;
  deltaY: number;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}): { x: number; y: number; z: number } {
  let deltaX = Number.isFinite(event.deltaX) ? event.deltaX : 0;
  let deltaY = Number.isFinite(event.deltaY) ? event.deltaY : 0;
  let deltaZ = 0;
  if (event.ctrlKey || event.altKey || event.metaKey) {
    deltaZ = (Math.abs(deltaY) > MAX_ZOOM_STEP ? MAX_ZOOM_STEP * Math.sign(deltaY) : deltaY) / 100;
  } else if (event.shiftKey && detectPlatform() !== 'macos') {
    deltaX = deltaY;
    deltaY = 0;
  }
  return { x: -deltaX, y: -deltaY, z: -deltaZ };
}
