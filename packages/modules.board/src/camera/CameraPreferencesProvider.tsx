import { useEffect, useRef, type ReactNode } from 'react';
import {
  getCurrentUserStorageItem,
  putCurrentUserStorageItem,
  useCurrentUser,
  type JsonValue,
} from 'common.services';
import {
  BOARD_CAMERA_STORAGE_KEY,
  mergeCameraPreferences,
  parseCameraPreferences,
  type BoardCameraPreferences,
} from './preferences';
import {
  getCameraPreferences,
  replaceCameraPreferences,
  subscribeCameraPreferences,
} from './runtime';

const CHANNEL = 'sovlium-board-camera';

function cacheKey(userId: number): string {
  return `sovlium.board-camera.${userId}`;
}

function readCache(userId: number): BoardCameraPreferences | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(cacheKey(userId));
    if (!raw) return null;
    return parseCameraPreferences(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeCache(userId: number, document: BoardCameraPreferences): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(document));
  } catch {
    // Кэш необязателен: при ошибке остаются память и сервер.
  }
}

function toJson(document: BoardCameraPreferences): JsonValue {
  return JSON.parse(JSON.stringify(document)) as JsonValue;
}

export function CameraPreferencesProvider({ children }: { children: ReactNode }) {
  const { data: user } = useCurrentUser();
  const userId = typeof user?.id === 'number' ? user.id : null;
  useCameraPersistence(userId);
  return children;
}

function useCameraPersistence(userId: number | null): void {
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const writtenRef = useRef('');
  const applyingRef = useRef(false);

  useEffect(() => {
    if (userId === null) return;
    const cached = readCache(userId);
    if (cached) {
      applyingRef.current = true;
      replaceCameraPreferences(cached);
      writtenRef.current = JSON.stringify(getCameraPreferences());
      applyingRef.current = false;
    }

    let cancelled = false;
    const apply = (document: BoardCameraPreferences) => {
      if (cancelled || userIdRef.current !== userId) return;
      applyingRef.current = true;
      replaceCameraPreferences(document);
      writtenRef.current = JSON.stringify(getCameraPreferences());
      writeCache(userId, getCameraPreferences());
      applyingRef.current = false;
    };

    void (async () => {
      try {
        const raw = await getCurrentUserStorageItem(BOARD_CAMERA_STORAGE_KEY);
        if (cancelled || userIdRef.current !== userId) return;
        const server = raw ? parseCameraPreferences(raw) : parseCameraPreferences(null);
        apply(mergeCameraPreferences(getCameraPreferences(), server));
      } catch {
        // Остаётся локальный кэш.
      }
    })();

    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
    channel?.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as { userId?: number; document?: unknown } | null;
      if (!data || data.userId !== userId) return;
      apply(mergeCameraPreferences(getCameraPreferences(), parseCameraPreferences(data.document)));
    });

    const onFocus = () => {
      void getCurrentUserStorageItem(BOARD_CAMERA_STORAGE_KEY)
        .then((raw) => {
          if (cancelled || userIdRef.current !== userId || !raw) return;
          const server = parseCameraPreferences(raw);
          if (server.updatedAt > getCameraPreferences().updatedAt) {
            apply(mergeCameraPreferences(getCameraPreferences(), server));
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      channel?.close();
      window.removeEventListener('focus', onFocus);
    };
  }, [userId]);

  useEffect(() => {
    if (userId === null) return;
    let timer = 0;
    const unsubscribe = subscribeCameraPreferences(() => {
      if (applyingRef.current) return;
      const snapshot = getCameraPreferences();
      writeCache(userId, snapshot);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void saveDocument(userId, snapshot, userIdRef, writtenRef);
      }, 400);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, [userId]);
}

async function saveDocument(
  userId: number,
  snapshot: BoardCameraPreferences,
  userIdRef: { current: number | null },
  writtenRef: { current: string },
): Promise<void> {
  const serialized = JSON.stringify(snapshot);
  if (serialized === writtenRef.current) return;
  try {
    const raw = await getCurrentUserStorageItem(BOARD_CAMERA_STORAGE_KEY);
    if (userIdRef.current !== userId) return;
    const server = raw ? parseCameraPreferences(raw) : parseCameraPreferences(null);
    const merged = mergeCameraPreferences(snapshot, server);
    const saved = await putCurrentUserStorageItem(BOARD_CAMERA_STORAGE_KEY, toJson(merged));
    if (userIdRef.current !== userId) return;
    const document = parseCameraPreferences(saved);
    writtenRef.current = JSON.stringify(document);
    writeCache(userId, document);
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL);
      channel.postMessage({ userId, document });
      channel.close();
    }
  } catch {
    // Следующее изменение повторит запись.
  }
}
