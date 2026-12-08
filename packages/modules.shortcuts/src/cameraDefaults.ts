import { mouseBinding, wheelBinding } from './binding';
import type { ShortcutBinding } from './types';

export type CameraWheelMode = 'pan' | 'zoom';

let cameraWheelMode: CameraWheelMode = 'zoom';

/** Режим колеса меняет только стандартные жесты. Сохранённые сочетания не трогает. */
export function storeCameraWheelMode(mode: CameraWheelMode): boolean {
  if (cameraWheelMode === mode) return false;
  cameraWheelMode = mode;
  return true;
}

export function getCameraWheelMode(): CameraWheelMode {
  return cameraWheelMode;
}

/**
 * Стандартные непрерывные жесты камеры.
 * Колесо без модификаторов принадлежит режиму и сюда не входит.
 */
export function dynamicCameraBindings(
  mode: CameraWheelMode = cameraWheelMode,
): Record<string, ShortcutBinding[]> {
  const vertical = (...modifiers: ShortcutBinding['modifiers']) =>
    wheelBinding('vertical', modifiers);
  return {
    // Ctrl или ⌘ и колесо всегда масштабируют. Голое колесо принадлежит режиму доски.
    'board.viewport.wheelZoom': [vertical('Primary')],
    'board.viewport.wheelPan': [],
    'board.viewport.wheelPanX':
      mode === 'pan' ? [vertical('Shift'), wheelBinding('horizontal')] : [],
    'board.viewport.pan': [mouseBinding(1)],
  };
}
