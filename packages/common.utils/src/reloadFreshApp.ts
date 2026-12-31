export const FRESH_RELOAD_PARAM = '_fresh';

export type ReloadFreshAppOptions = {
  reload?: (url: string) => void;
  now?: number;
};

const clearCacheStorage = async (): Promise<void> => {
  if (typeof caches === 'undefined') return;

  try {
    const keys = await caches.keys();
    await Promise.allSettled(keys.map((key) => caches.delete(key)));
  } catch {
    // Кэш мог быть недоступен — перезагрузка всё равно нужна.
  }
};

const releaseServiceWorkers = async (): Promise<void> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.allSettled(
      registrations.map(async (registration) => {
        try {
          await registration.update();
        } catch {
          // Старый worker мог не ответить.
        }
        await registration.unregister();
      }),
    );
  } catch {
    // ignore
  }
};

/**
 * Перезагружает страницу мимо кэша service worker и Cache Storage.
 * Сессию не трогает: cookie, localStorage и IndexedDB остаются на месте.
 */
export const reloadFreshApp = async (options: ReloadFreshAppOptions = {}): Promise<void> => {
  await Promise.allSettled([clearCacheStorage(), releaseServiceWorkers()]);

  const reload =
    options.reload ??
    ((url: string) => {
      window.location.replace(url);
    });

  if (typeof window === 'undefined') {
    reload('');
    return;
  }

  const url = new URL(window.location.href);
  url.searchParams.set(FRESH_RELOAD_PARAM, String(options.now ?? Date.now()));
  reload(url.toString());
};

/** Убирает служебный параметр жёсткой перезагрузки из адреса. */
export const stripFreshReloadParam = (): void => {
  if (typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  if (!url.searchParams.has(FRESH_RELOAD_PARAM)) return;

  url.searchParams.delete(FRESH_RELOAD_PARAM);
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
};
