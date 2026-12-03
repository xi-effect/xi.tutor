export const BOARD_CAMERA_STORAGE_KEY = 'board.camera';

export const CAMERA_SCHEMA_VERSION = 1 as const;

export const CAMERA_SPEED_MIN = 0.25;
export const CAMERA_SPEED_MAX = 2;

export type CameraWheelBehavior = 'pan' | 'zoom';

export interface BoardCameraPreferences {
  schemaVersion: typeof CAMERA_SCHEMA_VERSION;
  wheelBehavior: CameraWheelBehavior;
  /** 1 = 100%. Диапазон 0.25–2. */
  zoomSpeed: number;
  panSpeed: number;
  updatedAt: number;
}

export function defaultCameraPreferences(now = 0): BoardCameraPreferences {
  return {
    schemaVersion: CAMERA_SCHEMA_VERSION,
    wheelBehavior: 'zoom',
    zoomSpeed: 1,
    panSpeed: 1,
    updatedAt: now,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clampCameraSpeed(value: unknown, fallback = 1): number {
  const number = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(number)) return fallback;
  return Math.min(CAMERA_SPEED_MAX, Math.max(CAMERA_SPEED_MIN, number));
}

export function parseCameraPreferences(value: unknown): BoardCameraPreferences {
  if (!isRecord(value)) return defaultCameraPreferences();
  const wheelBehavior = value.wheelBehavior === 'pan' ? 'pan' : 'zoom';
  return {
    schemaVersion: CAMERA_SCHEMA_VERSION,
    wheelBehavior,
    zoomSpeed: clampCameraSpeed(value.zoomSpeed),
    panSpeed: clampCameraSpeed(value.panSpeed),
    updatedAt:
      typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
  };
}

/** Более позднее updatedAt побеждает целиком: скорости и режим меняются вместе. */
export function mergeCameraPreferences(
  local: BoardCameraPreferences,
  server: BoardCameraPreferences,
): BoardCameraPreferences {
  return local.updatedAt >= server.updatedAt ? local : server;
}
