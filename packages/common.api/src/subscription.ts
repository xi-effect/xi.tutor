import { env } from 'common.env';
import { HttpMethod } from './config';

export type PlanKind = 'pro';

export type SubscriptionPeriod = 'monthly' | 'quarterly' | 'semiyearly' | 'yearly';

export type DiscountedSubscriptionPeriod =
  'quarterly_discounted' | 'semiyearly_discounted' | 'yearly_discounted';

export type ManualPaymentPeriod = SubscriptionPeriod | DiscountedSubscriptionPeriod;

/** Период автопродления. Акционные значения сюда не входят: они сводятся к обычным. */
export type RenewalPeriod = SubscriptionPeriod;

/** DTO GET `/users/current/plan/`. `kind: null` — тариф Базовый. */
export type CurrentPlan = {
  kind: PlanKind | null;
  max_active_classrooms: number;
  max_total_storage_bytes: number;
};

export type CurrentSubscription = {
  subscription: {
    plan_kind: PlanKind;
    ends_at: string;
  };
  auto_renewal: {
    renewal_period: RenewalPeriod;
  } | null;
};

/** Последний автоматический платёж из GET `/users/current/v2/subscription/`. */
export type AutomaticSubscriptionPayment = {
  id: string;
  created_at: string;
  completed_at: string | null;
  provider_payment_id: string | null;
  amount_roubles: number | null;
  subscription_days: number | null;
  cancellation_reason: string | null;
  kind: 'automatic_subscription';
};

/**
 * DTO GET `/users/current/v2/subscription/`.
 * `subscription: null` — подписки не было, включая пробный период.
 */
export type CurrentSubscriptionDetails = {
  plan: CurrentPlan;
  subscription: {
    ends_at: string;
  } | null;
  auto_renewal: {
    renewal_period: RenewalPeriod;
  } | null;
  latest_automatic_payment: AutomaticSubscriptionPayment | null;
};

export type StorageUsage = {
  total_storage_bytes: number;
};

export type CreateSubscriptionPaymentBody = {
  period: ManualPaymentPeriod;
  should_auto_renew: boolean;
};

export type SubscriptionPayment = {
  id: string;
  provider_payment_id: string | null;
  created_at: string;
  amount_roubles: number | null;
  subscription_days: number | null;
  confirmation_url: string | null;
  completed_at: string | null;
  cancellation_reason: string | null;
};

export type SubscriptionPaymentStatus = 'pending' | 'success' | 'cancelled';

const isRecord = (data: unknown): data is Record<string, unknown> =>
  typeof data === 'object' && data !== null;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const nullableString = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new Error('Invalid SubscriptionPayment');
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
};

const nullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (!isFiniteNumber(value)) {
    throw new Error('Invalid SubscriptionPayment');
  }

  return value;
};

export const getSubscriptionPaymentStatus = (
  payment: Pick<SubscriptionPayment, 'completed_at' | 'cancellation_reason'>,
): SubscriptionPaymentStatus => {
  if (!payment.completed_at && !payment.cancellation_reason) {
    return 'pending';
  }

  if (payment.completed_at && !payment.cancellation_reason) {
    return 'success';
  }

  return 'cancelled';
};

export const parseCurrentPlan = (data: unknown): CurrentPlan => {
  if (!isRecord(data)) {
    throw new Error('Invalid CurrentPlan');
  }

  const { kind, max_active_classrooms, max_total_storage_bytes } = data;

  if (kind !== null && kind !== 'pro') {
    throw new Error('Invalid CurrentPlan');
  }

  if (!isFiniteNumber(max_active_classrooms) || !isFiniteNumber(max_total_storage_bytes)) {
    throw new Error('Invalid CurrentPlan');
  }

  return {
    kind,
    max_active_classrooms,
    max_total_storage_bytes,
  };
};

export const parseCurrentSubscription = (data: unknown): CurrentSubscription => {
  if (!isRecord(data) || !isRecord(data.subscription)) {
    throw new Error('Invalid CurrentSubscription');
  }

  const { plan_kind, ends_at } = data.subscription;

  if (plan_kind !== 'pro' || typeof ends_at !== 'string' || ends_at.length === 0) {
    throw new Error('Invalid CurrentSubscription');
  }

  if (data.auto_renewal !== null && !isRecord(data.auto_renewal)) {
    throw new Error('Invalid CurrentSubscription');
  }

  let auto_renewal: CurrentSubscription['auto_renewal'] = null;

  if (isRecord(data.auto_renewal)) {
    const period = parseRenewalPeriod(data.auto_renewal.renewal_period);
    if (!period) {
      throw new Error('Invalid CurrentSubscription');
    }
    auto_renewal = { renewal_period: period };
  }

  return {
    subscription: {
      plan_kind,
      ends_at,
    },
    auto_renewal,
  };
};

const SUBSCRIPTION_PERIODS: readonly SubscriptionPeriod[] = [
  'monthly',
  'quarterly',
  'semiyearly',
  'yearly',
];

const DISCOUNTED_TO_REGULAR: Record<DiscountedSubscriptionPeriod, SubscriptionPeriod> = {
  quarterly_discounted: 'quarterly',
  semiyearly_discounted: 'semiyearly',
  yearly_discounted: 'yearly',
};

/** Обычный период автопродления. Акционный period оплаты сводится к постоянному. */
export const parseRenewalPeriod = (period: unknown): RenewalPeriod | null => {
  if (typeof period !== 'string') return null;
  if ((SUBSCRIPTION_PERIODS as readonly string[]).includes(period)) {
    return period as RenewalPeriod;
  }

  if (period in DISCOUNTED_TO_REGULAR) {
    return DISCOUNTED_TO_REGULAR[period as DiscountedSubscriptionPeriod];
  }

  return null;
};

const parseAutoRenewal = (
  value: unknown,
  error: string,
): CurrentSubscriptionDetails['auto_renewal'] => {
  if (value === null) return null;
  if (!isRecord(value)) throw new Error(error);

  const period = parseRenewalPeriod(value.renewal_period);
  if (!period) throw new Error(error);

  return { renewal_period: period };
};

const parseAutomaticSubscriptionPayment = (value: unknown): AutomaticSubscriptionPayment | null => {
  if (value === null) return null;
  if (!isRecord(value) || typeof value.id !== 'string' || value.id.length === 0) {
    throw new Error('Invalid CurrentSubscriptionDetails');
  }

  if (typeof value.created_at !== 'string' || value.created_at.length === 0) {
    throw new Error('Invalid CurrentSubscriptionDetails');
  }

  if (value.kind !== undefined && value.kind !== 'automatic_subscription') {
    throw new Error('Invalid CurrentSubscriptionDetails');
  }

  return {
    id: value.id,
    created_at: value.created_at,
    completed_at: nullableString(value.completed_at),
    provider_payment_id: nullableString(value.provider_payment_id),
    amount_roubles: nullableNumber(value.amount_roubles),
    subscription_days: nullableNumber(value.subscription_days),
    cancellation_reason: nullableString(value.cancellation_reason),
    kind: 'automatic_subscription',
  };
};

export const parseCurrentSubscriptionDetails = (data: unknown): CurrentSubscriptionDetails => {
  if (!isRecord(data) || !('subscription' in data) || !('auto_renewal' in data)) {
    throw new Error('Invalid CurrentSubscriptionDetails');
  }

  if (!('latest_automatic_payment' in data)) {
    throw new Error('Invalid CurrentSubscriptionDetails');
  }

  const plan = parseCurrentPlan(data.plan);
  let subscription: CurrentSubscriptionDetails['subscription'] = null;

  if (data.subscription !== null) {
    if (
      !isRecord(data.subscription) ||
      typeof data.subscription.ends_at !== 'string' ||
      data.subscription.ends_at.length === 0
    ) {
      throw new Error('Invalid CurrentSubscriptionDetails');
    }

    subscription = { ends_at: data.subscription.ends_at };
  }

  return {
    plan,
    subscription,
    auto_renewal: parseAutoRenewal(data.auto_renewal, 'Invalid CurrentSubscriptionDetails'),
    latest_automatic_payment: parseAutomaticSubscriptionPayment(data.latest_automatic_payment),
  };
};

/** Старый объект подписки для экранов, которым не нужен последний автоплатёж. */
export const currentSubscriptionFromDetails = (
  details: CurrentSubscriptionDetails,
): CurrentSubscription | null => {
  if (!details.subscription) return null;

  return {
    subscription: {
      plan_kind: 'pro',
      ends_at: details.subscription.ends_at,
    },
    auto_renewal: details.auto_renewal,
  };
};

export const parseStorageUsage = (data: unknown): StorageUsage => {
  if (!isRecord(data) || !isFiniteNumber(data.total_storage_bytes)) {
    throw new Error('Invalid StorageUsage');
  }

  return { total_storage_bytes: data.total_storage_bytes };
};

export const parseSubscriptionPayment = (data: unknown): SubscriptionPayment => {
  if (!isRecord(data)) {
    throw new Error('Invalid SubscriptionPayment');
  }

  if (typeof data.id !== 'string' || data.id.length === 0 || typeof data.created_at !== 'string') {
    throw new Error('Invalid SubscriptionPayment');
  }

  return {
    id: data.id,
    provider_payment_id: nullableString(data.provider_payment_id),
    created_at: data.created_at,
    amount_roubles: nullableNumber(data.amount_roubles),
    subscription_days: nullableNumber(data.subscription_days),
    confirmation_url: nullableString(data.confirmation_url),
    completed_at: nullableString(data.completed_at),
    cancellation_reason: nullableString(data.cancellation_reason),
  };
};

enum SubscriptionQueryKey {
  CurrentPlan = 'currentPlan',
  CurrentSubscription = 'currentSubscription',
  CurrentSubscriptionDetails = 'currentSubscriptionDetails',
  StorageUsage = 'storageUsage',
  CreatePayment = 'CreateSubscriptionPayment',
  GetPayment = 'GetSubscriptionPayment',
  DeleteAutoRenewal = 'DeleteAutoRenewal',
  RedeemPromocode = 'RedeemPromocode',
}

const subscriptionApiConfig = {
  [SubscriptionQueryKey.CurrentPlan]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/users/current/plan/`,
    method: HttpMethod.GET,
  },
  [SubscriptionQueryKey.CurrentSubscription]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/users/current/subscription/`,
    method: HttpMethod.GET,
  },
  [SubscriptionQueryKey.CurrentSubscriptionDetails]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/users/current/v2/subscription/`,
    method: HttpMethod.GET,
  },
  [SubscriptionQueryKey.StorageUsage]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/content-service/roles/tutor/storage-usage/`,
    method: HttpMethod.GET,
  },
  [SubscriptionQueryKey.CreatePayment]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/users/current/manual-subscription-payments/`,
    method: HttpMethod.POST,
  },
  [SubscriptionQueryKey.GetPayment]: {
    getUrl: (paymentId: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/users/current/payments/${encodeURIComponent(paymentId)}/`,
    method: HttpMethod.GET,
  },
  [SubscriptionQueryKey.DeleteAutoRenewal]: {
    getUrl: () =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/users/current/auto-renewal/`,
    method: HttpMethod.DELETE,
  },
  [SubscriptionQueryKey.RedeemPromocode]: {
    getUrl: (code: string) =>
      `${env.VITE_SERVER_URL_BACKEND}/api/protected/subscription-service/promocodes/${encodeURIComponent(code)}/redemptions/`,
    method: HttpMethod.POST,
  },
};

const subscriptionQueryKeys = {
  currentPlan: (userId: number) => [SubscriptionQueryKey.CurrentPlan, userId] as const,
  currentSubscription: (userId: number) =>
    [SubscriptionQueryKey.CurrentSubscription, userId] as const,
  currentSubscriptionDetails: (userId: number) =>
    [SubscriptionQueryKey.CurrentSubscriptionDetails, userId] as const,
  storageUsage: (userId: number) => [SubscriptionQueryKey.StorageUsage, userId] as const,
};

export { subscriptionApiConfig, SubscriptionQueryKey, subscriptionQueryKeys };
