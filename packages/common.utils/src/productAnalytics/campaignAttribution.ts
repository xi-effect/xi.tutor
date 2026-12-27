import { getActivationFlowId } from './activationFlowId';
import { PRODUCT_ANALYTICS_EVENTS } from './events';

/** Ключи совпадают с ранним чтением в `apps/xi.web/index.html` (до старта приложения). */
export const CAMPAIGN_ID_STORAGE_KEY = 'sovlium_campaign_id';
export const CAMPAIGN_AT_STORAGE_KEY = 'sovlium_campaign_at';
export const CAMPAIGN_USER_ID_STORAGE_KEY = 'sovlium_campaign_user_id';
export const CAMPAIGN_USER_AT_STORAGE_KEY = 'sovlium_campaign_user_at';

const VISIT_PREFIX = 'sovlium_campaign_visit:';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CAMPAIGN_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const CAMPAIGN_USER_ID_PATTERN = /^[1-9]\d{0,15}$/;

let umamiUserIdentified = false;
let queuedAnonymousAttributionKey: string | null = null;

/** identify пользователя уже ушёл или вот-вот уйдёт — не затираем его данные кампанией. */
export function markUmamiUserIdentified(): void {
  umamiUserIdentified = true;
}

export function resetCampaignAttributionForTests(): void {
  umamiUserIdentified = false;
  queuedAnonymousAttributionKey = null;
}

/** Короткий opaque id рассылки. Почта и свободный текст отбрасываются. */
export function normalizeCampaignId(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim();
  try {
    value = decodeURIComponent(value).trim();
  } catch {
    return undefined;
  }
  if (!CAMPAIGN_ID_PATTERN.test(value)) return undefined;
  return value;
}

/** Целый положительный `user_id` из ссылки рассылки. */
export function normalizeCampaignUserId(
  raw: string | number | null | undefined,
): number | undefined {
  if (raw == null || raw === '') return undefined;
  const value = String(raw).trim();
  if (!CAMPAIGN_USER_ID_PATTERN.test(value)) return undefined;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) return undefined;
  return id;
}

function searchParams(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
}

function redirectQuery(params: URLSearchParams): string | undefined {
  const redirect = params.get('redirect');
  if (!redirect) return undefined;
  const queryIndex = redirect.indexOf('?');
  if (queryIndex === -1) return undefined;
  return redirect.slice(queryIndex);
}

function campaignIdFromQuery(query: string): string | undefined {
  return normalizeCampaignId(searchParams(query).get('campaign_id'));
}

function campaignUserIdFromQuery(query: string): number | undefined {
  return normalizeCampaignUserId(searchParams(query).get('user_id'));
}

/** `campaign_id` из query или из вложенного `redirect` после редиректа на вход. */
export function campaignIdFromSearch(search: string): string | undefined {
  try {
    const params = searchParams(search);
    const direct = normalizeCampaignId(params.get('campaign_id'));
    if (direct) return direct;
    const nested = redirectQuery(params);
    return nested ? campaignIdFromQuery(nested) : undefined;
  } catch {
    return undefined;
  }
}

/** `user_id` из query или из вложенного `redirect` после редиректа на вход. */
export function campaignUserIdFromSearch(search: string): number | undefined {
  try {
    const params = searchParams(search);
    const direct = normalizeCampaignUserId(params.get('user_id'));
    if (direct) return direct;
    const nested = redirectQuery(params);
    return nested ? campaignUserIdFromQuery(nested) : undefined;
  } catch {
    return undefined;
  }
}

function readStoredCampaignId(): string | undefined {
  if (typeof window === 'undefined') return undefined;

  try {
    const id = normalizeCampaignId(window.localStorage.getItem(CAMPAIGN_ID_STORAGE_KEY));
    const at = Number(window.localStorage.getItem(CAMPAIGN_AT_STORAGE_KEY));
    if (!id || !Number.isFinite(at) || Date.now() - at > TTL_MS) {
      window.localStorage.removeItem(CAMPAIGN_ID_STORAGE_KEY);
      window.localStorage.removeItem(CAMPAIGN_AT_STORAGE_KEY);
      return undefined;
    }
    return id;
  } catch {
    return undefined;
  }
}

function persistCampaignId(id: string): void {
  try {
    window.localStorage.setItem(CAMPAIGN_ID_STORAGE_KEY, id);
    window.localStorage.setItem(CAMPAIGN_AT_STORAGE_KEY, String(Date.now()));
  } catch {
    // localStorage может быть недоступен — атрибуция останется только на этом хите.
  }
}

function readStoredCampaignUserId(): number | undefined {
  if (typeof window === 'undefined') return undefined;

  try {
    const id = normalizeCampaignUserId(window.localStorage.getItem(CAMPAIGN_USER_ID_STORAGE_KEY));
    const at = Number(window.localStorage.getItem(CAMPAIGN_USER_AT_STORAGE_KEY));
    if (!id || !Number.isFinite(at) || Date.now() - at > TTL_MS) {
      window.localStorage.removeItem(CAMPAIGN_USER_ID_STORAGE_KEY);
      window.localStorage.removeItem(CAMPAIGN_USER_AT_STORAGE_KEY);
      return undefined;
    }
    return id;
  } catch {
    return undefined;
  }
}

function persistCampaignUserId(id: number): void {
  try {
    window.localStorage.setItem(CAMPAIGN_USER_ID_STORAGE_KEY, String(id));
    window.localStorage.setItem(CAMPAIGN_USER_AT_STORAGE_KEY, String(Date.now()));
  } catch {
    // localStorage может быть недоступен — атрибуция останется только на этом хите.
  }
}

/** Кампания, с которой пользователь пришёл за последние 30 дней. */
export function getCampaignId(): string | undefined {
  return readStoredCampaignId();
}

/** Получатель рассылки из `user_id` за последние 30 дней. */
export function getCampaignUserId(): number | undefined {
  return readStoredCampaignUserId();
}

export function getCampaignEventProps(): { campaign_id?: string; user_id?: number } | undefined {
  const campaignId = getCampaignId();
  const userId = getCampaignUserId();
  if (!campaignId && userId == null) return undefined;
  return {
    ...(campaignId ? { campaign_id: campaignId } : {}),
    ...(userId != null ? { user_id: userId } : {}),
  };
}

function rememberVisit(id: string): boolean {
  const key = `${VISIT_PREFIX}${id}`;
  try {
    if (window.sessionStorage.getItem(key) === '1') return false;
    window.sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true;
  }
}

function waitForUmami(maxAttempts = 50, interval = 100): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Window is not available'));
      return;
    }
    if (window.umami) {
      resolve();
      return;
    }

    let attempts = 0;
    const checkInterval = setInterval(() => {
      attempts += 1;
      if (window.umami) {
        clearInterval(checkInterval);
        resolve();
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        reject(new Error('Umami script failed to load'));
      }
    }, interval);
  });
}

async function sendCampaignAttribution(
  campaignId: string | undefined,
  campaignUserId: number | undefined,
  shouldTrackVisit: boolean,
  shouldIdentify: boolean,
): Promise<void> {
  try {
    await waitForUmami();
  } catch {
    return;
  }

  const umami = window.umami;
  if (!umami) return;

  if (shouldTrackVisit && campaignId && typeof umami.track === 'function') {
    const activationFlowId = getActivationFlowId();
    try {
      umami.track(PRODUCT_ANALYTICS_EVENTS.CAMPAIGN_VISIT, {
        event_version: 1,
        campaign_id: campaignId,
        ...(campaignUserId != null ? { user_id: campaignUserId } : {}),
        ...(activationFlowId ? { activation_flow_id: activationFlowId } : {}),
      });
    } catch {
      // Аналитика не должна ломать вход по ссылке из письма.
    }
  }

  if (shouldIdentify && !umamiUserIdentified && typeof umami.identify === 'function') {
    try {
      umami.identify({
        ...(campaignId ? { campaign_id: campaignId } : {}),
        ...(campaignUserId != null ? { user_id: campaignUserId } : {}),
      });
    } catch {
      // ignore
    }
  }
}

/**
 * Запоминает `campaign_id` и `user_id` из адреса и помечает сессию Umami.
 * Событие визита отправляется один раз на вкладку и кампанию.
 * Сохранённые значения ещё 30 дней добавляются к identify и продуктовым событиям.
 */
export function captureCampaignAttribution(search?: string): void {
  if (typeof window === 'undefined') return;

  const currentSearch = search ?? window.location.search;
  const fromUrl = campaignIdFromSearch(currentSearch);
  if (fromUrl) persistCampaignId(fromUrl);

  const fromUrlUserId = campaignUserIdFromSearch(currentSearch);
  if (fromUrlUserId) persistCampaignUserId(fromUrlUserId);

  const campaignId = fromUrl ?? readStoredCampaignId();
  const campaignUserId = fromUrlUserId ?? readStoredCampaignUserId();
  if (!campaignId && campaignUserId == null) return;

  const shouldTrackVisit = Boolean(fromUrl && campaignId && rememberVisit(campaignId));
  const attributionKey = `${campaignId ?? ''}:${campaignUserId ?? ''}`;
  const shouldIdentify = !umamiUserIdentified && queuedAnonymousAttributionKey !== attributionKey;
  if (shouldIdentify) queuedAnonymousAttributionKey = attributionKey;
  void sendCampaignAttribution(campaignId, campaignUserId, shouldTrackVisit, shouldIdentify);
}
