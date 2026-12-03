import { setCameraWheelMode } from 'modules.shortcuts';
import {
  defaultCameraPreferences,
  parseCameraPreferences,
  type BoardCameraPreferences,
  type CameraWheelBehavior,
} from './preferences';

const listeners = new Set<() => void>();

let preferences = defaultCameraPreferences();
let revision = 0;

function emit(): void {
  revision += 1;
  setCameraWheelMode(preferences.wheelBehavior);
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
  patch: Partial<Pick<BoardCameraPreferences, 'wheelBehavior' | 'zoomSpeed' | 'panSpeed'>>,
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
