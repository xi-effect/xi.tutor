export const BOARD_CAMERA_STORAGE_KEY = 'board.camera';

export const CAMERA_SCHEMA_VERSION = 1 as const;

export const CAMERA_SPEED_MIN = 0.25;
export const CAMERA_SPEED_MAX = 2;

export type CameraWheelBehavior = 'pan' | 'zoom';

/** Как в Miro: авто смотрит на жест, мышь масштабирует, трекпад двигает доску. */
export type PointerDevicePreference = 'auto' | 'mouse' | 'trackpad';

export interface BoardCameraPreferences {
  schemaVersion: typeof CAMERA_SCHEMA_VERSION;
  /** Оставлено для старых записей. Жест колеса теперь задаёт pointerDevice. */
  wheelBehavior: CameraWheelBehavior;
  pointerDevice: PointerDevicePreference;
  /** 1 = 100%. Диапазон 0.25–2. */
  zoomSpeed: number;
  panSpeed: number;
  updatedAt: number;
}

export function defaultCameraPreferences(now = 0): BoardCameraPreferences {
  return {
    schemaVersion: CAMERA_SCHEMA_VERSION,
    wheelBehavior: 'zoom',
    pointerDevice: 'auto',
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
  const pointerDevice: PointerDevicePreference =
    value.pointerDevice === 'mouse' || value.pointerDevice === 'trackpad'
      ? value.pointerDevice
      : 'auto';
  return {
    schemaVersion: CAMERA_SCHEMA_VERSION,
    wheelBehavior,
    pointerDevice,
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

/**
 * На этом устройстве локальная запись важнее аккаунта:
 * мышь и тачпад часто стоят на разных компьютерах.
 * Сервер только заполняет первое открытие, если локальной записи ещё нет.
 */
export function chooseCameraPreferences(input: {
  cached: BoardCameraPreferences | null;
  server: BoardCameraPreferences | null;
}): BoardCameraPreferences {
  if (input.cached) return input.cached;
  if (input.server) return input.server;
  return defaultCameraPreferences();
}
