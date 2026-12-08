import { useEffect, useRef, type ReactNode } from 'react';
import {
  getCurrentUserStorageItem,
  putCurrentUserStorageItem,
  type JsonValue,
} from 'common.services';
import { useCurrentUser } from 'common.services';
import {
  getShortcutSettings,
  installShortcutInput,
  replaceShortcutSettings,
  setSaveStatus,
  subscribeShortcuts,
} from '../runtime';
import { SHORTCUT_STORAGE_KEY, type ShortcutSettingsDocument } from '../types';
import { defaultShortcutSettings, mergeShortcutSettings, parseShortcutSettings } from '../settings';

const CHANNEL = 'sovlium-shortcuts';

function cacheKey(userId: number): string {
  return `sovlium.shortcuts.${userId}`;
}

function readCache(userId: number): ShortcutSettingsDocument | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(cacheKey(userId));
    if (!raw) return null;
    return parseShortcutSettings(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeCache(userId: number, document: ShortcutSettingsDocument): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(document));
  } catch {
    // Кэш необязателен: при ошибке остаётся память и сервер.
  }
}

function toJson(document: ShortcutSettingsDocument): JsonValue {
  return JSON.parse(JSON.stringify(document)) as JsonValue;
}

export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const { data: user } = useCurrentUser();
  const userId = typeof user?.id === 'number' ? user.id : null;
  useShortcutPersistence(userId);

  useEffect(() => installShortcutInput(), []);

  return children;
}

function useShortcutPersistence(userId: number | null): void {
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const writtenRef = useRef('');
  const applyingRef = useRef(false);

  useEffect(() => {
    if (userId === null) {
      applyingRef.current = true;
      replaceShortcutSettings(defaultShortcutSettings());
      applyingRef.current = false;
      writtenRef.current = '';
      setSaveStatus('idle');
      return;
    }

    const cached = readCache(userId) ?? defaultShortcutSettings();
    applyingRef.current = true;
    replaceShortcutSettings(cached);
    writtenRef.current = JSON.stringify(cached);
    applyingRef.current = false;

    let cancelled = false;
    const apply = (document: ShortcutSettingsDocument) => {
      if (cancelled || userIdRef.current !== userId) return;
      applyingRef.current = true;
      replaceShortcutSettings(document);
      writtenRef.current = JSON.stringify(document);
      writeCache(userId, document);
      applyingRef.current = false;
    };

    void (async () => {
      try {
        const raw = await getCurrentUserStorageItem(SHORTCUT_STORAGE_KEY);
        if (cancelled || userIdRef.current !== userId) return;
        const server = raw ? parseShortcutSettings(raw) : defaultShortcutSettings();
        apply(mergeShortcutSettings(getShortcutSettings(), server));
        setSaveStatus('idle');
      } catch {
        if (!cancelled) setSaveStatus(readCache(userId) ? 'idle' : 'error');
      }
    })();

    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
    channel?.addEventListener('message', (event: MessageEvent) => {
      const data = event.data as { userId?: number; document?: unknown } | null;
      if (!data || data.userId !== userId) return;
      const remote = parseShortcutSettings(data.document);
      const merged = mergeShortcutSettings(getShortcutSettings(), remote);
      apply(merged);
    });

    const onFocus = () => {
      void getCurrentUserStorageItem(SHORTCUT_STORAGE_KEY)
        .then((raw) => {
          if (cancelled || userIdRef.current !== userId || !raw) return;
          const server = parseShortcutSettings(raw);
          if (server.updatedAt > getShortcutSettings().updatedAt) {
            apply(mergeShortcutSettings(getShortcutSettings(), server));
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
    const unsubscribe = subscribeShortcuts(() => {
      if (applyingRef.current) return;
      const snapshot = getShortcutSettings();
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
  snapshot: ShortcutSettingsDocument,
  userIdRef: { current: number | null },
  writtenRef: { current: string },
): Promise<void> {
  const serialized = JSON.stringify(snapshot);
  if (serialized === writtenRef.current) return;
  setSaveStatus('saving');
  try {
    const raw = await getCurrentUserStorageItem(SHORTCUT_STORAGE_KEY);
    if (userIdRef.current !== userId) return;
    const server = raw ? parseShortcutSettings(raw) : defaultShortcutSettings();
    const merged = mergeShortcutSettings(snapshot, server);
    const saved = await putCurrentUserStorageItem(SHORTCUT_STORAGE_KEY, toJson(merged));
    if (userIdRef.current !== userId) return;
    const document = parseShortcutSettings(saved);
    writtenRef.current = JSON.stringify(document);
    writeCache(userId, document);
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL);
      channel.postMessage({ userId, document });
      channel.close();
    }
    setSaveStatus('saved');
  } catch {
    if (userIdRef.current === userId) setSaveStatus('error');
  }
}
