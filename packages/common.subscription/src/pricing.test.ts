import { describe, expect, it } from 'vitest';
import {
  NEW_YEAR_PROMO_ENDS_AT,
  NEW_YEAR_PROMO_STARTS_AT,
  buildPeriodQuote,
  defaultPeriodDays,
  isNewYearPromoActive,
  offeredPeriodDays,
  paymentMatchesQuote,
  promoPhase,
  readPeriodDays,
  readSubscriptionPeriod,
  resolveCheckoutPeriodDays,
  type CatalogPeriodDays,
} from './pricing';

const start = Date.parse(NEW_YEAR_PROMO_STARTS_AT);
const end = Date.parse(NEW_YEAR_PROMO_ENDS_AT);
const before = start - 1;
const during = start;
const lastMoment = end - 1;
const after = end;

const PRICES: Record<
  CatalogPeriodDays,
  { list: number; regular: number; promo: number; regularApi: string; promoApi: string }
> = {
  30: {
    list: 1499,
    regular: 1499,
    promo: 1499,
    regularApi: 'monthly',
    promoApi: 'monthly',
  },
  90: {
    list: 4497,
    regular: 3990,
    promo: 2790,
    regularApi: 'quarterly',
    promoApi: 'quarterly_discounted',
  },
  180: {
    list: 8994,
    regular: 7590,
    promo: 5490,
    regularApi: 'semiyearly',
    promoApi: 'semiyearly_discounted',
  },
  360: {
    list: 17988,
    regular: 13990,
    promo: 10990,
    regularApi: 'yearly',
    promoApi: 'yearly_discounted',
  },
};

describe('границы новогодней акции', () => {
  it('держит акцию с 1 декабря 2026 до 15 января 2027, 00:00 МСК', () => {
    expect(promoPhase(before)).toBe('before');
    expect(promoPhase(during)).toBe('active');
    expect(promoPhase(lastMoment)).toBe('active');
    expect(promoPhase(after)).toBe('after');
    expect(isNewYearPromoActive(lastMoment)).toBe(true);
    expect(isNewYearPromoActive(after)).toBe(false);
  });

  it('до акции оставляет 30 и 360 дней, дальше — все четыре', () => {
    expect(offeredPeriodDays(before)).toEqual([30, 360]);
    expect(offeredPeriodDays(during)).toEqual([30, 90, 180, 360]);
    expect(offeredPeriodDays(after)).toEqual([30, 90, 180, 360]);
    expect(defaultPeriodDays(during)).toBe(90);
    expect(defaultPeriodDays(before)).toBe(30);
    expect(defaultPeriodDays(after)).toBe(30);
  });
});

describe('стоимость и период API', () => {
  it('использует фиксированные цены и семь значений period', () => {
    const phases = [
      { now: before, promo: false },
      { now: during, promo: true },
      { now: after, promo: false },
    ] as const;

    for (const phase of phases) {
      for (const days of [30, 90, 180, 360] as const) {
        const quote = buildPeriodQuote(days, phase.now);
        const spec = PRICES[days];
        const charge = phase.promo ? spec.promo : spec.regular;

        expect(quote.listRub).toBe(spec.list);
        expect(quote.regularRub).toBe(spec.regular);
        expect(quote.chargeRub).toBe(charge);
        expect(quote.renewalRub).toBe(spec.regular);
        expect(quote.periodDiscountRub).toBe(spec.list - spec.regular);
        expect(quote.promoDiscountRub).toBe(phase.promo ? spec.regular - spec.promo : 0);
        expect(quote.totalDiscountRub).toBe(spec.list - charge);
        expect(quote.apiPeriod).toBe(phase.promo ? spec.promoApi : spec.regularApi);
        expect(quote.renewalApiPeriod).toBe(spec.regularApi);
        expect(quote.promoActive).toBe(phase.promo);
      }
    }
  });

  it('показывает маркетинговые 10%, 15% и 20% и акционные 38% и 39%, не выводя цену из процента', () => {
    expect(buildPeriodQuote(30, during).discountPercent).toBe(0);
    expect(buildPeriodQuote(90, during).discountPercent).toBe(38);
    expect(buildPeriodQuote(180, during).discountPercent).toBe(39);
    expect(buildPeriodQuote(360, during).discountPercent).toBe(39);
    expect(buildPeriodQuote(30, after).discountPercent).toBe(0);
    expect(buildPeriodQuote(90, after).discountPercent).toBe(10);
    expect(buildPeriodQuote(180, after).discountPercent).toBe(15);
    expect(buildPeriodQuote(360, after).discountPercent).toBe(20);

    const yearly = buildPeriodQuote(360, after);
    expect(yearly.chargeRub).toBe(13990);
    expect(yearly.totalDiscountRub).toBe(3998);
    expect(yearly.chargeRub).not.toBe(Math.round(17988 * (1 - 20 / 100)));
    expect(buildPeriodQuote(90, after).totalDiscountRub).toBe(507);
    expect(buildPeriodQuote(180, after).totalDiscountRub).toBe(1404);
    expect(buildPeriodQuote(90, during).chargeRub).toBe(2790);
    expect(buildPeriodQuote(360, during).renewalRub).toBe(13990);
  });

  it('после отказа сервера перестаёт отправлять акционный period', () => {
    const quote = buildPeriodQuote(90, during, { forceRegularPrices: true });
    expect(quote.apiPeriod).toBe('quarterly');
    expect(quote.chargeRub).toBe(3990);
    expect(quote.discountPercent).toBe(10);
    expect(quote.promoDiscountRub).toBe(0);
    expect(quote.promoActive).toBe(false);
    expect(offeredPeriodDays(during, { forceRegularPrices: true })).toEqual([30, 90, 180, 360]);
  });
});

describe('параметр period', () => {
  it('нормализует четыре периода API и не оставляет акционный суффикс', () => {
    expect(readSubscriptionPeriod('monthly')).toBe('monthly');
    expect(readSubscriptionPeriod('quarterly')).toBe('quarterly');
    expect(readSubscriptionPeriod('semiyearly')).toBe('semiyearly');
    expect(readSubscriptionPeriod('yearly')).toBe('yearly');
    expect(readSubscriptionPeriod('quarterly_discounted')).toBe('quarterly');
    expect(readSubscriptionPeriod('semiyearly_discounted')).toBe('semiyearly');
    expect(readSubscriptionPeriod('yearly_discounted')).toBe('yearly');

    expect(readPeriodDays('monthly')).toBe(30);
    expect(readPeriodDays('quarterly')).toBe(90);
    expect(readPeriodDays('semiyearly')).toBe(180);
    expect(readPeriodDays('yearly')).toBe(360);
  });

  it('понимает старые ссылки и отбрасывает пустое и некорректное значение', () => {
    expect(readSubscriptionPeriod('month')).toBe('monthly');
    expect(readSubscriptionPeriod('months')).toBe('monthly');
    expect(readSubscriptionPeriod('90')).toBe('quarterly');
    expect(readSubscriptionPeriod('180')).toBe('semiyearly');
    expect(readSubscriptionPeriod('year')).toBe('yearly');
    expect(readSubscriptionPeriod(360)).toBe('yearly');
    expect(readSubscriptionPeriod('quarter')).toBe('quarterly');
    expect(readSubscriptionPeriod('half_year')).toBe('semiyearly');
    expect(readSubscriptionPeriod('weekly')).toBeNull();
    expect(readSubscriptionPeriod('')).toBeNull();
    expect(readSubscriptionPeriod(null)).toBeNull();
    expect(readPeriodDays('nope')).toBeNull();
  });

  it('даёт ссылке приоритет над периодом по умолчанию, если сегмент доступен', () => {
    expect(resolveCheckoutPeriodDays(readPeriodDays('yearly'), during)).toBe(360);
    expect(resolveCheckoutPeriodDays(readPeriodDays('monthly'), during)).toBe(30);
    expect(resolveCheckoutPeriodDays(readPeriodDays('quarterly'), after)).toBe(90);
    expect(resolveCheckoutPeriodDays(readPeriodDays('semiyearly'), after)).toBe(180);
    expect(resolveCheckoutPeriodDays(null, during)).toBe(90);
    expect(resolveCheckoutPeriodDays(readPeriodDays('weekly'), during)).toBe(90);
    expect(resolveCheckoutPeriodDays(null, after)).toBe(30);
    expect(resolveCheckoutPeriodDays(readPeriodDays('quarterly'), before)).toBe(30);
    expect(resolveCheckoutPeriodDays(readPeriodDays('yearly'), before)).toBe(360);
  });

  it('во время акции берёт акционную цену из каталога, а не из суффикса ссылки', () => {
    const fromPromoLink = buildPeriodQuote(readPeriodDays('yearly_discounted') ?? 30, during);
    const fromRegularLink = buildPeriodQuote(readPeriodDays('yearly') ?? 30, during);

    expect(fromPromoLink.apiPeriod).toBe('yearly_discounted');
    expect(fromPromoLink.chargeRub).toBe(10990);
    expect(fromRegularLink.apiPeriod).toBe(fromPromoLink.apiPeriod);
    expect(fromRegularLink.chargeRub).toBe(fromPromoLink.chargeRub);
    expect(fromRegularLink.renewalRub).toBe(13990);
  });

  it('после акции игнорирует акционный суффикс ссылки', () => {
    const quote = buildPeriodQuote(readPeriodDays('quarterly_discounted') ?? 30, after);
    expect(quote.days).toBe(90);
    expect(quote.apiPeriod).toBe('quarterly');
    expect(quote.chargeRub).toBe(3990);
    expect(quote.discountPercent).toBe(10);
    expect(quote.renewalRub).toBe(3990);
  });
});

describe('paymentMatchesQuote', () => {
  it('сверяет сумму и дни с подтверждёнными условиями', () => {
    const quote = buildPeriodQuote(90, during);
    expect(paymentMatchesQuote({ amount_roubles: 2790, subscription_days: 90 }, quote)).toBe(true);
    expect(paymentMatchesQuote({ amount_roubles: 3990, subscription_days: 90 }, quote)).toBe(false);
    expect(paymentMatchesQuote({ amount_roubles: 2790, subscription_days: 30 }, quote)).toBe(false);
    expect(paymentMatchesQuote({ amount_roubles: null, subscription_days: 90 }, quote)).toBe(false);
  });
});
