import { useSyncExternalStore } from 'react';
import type { PointerDevicePreference } from './preferences';
import type { WheelDevice } from './decideWheel';
import {
  getCameraPreferences,
  getDetectedPointerDevice,
  subscribeCameraPreferences,
  subscribeDetectedPointerDevice,
  updateCameraPreferences,
} from './runtime';

export const POINTER_DEVICE_OPTIONS = ['auto', 'mouse', 'trackpad'] as const;

export function usePointerDevice() {
  const preferences = useSyncExternalStore(
    subscribeCameraPreferences,
    getCameraPreferences,
    getCameraPreferences,
  );
  const detected = useSyncExternalStore(
    subscribeDetectedPointerDevice,
    getDetectedPointerDevice,
    getDetectedPointerDevice,
  );

  return {
    preference: preferences.pointerDevice,
    detected,
    setPreference: (pointerDevice: PointerDevicePreference) => {
      updateCameraPreferences({ pointerDevice });
    },
  };
}

export function detectedPointerKey(detected: WheelDevice | null): string {
  return detected ? 'pointerDevice.current' : 'pointerDevice.currentUnknown';
}
