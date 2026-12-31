import { afterEach, describe, expect, it, vi } from 'vitest';
import { FRESH_RELOAD_PARAM, reloadFreshApp, stripFreshReloadParam } from '../reloadFreshApp';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('reloadFreshApp', () => {
  it('чистит кэш и service worker, сессию не трогает и открывает страницу заново', async () => {
    const deleteCache = vi.fn(async () => true);
    const unregister = vi.fn(async () => true);
    const update = vi.fn(async () => undefined);
    const reload = vi.fn();
    const localStorageClear = vi.fn();

    vi.stubGlobal('caches', {
      keys: async () => ['workbox-precache'],
      delete: deleteCache,
    });
    vi.stubGlobal('navigator', {
      serviceWorker: {
        getRegistrations: async () => [{ update, unregister }],
      },
    });
    vi.stubGlobal('localStorage', { clear: localStorageClear });
    vi.stubGlobal('window', {
      location: { href: 'https://app.sovlium.ru/materials/board-1/board?demo=1' },
    });

    await reloadFreshApp({ reload, now: 42 });

    expect(deleteCache).toHaveBeenCalledWith('workbox-precache');
    expect(update).toHaveBeenCalledTimes(1);
    expect(unregister).toHaveBeenCalledTimes(1);
    expect(localStorageClear).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    const next = new URL(reload.mock.calls[0][0] as string);
    expect(next.searchParams.get('demo')).toBe('1');
    expect(next.searchParams.get(FRESH_RELOAD_PARAM)).toBe('42');
  });

  it('перезагружает страницу, даже если кэш недоступен', async () => {
    const reload = vi.fn();
    vi.stubGlobal('caches', {
      keys: async () => {
        throw new Error('denied');
      },
    });
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('window', {
      location: { href: 'https://app.sovlium.ru/board' },
    });

    await reloadFreshApp({ reload, now: 7 });

    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('stripFreshReloadParam', () => {
  it('убирает служебный параметр и оставляет остальной адрес', () => {
    const replaceState = vi.fn();
    vi.stubGlobal('window', {
      location: {
        href: 'https://app.sovlium.ru/materials/board-1/board?demo=1&_fresh=42#note',
      },
      history: { state: { keep: true }, replaceState },
    });

    stripFreshReloadParam();

    expect(replaceState).toHaveBeenCalledWith(
      { keep: true },
      '',
      '/materials/board-1/board?demo=1#note',
    );
  });
});
