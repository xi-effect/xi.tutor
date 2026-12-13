const MS_DAY = 24 * 60 * 60 * 1000;

/** За сколько до конца оплаченных дней показываем предупреждение в меню. */
export const SUBSCRIPTION_EXPIRY_NOTICE_WINDOW_MS = 72 * 60 * 60 * 1000;

/** Неудачный автоплатёж показываем, только если попытка создана не раньше этого срока. */
export const FAILED_AUTOMATIC_PAYMENT_NOTICE_WINDOW_MS = 2 * MS_DAY;

const startOfLocalDay = (value: number): number => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

export const getRemainingSubscriptionDays = (
  planId: 'basic' | 'pro',
  renewsAt: string,
  now = Date.now(),
): number => {
  if (planId !== 'pro') return 0;

  const end = new Date(renewsAt).getTime();
  if (Number.isNaN(end)) return 0;

  return Math.max(0, Math.round((startOfLocalDay(end) - startOfLocalDay(now)) / MS_DAY));
};

/**
 * Предупреждение нужно, пока оплаченные дни ещё действуют, до конца не больше 72 часов
 * и автопродление выключено. После оплаты, промокода или включения автопродления
 * скрывается само: у периода сдвигается `ends_at` либо появляется `auto_renewal`.
 */
export const isSubscriptionExpiryNoticeDue = (
  endsAt: string | null | undefined,
  autoRenewalEnabled: boolean,
  now = Date.now(),
): boolean => {
  if (autoRenewalEnabled || !endsAt) return false;

  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end)) return false;

  const remaining = end - now;
  return remaining > 0 && remaining <= SUBSCRIPTION_EXPIRY_NOTICE_WINDOW_MS;
};

/**
 * Красная плашка: до конца подписки не больше 72 часов, автопродление включено,
 * а последний автоплатёж уже завершился отказом не более двух дней назад.
 * Незавершённый платёж и более старый отказ не показываем.
 */
export const isFailedAutomaticRenewalNoticeDue = (
  input: {
    endsAt: string | null | undefined;
    autoRenewalEnabled: boolean;
    payment: {
      createdAt: string;
      completedAt: string | null;
      cancellationReason: string | null;
    } | null;
  },
  now = Date.now(),
): boolean => {
  if (!input.autoRenewalEnabled || !input.endsAt || !input.payment) return false;
  if (!input.payment.cancellationReason || !input.payment.completedAt) return false;

  const end = new Date(input.endsAt).getTime();
  const createdAt = new Date(input.payment.createdAt).getTime();
  if (!Number.isFinite(end) || !Number.isFinite(createdAt) || createdAt > now) return false;

  const remaining = end - now;
  if (!(remaining > 0 && remaining <= SUBSCRIPTION_EXPIRY_NOTICE_WINDOW_MS)) return false;

  return now - createdAt <= FAILED_AUTOMATIC_PAYMENT_NOTICE_WINDOW_MS;
};

/** Подписка с прошедшим `ends_at` всё ещё приходит объектом, но период уже не действует. */
export const isSubscriptionPeriodActive = (
  endsAt: string | null | undefined,
  now = Date.now(),
): boolean => {
  if (!endsAt) return false;

  const end = new Date(endsAt).getTime();
  return Number.isFinite(end) && end > now;
};

export const isPaidPeriodExpired = (
  planId: 'basic' | 'pro',
  renewsAt: string,
  now = Date.now(),
): boolean => {
  if (planId !== 'pro') return false;

  const end = new Date(renewsAt).getTime();
  if (Number.isNaN(end)) return true;

  return startOfLocalDay(end) < startOfLocalDay(now);
};

export const addDaysFromLaterOf = (iso: string, days: number, now = Date.now()): string =>
  previewSubscriptionAccessEndsAt(iso, days, now);

/**
 * Конец оплаченного Про после покупки: max(сейчас, дата окончания текущей подписки) + дни.
 * Истёкший и пустой срок отсчитываются от текущего момента. Календарные месяцы не прибавляются.
 */
export const previewSubscriptionAccessEndsAt = (
  endsAt: string | null | undefined,
  days: number,
  now = Date.now(),
): string => {
  const current = endsAt ? new Date(endsAt).getTime() : Number.NaN;
  const base = Math.max(now, Number.isFinite(current) ? current : now);
  return new Date(base + days * MS_DAY).toISOString();
};
