/**
 * Where the shared screen actually is inside its `<video>` element.
 *
 * The element is usually larger than the picture (letterboxing) or smaller
 * (`object-fit: cover`), so a pointer position is only meaningful relative to
 * the picture itself. Rectangles are in viewport pixels, as returned by
 * `getBoundingClientRect`, which already accounts for zoom and transforms.
 */

export type Rect = { left: number; top: number; width: number; height: number };
export type ObjectFit = 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';

const OBJECT_FITS: readonly ObjectFit[] = ['contain', 'cover', 'fill', 'none', 'scale-down'];

/** `object-fit` of a `<video>` defaults to `contain`. */
export function parseObjectFit(value: string | null | undefined): ObjectFit {
  return OBJECT_FITS.find((fit) => fit === value) ?? 'contain';
}

/**
 * The picture of a `videoWidth`×`videoHeight` frame laid out in `element`
 * (centered, as with the default `object-position`). It can be larger than the
 * element when the frame is cropped. `null` until the frame size is known.
 */
export function videoContentRect(
  element: Rect,
  videoWidth: number,
  videoHeight: number,
  fit: ObjectFit,
): Rect | null {
  if (!(videoWidth > 0) || !(videoHeight > 0)) return null;
  if (!(element.width > 0) || !(element.height > 0)) return null;
  if (fit === 'fill') return { ...element };

  const contain = Math.min(element.width / videoWidth, element.height / videoHeight);
  let scale = contain;
  if (fit === 'cover') scale = Math.max(element.width / videoWidth, element.height / videoHeight);
  else if (fit === 'none') scale = 1;
  else if (fit === 'scale-down') scale = Math.min(1, contain);

  const width = videoWidth * scale;
  const height = videoHeight * scale;
  return {
    left: element.left + (element.width - width) / 2,
    top: element.top + (element.height - height) / 2,
    width,
    height,
  };
}

/** The part of the picture that is on screen: the picture clipped by its element. */
export function visibleRect(content: Rect, element: Rect): Rect {
  const left = Math.max(content.left, element.left);
  const top = Math.max(content.top, element.top);
  const right = Math.min(content.left + content.width, element.left + element.width);
  const bottom = Math.min(content.top + content.height, element.top + element.height);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * A viewport position as 0..1 across the picture. A drag that leaves the
 * picture is clamped to its edge, so the pointer never escapes the shared display.
 */
export function normalizePoint(
  clientX: number,
  clientY: number,
  content: Rect,
): { x: number; y: number } {
  return {
    x: clamp01((clientX - content.left) / content.width),
    y: clamp01((clientY - content.top) / content.height),
  };
}
