import { PRO_PERIOD_CATALOG } from './pricing';

export const PLAN_IDS = ['basic', 'pro'] as const;

export type PlanId = (typeof PLAN_IDS)[number];

export const MB = 1024 * 1024;
export const GB = 1024 * MB;

export type TariffLimits = {
  id: PlanId;
  priceMonthlyRub: number;
  priceYearlyRub: number;
  maxActiveClassrooms: number;
  storageBytes: number;
  maxImageBytes: number;
  maxFileBytes: number;
  maxBoardElements: number;
  maxVideoCallHoursPerMonth: number | null;
  extraProFeatures: boolean;
};

export const TARIFFS: Record<PlanId, TariffLimits> = {
  basic: {
    id: 'basic',
    priceMonthlyRub: 0,
    priceYearlyRub: 0,
    maxActiveClassrooms: 3,
    storageBytes: 500 * MB,
    maxImageBytes: 1 * MB,
    maxFileBytes: 5 * MB,
    maxBoardElements: 5000,
    maxVideoCallHoursPerMonth: 10,
    extraProFeatures: false,
  },
  pro: {
    id: 'pro',
    priceMonthlyRub: PRO_PERIOD_CATALOG[30].regularRub,
    // 360 дней: 13 990 ₽. Источник — каталог периодов, не процент скидки.
    priceYearlyRub: PRO_PERIOD_CATALOG[360].regularRub,
    maxActiveClassrooms: 60,
    storageBytes: 20 * GB,
    maxImageBytes: 5 * MB,
    maxFileBytes: 5 * MB,
    maxBoardElements: 7500,
    maxVideoCallHoursPerMonth: null,
    extraProFeatures: true,
  },
};
export const getTariff = (planId: PlanId): TariffLimits => TARIFFS[planId];
