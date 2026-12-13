import type { ManualPaymentPeriod, SubscriptionPeriod } from 'common.api';

/**
 * Новогодняя акция.
 * 14 января 2027 — последний день включительно: окончание в 00:00 15 января по Москве.
 * До старта в оформлении остаются только 30 и 360 дней.
 */
export const NEW_YEAR_PROMO_STARTS_AT = '2026-12-01T00:00:00+03:00';
export const NEW_YEAR_PROMO_ENDS_AT = '2027-01-15T00:00:00+03:00';

export const PRO_PERIOD_DAYS = [30, 90, 180, 360] as const;

export type CatalogPeriodDays = (typeof PRO_PERIOD_DAYS)[number];

export type PromoPhase = 'before' | 'active' | 'after';

export type PeriodQuoteOptions = {
  /** Сервер больше не принимает акционный период — показываем постоянные цены. */
  forceRegularPrices?: boolean;
};

type PeriodSpec = {
  days: CatalogPeriodDays;
  /** Стоимость без каких-либо скидок: 1 499 ₽ × число 30-дневных отрезков. */
  listRub: number;
  /** Постоянная цена со скидкой за продолжительность. */
  regularRub: number;
  /** Цена во время новогодней акции. На 30 днях совпадает с постоянной. */
  promoRub: number;
  /** Маркетинговый процент постоянной скидки. Может быть меньше фактической. */
  regularDiscountPercent: number;
  /** Округлённый процент общей скидки во время акции. */
  promoDiscountPercent: number;
  regularApi: SubscriptionPeriod;
  promoApi: ManualPaymentPeriod;
};

/**
 * Цены фиксированные и совпадают с бэкендом.
 * Проценты — отдельные маркетинговые значения, из них цену не получают.
 */
export const PRO_PERIOD_CATALOG: Record<CatalogPeriodDays, PeriodSpec> = {
  30: {
    days: 30,
    listRub: 1499,
    regularRub: 1499,
    promoRub: 1499,
    regularDiscountPercent: 0,
    promoDiscountPercent: 0,
    regularApi: 'monthly',
    promoApi: 'monthly',
  },
  90: {
    days: 90,
    listRub: 4497,
    regularRub: 3990,
    promoRub: 2790,
    regularDiscountPercent: 10,
    promoDiscountPercent: 38,
    regularApi: 'quarterly',
    promoApi: 'quarterly_discounted',
  },
  180: {
    days: 180,
    listRub: 8994,
    regularRub: 7590,
    promoRub: 5490,
    regularDiscountPercent: 15,
    promoDiscountPercent: 39,
    regularApi: 'semiyearly',
    promoApi: 'semiyearly_discounted',
  },
  360: {
    days: 360,
    listRub: 17988,
    regularRub: 13990,
    promoRub: 10990,
    regularDiscountPercent: 20,
    promoDiscountPercent: 39,
    regularApi: 'yearly',
    promoApi: 'yearly_discounted',
  },
};

export type PeriodQuote = {
  days: CatalogPeriodDays;
  listRub: number;
  regularRub: number;
  chargeRub: number;
  periodDiscountRub: number;
  promoDiscountRub: number;
  totalDiscountRub: number;
  /** 0 — скидку не показываем. Маркетинговое значение, не доля от суммы. */
  discountPercent: number;
  apiPeriod: ManualPaymentPeriod;
  renewalApiPeriod: SubscriptionPeriod;
  renewalRub: number;
  promoActive: boolean;
};

export const promoPhase = (now = Date.now()): PromoPhase => {
  const start = Date.parse(NEW_YEAR_PROMO_STARTS_AT);
  const end = Date.parse(NEW_YEAR_PROMO_ENDS_AT);
  if (now < start) return 'before';
  if (now < end) return 'active';
  return 'after';
};

export const isNewYearPromoActive = (now = Date.now()): boolean => promoPhase(now) === 'active';

const phaseOf = (now: number, options?: PeriodQuoteOptions): PromoPhase =>
  options?.forceRegularPrices ? 'after' : promoPhase(now);

export const offeredPeriodDays = (
  now = Date.now(),
  options?: PeriodQuoteOptions,
): CatalogPeriodDays[] => {
  if (phaseOf(now, options) === 'before') return [30, 360];
  return [30, 90, 180, 360];
};

export const defaultPeriodDays = (
  now = Date.now(),
  options?: PeriodQuoteOptions,
): CatalogPeriodDays => (phaseOf(now, options) === 'active' ? 90 : 30);

export const isCatalogPeriodDays = (value: number): value is CatalogPeriodDays =>
  value === 30 || value === 90 || value === 180 || value === 360;

const DAYS_BY_SUBSCRIPTION_PERIOD: Record<SubscriptionPeriod, CatalogPeriodDays> = {
  monthly: 30,
  quarterly: 90,
  semiyearly: 180,
  yearly: 360,
};

/**
 * Нормализует query `period` к SubscriptionPeriod.
 * Акционный суффикс из ссылки отбрасывается: доступность скидки решает каталог, не URL.
 */
export const readSubscriptionPeriod = (
  value: string | number | null | undefined,
): SubscriptionPeriod | null => {
  if (value == null) return null;
  const normalized = String(value)
    .trim()
    .toLowerCase()
    .replace(/_discounted$/, '');

  if (
    normalized === '30' ||
    normalized === 'month' ||
    normalized === 'months' ||
    normalized === 'monthly'
  ) {
    return 'monthly';
  }
  if (normalized === '90' || normalized === 'quarter' || normalized === 'quarterly') {
    return 'quarterly';
  }
  if (
    normalized === '180' ||
    normalized === 'half_year' ||
    normalized === 'semiyearly' ||
    normalized === 'semi_yearly'
  ) {
    return 'semiyearly';
  }
  if (normalized === '360' || normalized === 'year' || normalized === 'yearly') {
    return 'yearly';
  }

  return null;
};

export const readPeriodDays = (
  value: string | number | null | undefined,
): CatalogPeriodDays | null => {
  const period = readSubscriptionPeriod(value);
  return period ? DAYS_BY_SUBSCRIPTION_PERIOD[period] : null;
};

export const resolveCheckoutPeriodDays = (
  explicit: CatalogPeriodDays | null | undefined,
  now = Date.now(),
  options?: PeriodQuoteOptions,
): CatalogPeriodDays => {
  const offered = offeredPeriodDays(now, options);
  if (explicit && offered.includes(explicit)) return explicit;
  return defaultPeriodDays(now, options);
};

export const buildPeriodQuote = (
  days: CatalogPeriodDays,
  now = Date.now(),
  options?: PeriodQuoteOptions,
): PeriodQuote => {
  const spec = PRO_PERIOD_CATALOG[days];
  const active = phaseOf(now, options) === 'active';
  const chargeRub = active ? spec.promoRub : spec.regularRub;

  return {
    days,
    listRub: spec.listRub,
    regularRub: spec.regularRub,
    chargeRub,
    periodDiscountRub: spec.listRub - spec.regularRub,
    promoDiscountRub: active ? spec.regularRub - spec.promoRub : 0,
    totalDiscountRub: spec.listRub - chargeRub,
    discountPercent: active ? spec.promoDiscountPercent : spec.regularDiscountPercent,
    apiPeriod: active ? spec.promoApi : spec.regularApi,
    renewalApiPeriod: spec.regularApi,
    renewalRub: spec.regularRub,
    promoActive: active,
  };
};

export const periodQuoteKey = (
  quote: Pick<PeriodQuote, 'days' | 'apiPeriod' | 'chargeRub'>,
): string => `${quote.days}:${quote.apiPeriod}:${quote.chargeRub}`;

export const paymentMatchesQuote = (
  payment: { amount_roubles: number | null; subscription_days: number | null },
  quote: Pick<PeriodQuote, 'chargeRub' | 'days'>,
): boolean =>
  payment.amount_roubles === quote.chargeRub && payment.subscription_days === quote.days;
