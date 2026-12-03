import { expandModifiers } from 'modules.shortcuts';
import type { PlatformId, ResolvedShortcut, ShortcutBinding } from 'modules.shortcuts';
import type { CameraWheelBehavior } from './preferences';

export type CameraWheelAction = 'zoom' | 'pan' | 'pan-x' | 'none';

export interface CameraWheelGesture {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  rawDeltaX: number;
  rawDeltaY: number;
}

const WHEEL_ACTIONS = {
  zoom: 'board.viewport.wheelZoom',
  pan: 'board.viewport.wheelPan',
  'pan-x': 'board.viewport.wheelPanX',
} as const;

export function wheelAxis(gesture: CameraWheelGesture): 'vertical' | 'horizontal' {
  return Math.abs(gesture.rawDeltaX) > Math.abs(gesture.rawDeltaY) ? 'horizontal' : 'vertical';
}

/**
 * Трекпад двигает обе оси сразу. Колесо мыши, в том числе дробное на macOS,
 * остаётся на одной оси — иначе масштаб превращается в сдвиг и точка под курсором уезжает.
 */
export function isLikelyTrackpadWheel(input: {
  deltaMode: number;
  deltaX: number;
  deltaY: number;
}): boolean {
  if (input.deltaMode !== 0) return false;
  const ax = Math.abs(input.deltaX);
  const ay = Math.abs(input.deltaY);
  if (ax === 0 && ay === 0) return false;
  return Math.min(ax, ay) >= 0.5;
}

function bindingMatches(
  binding: ShortcutBinding,
  gesture: CameraWheelGesture,
  axis: 'vertical' | 'horizontal',
  platform: PlatformId,
): boolean {
  if (binding.inputs.length !== 1 || binding.inputs[0]?.type !== 'wheel') return false;
  if (binding.inputs[0].axis !== axis) return false;
  const mods = expandModifiers(binding.modifiers, platform);
  return (
    mods.control === gesture.ctrlKey &&
    mods.meta === gesture.metaKey &&
    mods.alt === gesture.altKey &&
    mods.shift === gesture.shiftKey
  );
}

function bindingsFor(
  resolved: readonly ResolvedShortcut[],
  actionId: string,
): readonly ShortcutBinding[] {
  return resolved.find((item) => item.action.id === actionId)?.bindings ?? [];
}

/**
 * Назначение жеста колеса. Колесо без модификаторов принадлежит режиму,
 * если ни одно сохранённое сочетание его не забрало.
 */
export function decideBoardWheel(input: {
  mode: CameraWheelBehavior;
  gesture: CameraWheelGesture;
  resolved: readonly ResolvedShortcut[];
  platform: PlatformId;
  /** Выключенный реестр оставляет только режим обычного колеса. */
  enabled?: boolean;
}): CameraWheelAction {
  const axis = wheelAxis(input.gesture);
  const hits: Array<Exclude<CameraWheelAction, 'none'>> = [];
  if (input.enabled !== false) {
    const actions = ['zoom', 'pan', 'pan-x'] as const;
    for (const action of actions) {
      const bindings = bindingsFor(input.resolved, WHEEL_ACTIONS[action]);
      if (
        bindings.some((binding) => bindingMatches(binding, input.gesture, axis, input.platform))
      ) {
        hits.push(action);
      }
    }
  }
  if (hits.length > 1) return 'none';
  if (hits.length === 1) return hits[0] ?? 'none';
  const plain =
    !input.gesture.ctrlKey &&
    !input.gesture.metaKey &&
    !input.gesture.altKey &&
    !input.gesture.shiftKey;
  if (plain && axis === 'vertical') return input.mode === 'zoom' ? 'zoom' : 'pan';
  return 'none';
}

/** Сочетание без модификаторов на вертикальном колесе перекрывает режим. */
export function bareWheelOwner(resolved: readonly ResolvedShortcut[]): ResolvedShortcut | null {
  for (const item of resolved) {
    const owns = item.bindings.some(
      (binding) =>
        binding.modifiers.length === 0 &&
        binding.inputs.length === 1 &&
        binding.inputs[0]?.type === 'wheel' &&
        binding.inputs[0].axis === 'vertical',
    );
    if (owns) return item;
  }
  return null;
}

export function panButtonFromResolved(resolved: readonly ResolvedShortcut[]): number | null {
  const pan = resolved.find((item) => item.action.id === 'board.viewport.pan');
  if (!pan || pan.source === 'disabled' || pan.bindings.length === 0) return null;
  for (const binding of pan.bindings) {
    const mouse = binding.inputs.find((input) => input.type === 'mouse');
    if (!mouse || mouse.type !== 'mouse') continue;
    if (mouse.button === 0 || mouse.button === 2 || mouse.button === 5) continue;
    return mouse.button;
  }
  return null;
}

export interface CameraPoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Та же формула, что у tldraw: масштаб относительно точки экрана, без анимации.
 * Возвращает null, если результат неконечный.
 */
export function nextCamera(input: {
  camera: CameraPoint;
  screen: { x: number; y: number };
  delta: { x: number; y: number; z: number };
  action: Exclude<CameraWheelAction, 'none'>;
  zoomSpeed: number;
  panSpeed: number;
  invertZoom: boolean;
}): CameraPoint | null {
  const { camera, screen, delta, action, zoomSpeed, panSpeed, invertZoom } = input;
  if (action === 'zoom') {
    let step = delta.z;
    if (Math.abs(step) < 1e-8) {
      step = Math.abs(delta.y) > 10 ? (10 * Math.sign(delta.y)) / 100 : delta.y / 100;
    }
    const finalDelta = invertZoom ? -step : step;
    const zoom = camera.z + finalDelta * zoomSpeed * camera.z;
    if (!Number.isFinite(zoom) || zoom === 0) return null;
    const x = camera.x + screen.x / zoom - screen.x / camera.z;
    const y = camera.y + screen.y / zoom - screen.y / camera.z;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x, y, z: zoom };
  }
  let dx = delta.x;
  let dy = delta.y;
  if (action === 'pan-x' && Math.abs(dx) < Math.abs(dy)) {
    dx = dy;
    dy = 0;
  }
  const x = camera.x + (dx * panSpeed) / camera.z;
  const y = camera.y + (dy * panSpeed) / camera.z;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y, z: camera.z };
}
