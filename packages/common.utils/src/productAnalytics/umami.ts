import { getActivationFlowId } from './activationFlowId';
import { getCampaignEventProps } from './campaignAttribution';
import type { ProductAnalyticsEventMap, TrackableEventName } from './eventMap';
import { ANALYTICS_ALLOWED_FREE_TEXT_FIELDS, FORBIDDEN_ANALYTICS_FIELDS } from './forbiddenFields';
import { prepareFeedbackComment } from './feedbackComment';
import type { UmamiEventPayload } from './types';

const EVENT_VERSION = 1;

function isProductAnalyticsEnabled(): boolean {
  try {
    // Vitest / unit-тесты — по умолчанию выключено.
    if (import.meta.env?.MODE === 'test') {
      return import.meta.env?.VITE_ENABLE_PRODUCT_ANALYTICS === 'true';
    }

    // Явный opt-out для любого окружения.
    if (import.meta.env?.VITE_ENABLE_PRODUCT_ANALYTICS === 'false') {
      return false;
    }

    return true;
  } catch {
    return true;
  }
}

function isForbiddenField(eventName: string | undefined, key: string): boolean {
  if (!FORBIDDEN_ANALYTICS_FIELDS.has(key)) return false;
  if (!eventName) return true;
  if (ANALYTICS_ALLOWED_FREE_TEXT_FIELDS[eventName]?.has(key)) return false;
  // Роль выбирается после signup identify. user_id нужен, чтобы не терять attribution.
  return !(eventName === 'onboarding_role_selected' && key === 'user_id');
}

function sanitizeUmamiPayload(
  payload?: UmamiEventPayload,
  eventName?: string,
): Record<string, string | number | boolean> | undefined {
  if (!payload) return undefined;

  const result: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(payload)) {
    if (value === null || value === undefined) continue;
    if (isForbiddenField(eventName, key)) continue;

    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      if (
        key === 'comment' &&
        typeof value === 'string' &&
        eventName &&
        ANALYTICS_ALLOWED_FREE_TEXT_FIELDS[eventName]?.has('comment')
      ) {
        const comment = prepareFeedbackComment(value);
        if (comment) result[key] = comment;
        continue;
      }

      result[key] = value;
      continue;
    }

    // Umami принимает только примитивы: enum-массивы сериализуем через запятую.
    if (Array.isArray(value)) {
      const items = value.filter(
        (item): item is string | number | boolean =>
          typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean',
      );
      if (items.length > 0) {
        result[key] = items.join(',');
      }
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

function withCommonProperties(
  payload?: UmamiEventPayload,
  eventName?: string,
): Record<string, string | number | boolean> | undefined {
  const activationFlowId = getActivationFlowId();
  const campaignProps = getCampaignEventProps();

  const sanitized = sanitizeUmamiPayload(
    {
      event_version: EVENT_VERSION,
      ...(activationFlowId ? { activation_flow_id: activationFlowId } : {}),
      ...(campaignProps?.campaign_id ? { campaign_id: campaignProps.campaign_id } : {}),
      ...payload,
    },
    eventName,
  );

  // user_id из рассылки добавляем после sanitize: в обычных событиях поле запрещено,
  // но для атрибуции перехода из письма оно нужно.
  if (campaignProps?.user_id == null) return sanitized;
  if (sanitized?.user_id != null) return sanitized;
  return { ...sanitized, user_id: campaignProps.user_id };
}

/**
 * Типизированная отправка продуктового события в Umami.
 * Автоматически добавляет event_version и activation_flow_id (если есть).
 */
export function trackProductEvent<T extends TrackableEventName>(
  eventName: T,
  properties: ProductAnalyticsEventMap[T],
): void;
/** @deprecated Используйте типизированный вызов с именем из PRODUCT_ANALYTICS_EVENTS. */
export function trackProductEvent(eventName: string, payload?: UmamiEventPayload): void;
export function trackProductEvent(eventName: string, payload?: UmamiEventPayload): void {
  if (typeof window === 'undefined') return;
  if (!isProductAnalyticsEnabled()) return;

  type UmamiWindow = Window & {
    umami?: { track: (eventName: string, eventData?: Record<string, unknown>) => void };
  };

  const umami = (window as UmamiWindow).umami;
  if (!umami || typeof umami.track !== 'function') return;

  try {
    umami.track(eventName, withCommonProperties(payload, eventName));
  } catch {
    // Аналитика не должна ломать пользовательский сценарий.
  }
}
