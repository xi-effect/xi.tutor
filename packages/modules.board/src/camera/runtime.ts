import { setCameraWheelMode } from 'modules.shortcuts';
import type { WheelDevice } from './decideWheel';
import {
  defaultCameraPreferences,
  parseCameraPreferences,
  type BoardCameraPreferences,
  type CameraWheelBehavior,
  type PointerDevicePreference,
} from './preferences';

const listeners = new Set<() => void>();

let preferences = defaultCameraPreferences();
let revision = 0;

function emit(): void {
  revision += 1;
  // В режиме тачпада Shift и горизонтальное колесо — стандартные сочетания перемещения.
  // В «Авто» и «Мышь» обычное колесо масштабирует, Ctrl или ⌘ тоже.
  setCameraWheelMode(preferences.pointerDevice === 'trackpad' ? 'pan' : 'zoom');
  listeners.forEach((listener) => listener());
}

export function subscribeCameraPreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCameraPreferencesRevision(): number {
  return revision;
}

export function getCameraPreferences(): BoardCameraPreferences {
  return preferences;
}

export function replaceCameraPreferences(next: BoardCameraPreferences): void {
  preferences = parseCameraPreferences(next);
  emit();
}

export function updateCameraPreferences(
  patch: Partial<
    Pick<BoardCameraPreferences, 'wheelBehavior' | 'pointerDevice' | 'zoomSpeed' | 'panSpeed'>
  >,
): BoardCameraPreferences {
  const next = parseCameraPreferences({
    ...preferences,
    ...patch,
    updatedAt: Date.now(),
  });
  preferences = next;
  emit();
  return next;
}

export function resetCameraPreferences(): BoardCameraPreferences {
  const next = defaultCameraPreferences(Date.now());
  preferences = next;
  emit();
  return next;
}

export function isCameraWheelBehavior(value: string): value is CameraWheelBehavior {
  return value === 'pan' || value === 'zoom';
}

export function isPointerDevicePreference(value: string): value is PointerDevicePreference {
  return value === 'auto' || value === 'mouse' || value === 'trackpad';
}

const detectedListeners = new Set<() => void>();
let detectedPointerDevice: WheelDevice | null = null;

export function getDetectedPointerDevice(): WheelDevice | null {
  return detectedPointerDevice;
}

export function subscribeDetectedPointerDevice(listener: () => void): () => void {
  detectedListeners.add(listener);
  return () => detectedListeners.delete(listener);
}

/** Запоминает устройство последнего жеста, чтобы в «Авто» показать «Сейчас: …». */
export function noteDetectedPointerDevice(device: WheelDevice): void {
  if (detectedPointerDevice === device) return;
  detectedPointerDevice = device;
  detectedListeners.forEach((listener) => listener());
}
