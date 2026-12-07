import type { PointerDevicePreference } from './preferences';

export type WheelDevice = 'mouse' | 'trackpad';
export type NavigationModel = WheelDevice;
export type NavigationFeedback = 'zoom' | 'pan-y' | 'pan-x' | 'pan-free' | 'pan';

/**
 * Подпись справочника, если установленный редактор ещё не отдаёт describeCameraWheel.
 * Живое колесо считает сам редактор. Формула совпадает с его матрицей.
 */
export function describeNavigationWheel(input: {
  model: NavigationModel;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  deltaX: number;
  deltaY: number;
  pinch: boolean;
}): { action: 'zoom' | 'pan' | 'pan-x'; feedback: Exclude<NavigationFeedback, 'pan'> } {
  const accel = input.ctrlKey || input.metaKey || input.pinch;
  const action = accel || input.model === 'mouse' ? 'zoom' : input.shiftKey ? 'pan-x' : 'pan';
  if (action === 'zoom') return { action, feedback: 'zoom' };
  if (action === 'pan-x') return { action, feedback: 'pan-x' };
  if (Math.abs(input.deltaX) > 0.5 && Math.abs(input.deltaY) > 0.5) {
    return { action, feedback: 'pan-free' };
  }
  if (Math.abs(input.deltaX) > Math.abs(input.deltaY)) return { action, feedback: 'pan-x' };
  return { action, feedback: 'pan-y' };
}

export function navigationModel(
  preference: PointerDevicePreference,
  detected: WheelDevice,
): NavigationModel {
  return preference === 'auto' ? detected : preference;
}
