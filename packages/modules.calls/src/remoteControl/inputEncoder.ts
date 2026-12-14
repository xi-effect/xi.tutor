/**
 * Turns the pointer and wheel activity of the controller into remote input.
 *
 * Pointer moves and scrolling are coalesced into at most one event per frame,
 * so a slow connection thins the stream out instead of queueing stale
 * positions. Presses and releases are sent at once, each with its own
 * position. No DOM here: the capture layer feeds it normalized points.
 */

import type {
  RemoteInput,
  RemoteModifiers,
  RemoteMouseButton,
  RemoteOrigin,
} from 'common.platform';

export type NormalizedPoint = { x: number; y: number };

export const NO_MODIFIERS: RemoteModifiers = {
  shift: false,
  ctrl: false,
  alt: false,
  meta: false,
};

/** A second press this soon and this close continues a double click. */
const MULTI_CLICK_MS = 500;
const MULTI_CLICK_DISTANCE = 0.004;
const MAX_CLICKS = 3;

export class InputEncoder {
  private readonly pressed = new Set<RemoteMouseButton>();
  private last: NormalizedPoint = { x: 0.5, y: 0.5 };
  private move: NormalizedPoint | null = null;
  private wheelX = 0;
  private wheelY = 0;
  private wheelMods = NO_MODIFIERS;
  private click: { button: RemoteMouseButton; at: number; point: NormalizedPoint; count: number } =
    { button: 'left', at: Number.NEGATIVE_INFINITY, point: this.last, count: 0 };

  constructor(
    private readonly emit: (input: RemoteInput) => void,
    private readonly origin: RemoteOrigin,
  ) {}

  hasPressed(): boolean {
    return this.pressed.size > 0;
  }

  /** There is a coalesced move or scroll waiting for the next frame. */
  hasPending(): boolean {
    return this.move !== null || Math.round(this.wheelX) !== 0 || Math.round(this.wheelY) !== 0;
  }

  pointerMove(point: NormalizedPoint): void {
    this.last = point;
    this.move = point;
  }

  pointerDown(
    button: RemoteMouseButton,
    point: NormalizedPoint,
    mods: RemoteModifiers,
    time: number,
  ): void {
    if (this.pressed.has(button)) return;
    this.pressed.add(button);

    const { click } = this;
    const continues =
      click.button === button &&
      time - click.at <= MULTI_CLICK_MS &&
      Math.abs(point.x - click.point.x) <= MULTI_CLICK_DISTANCE &&
      Math.abs(point.y - click.point.y) <= MULTI_CLICK_DISTANCE;
    const count = continues ? (click.count % MAX_CLICKS) + 1 : 1;
    this.click = { button, at: time, point, count };

    this.button(button, true, point, mods);
  }

  pointerUp(button: RemoteMouseButton, point: NormalizedPoint, mods: RemoteModifiers): void {
    if (!this.pressed.delete(button)) return;
    this.button(button, false, point, mods);
  }

  private button(
    button: RemoteMouseButton,
    down: boolean,
    point: NormalizedPoint,
    mods: RemoteModifiers,
  ): void {
    // The button event carries its own position; an older move must not follow it.
    this.move = null;
    this.last = point;
    this.emit({
      type: 'button',
      x: point.x,
      y: point.y,
      button,
      down,
      clicks: this.click.button === button ? this.click.count : 1,
      mods,
      origin: this.origin,
    });
  }

  /** Deltas in CSS pixels, positive down and to the right. */
  wheel(dx: number, dy: number, mods: RemoteModifiers): void {
    this.wheelX += dx;
    this.wheelY += dy;
    this.wheelMods = mods;
  }

  /** Key presses and typed text are never coalesced or dropped. */
  key(input: Extract<RemoteInput, { type: 'key' | 'text' }>): void {
    this.emit(input);
  }

  /** Sends what was coalesced since the last frame. */
  flush(): void {
    if (this.move) {
      this.emit({ type: 'move', x: this.move.x, y: this.move.y });
      this.move = null;
    }
    const dx = Math.round(this.wheelX);
    const dy = Math.round(this.wheelY);
    if (dx !== 0 || dy !== 0) {
      this.emit({ type: 'wheel', dx, dy, mods: this.wheelMods, origin: this.origin });
      // Sub-pixel remainders of a trackpad add up to whole pixels later.
      this.wheelX -= dx;
      this.wheelY -= dy;
    }
  }

  /** Lifts everything the controller holds: focus loss, end of control, a lost connection. */
  releaseAll(): void {
    for (const button of [...this.pressed]) {
      this.pressed.delete(button);
      this.button(button, false, this.last, NO_MODIFIERS);
    }
    this.move = null;
    this.wheelX = 0;
    this.wheelY = 0;
  }
}
