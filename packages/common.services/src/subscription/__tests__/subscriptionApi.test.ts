import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getSubscriptionPaymentStatus,
  currentSubscriptionFromDetails,
  parseCurrentPlan,
  parseCurrentSubscription,
  parseCurrentSubscriptionDetails,
  parseSubscriptionPayment,
  subscriptionApiConfig,
  SubscriptionQueryKey,
} from 'common.api';

vi.mock('common.config', () => ({
  getAxiosInstance: vi.fn(),
}));

import { getAxiosInstance } from 'common.config';
import {
  SubscriptionPaymentLookupError,
  createSubscriptionPayment,
  deleteCurrentAutoRenewal,
  getCurrentPlan,
  getCurrentSubscription,
  getSubscriptionPayment,
  redeemPromocode,
} from '../subscriptionApi';

const paymentBody = {
  id: 'pay-1',
  provider_payment_id: 'yk-1',
  created_at: '2026-09-29T00:00:00Z',
  amount_roubles: 1499,
  subscription_days: 30,
  confirmation_url: 'https://yookassa.ru/checkout/test',
  completed_at: null,
  cancellation_reason: null,
};

const axiosMock = vi.fn();

describe('subscription API', () => {
  beforeEach(() => {
    axiosMock.mockReset();
    vi.mocked(getAxiosInstance).mockResolvedValue(axiosMock as never);
  });

  it('строит URL текущего тарифа, подписки, хранилища, платежа и автопродления', () => {
    expect(subscriptionApiConfig[SubscriptionQueryKey.CurrentPlan].getUrl()).toContain(
      '/api/protected/subscription-service/users/current/plan/',
    );
    expect(subscriptionApiConfig[SubscriptionQueryKey.CurrentSubscription].getUrl()).toContain(
      '/api/protected/subscription-service/users/current/subscription/',
    );
    expect(
      subscriptionApiConfig[SubscriptionQueryKey.CurrentSubscriptionDetails].getUrl(),
    ).toContain('/api/protected/subscription-service/users/current/v2/subscription/');
    expect(subscriptionApiConfig[SubscriptionQueryKey.StorageUsage].getUrl()).toContain(
      '/api/protected/content-service/roles/tutor/storage-usage/',
    );
    expect(subscriptionApiConfig[SubscriptionQueryKey.CreatePayment].method).toBe('POST');
    expect(subscriptionApiConfig[SubscriptionQueryKey.CreatePayment].getUrl()).toContain(
      '/api/protected/subscription-service/users/current/manual-subscription-payments/',
    );
    expect(subscriptionApiConfig[SubscriptionQueryKey.GetPayment].getUrl('pay/1')).toContain(
      '/api/protected/subscription-service/users/current/payments/pay%2F1/',
    );
    expect(subscriptionApiConfig[SubscriptionQueryKey.DeleteAutoRenewal].method).toBe('DELETE');
    expect(subscriptionApiConfig[SubscriptionQueryKey.RedeemPromocode].method).toBe('POST');
    expect(subscriptionApiConfig[SubscriptionQueryKey.RedeemPromocode].getUrl('pro/1')).toContain(
      '/api/protected/subscription-service/promocodes/pro%2F1/redemptions/',
    );
  });

  it('GET plan не считает ошибку тарифом Базовый', async () => {
    axiosMock.mockRejectedValue(new Error('network'));
    await expect(getCurrentPlan()).rejects.toThrow('network');
    expect(axiosMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining(
          '/api/protected/subscription-service/users/current/v2/subscription/',
        ),
      }),
    );
  });

  it('GET subscription без объекта подписки — её не было', async () => {
    axiosMock.mockResolvedValue({
      data: {
        plan: { kind: null, max_active_classrooms: 3, max_total_storage_bytes: 10 },
        subscription: null,
        auto_renewal: null,
        latest_automatic_payment: null,
      },
    });
    await expect(getCurrentSubscription()).resolves.toBeNull();
    await expect(getCurrentPlan()).resolves.toEqual({
      kind: null,
      max_active_classrooms: 3,
      max_total_storage_bytes: 10,
    });
  });

  it('GET subscription пробрасывает сетевую ошибку', async () => {
    axiosMock.mockRejectedValue(new Error('network'));
    await expect(getCurrentSubscription()).rejects.toThrow('network');
  });

  it('POST payment отправляет period monthly и выбор автопродления', async () => {
    axiosMock.mockResolvedValue({ data: paymentBody });

    await expect(
      createSubscriptionPayment({ period: 'monthly', should_auto_renew: false }),
    ).resolves.toEqual(paymentBody);

    expect(axiosMock).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining('/manual-subscription-payments/'),
        data: { period: 'monthly', should_auto_renew: false },
      }),
    );
  });

  it('POST payment сохраняет акционный period без подмены', async () => {
    axiosMock.mockResolvedValue({
      data: { ...paymentBody, amount_roubles: 2790, subscription_days: 90 },
    });

    await createSubscriptionPayment({
      period: 'quarterly_discounted',
      should_auto_renew: true,
    });

    expect(axiosMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { period: 'quarterly_discounted', should_auto_renew: true },
      }),
    );
  });

  it('GET payment запрашивает конкретный платёж', async () => {
    axiosMock.mockResolvedValue({
      data: { ...paymentBody, completed_at: '2026-09-29T01:00:00Z' },
    });

    await expect(getSubscriptionPayment('pay-1')).resolves.toMatchObject({
      id: 'pay-1',
      completed_at: '2026-09-29T01:00:00Z',
    });
    expect(axiosMock).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        url: expect.stringContaining('/payments/pay-1/'),
      }),
    );
  });

  it('GET payment 404 и 403 не считаются статусом платежа', async () => {
    axiosMock.mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    await expect(getSubscriptionPayment('missing')).rejects.toBeInstanceOf(
      SubscriptionPaymentLookupError,
    );

    axiosMock.mockRejectedValueOnce({ isAxiosError: true, response: { status: 403 } });
    await expect(getSubscriptionPayment('foreign')).rejects.toMatchObject({ status: 403 });

    axiosMock.mockRejectedValueOnce(new Error('network'));
    await expect(getSubscriptionPayment('pay-1')).rejects.toThrow('network');
  });

  it('POST promocode redemption считает успехом только 204', async () => {
    axiosMock.mockResolvedValueOnce({ status: 204, data: '' });
    await expect(redeemPromocode(' pro/1 ')).resolves.toBeUndefined();
    expect(axiosMock).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'POST',
        url: expect.stringContaining(
          '/api/protected/subscription-service/promocodes/pro%2F1/redemptions/',
        ),
      }),
    );

    axiosMock.mockResolvedValueOnce({ status: 200, data: {} });
    await expect(redeemPromocode('PRO')).resolves.toBeUndefined();

    axiosMock.mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    await expect(redeemPromocode('MISSING')).rejects.toMatchObject({
      response: { status: 404 },
    });

    await expect(redeemPromocode('   ')).rejects.toThrow('Promocode is empty');
    expect(axiosMock).toHaveBeenCalledTimes(3);
  });

  it('DELETE auto-renewal 404 считается уже отключённым', async () => {
    axiosMock.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
    await expect(deleteCurrentAutoRenewal()).resolves.toBeUndefined();
  });

  it('не принимает тариф без kind', () => {
    expect(() =>
      parseCurrentPlan({ max_active_classrooms: 1, max_total_storage_bytes: 1 }),
    ).toThrow('Invalid CurrentPlan');
    expect(
      parseCurrentPlan({ kind: null, max_active_classrooms: 3, max_total_storage_bytes: 10 }),
    ).toEqual({
      kind: null,
      max_active_classrooms: 3,
      max_total_storage_bytes: 10,
    });
  });

  it('разбирает v2-подписку и проецирует её в прежний объект', () => {
    const details = parseCurrentSubscriptionDetails({
      plan: {
        kind: 'pro',
        max_active_classrooms: 30,
        max_total_storage_bytes: 1000,
        max_file_size_bytes_per_kind: { image: 1 },
      },
      subscription: { ends_at: '2026-12-12T00:00:00Z' },
      auto_renewal: { renewal_period: 'monthly' },
      latest_automatic_payment: {
        id: 'pay-1',
        created_at: '2026-12-10T00:00:00Z',
        completed_at: '2026-12-10T00:01:00Z',
        cancellation_reason: 'insufficient_funds',
      },
    });

    expect(details.latest_automatic_payment).toMatchObject({
      id: 'pay-1',
      cancellation_reason: 'insufficient_funds',
      kind: 'automatic_subscription',
      amount_roubles: null,
    });
    expect(currentSubscriptionFromDetails(details)).toEqual({
      subscription: { plan_kind: 'pro', ends_at: '2026-12-12T00:00:00Z' },
      auto_renewal: { renewal_period: 'monthly' },
    });
    expect(currentSubscriptionFromDetails({ ...details, subscription: null })).toBeNull();
  });

  it('принимает новые периоды автопродления и сводит акционные к обычным', () => {
    expect(
      parseCurrentSubscription({
        subscription: { plan_kind: 'pro', ends_at: '2026-10-29T00:00:00Z' },
        auto_renewal: { renewal_period: 'quarterly' },
      }).auto_renewal,
    ).toEqual({ renewal_period: 'quarterly' });

    expect(
      parseCurrentSubscription({
        subscription: { plan_kind: 'pro', ends_at: '2026-10-29T00:00:00Z' },
        auto_renewal: { renewal_period: 'semiyearly' },
      }).auto_renewal,
    ).toEqual({ renewal_period: 'semiyearly' });

    expect(
      parseCurrentSubscription({
        subscription: { plan_kind: 'pro', ends_at: '2026-10-29T00:00:00Z' },
        auto_renewal: { renewal_period: 'yearly_discounted' },
      }).auto_renewal,
    ).toEqual({ renewal_period: 'yearly' });

    expect(() =>
      parseCurrentSubscription({
        subscription: { plan_kind: 'pro', ends_at: '2026-10-29T00:00:00Z' },
        auto_renewal: { renewal_period: 'weekly' },
      }),
    ).toThrow('Invalid CurrentSubscription');
  });

  it('разбирает подписку без автопродления', () => {
    expect(
      parseCurrentSubscription({
        subscription: { plan_kind: 'pro', ends_at: '2026-10-29T00:00:00Z' },
        auto_renewal: null,
      }).auto_renewal,
    ).toBeNull();
  });
});

describe('getSubscriptionPaymentStatus', () => {
  it('различает pending, success и cancelled', () => {
    expect(getSubscriptionPaymentStatus(paymentBody)).toBe('pending');
    expect(
      getSubscriptionPaymentStatus({
        ...paymentBody,
        completed_at: '2026-09-29T01:00:00Z',
      }),
    ).toBe('success');
    expect(
      getSubscriptionPaymentStatus({
        ...paymentBody,
        completed_at: '2026-09-29T01:00:00Z',
        cancellation_reason: 'canceled_by_user',
      }),
    ).toBe('cancelled');
    expect(
      getSubscriptionPaymentStatus({
        ...paymentBody,
        cancellation_reason: 'canceled_by_user',
      }),
    ).toBe('cancelled');
  });

  it('принимает отменённый платёж без ссылки на оплату и суммы', () => {
    expect(
      parseSubscriptionPayment({
        id: 'pay-1',
        created_at: '2026-12-01T06:15:00.000Z',
        completed_at: null,
        provider_payment_id: null,
        amount_roubles: null,
        subscription_days: null,
        confirmation_url: null,
        cancellation_reason: 'insufficient_funds',
        kind: 'subscription',
      }),
    ).toEqual({
      id: 'pay-1',
      provider_payment_id: null,
      created_at: '2026-12-01T06:15:00.000Z',
      amount_roubles: null,
      subscription_days: null,
      confirmation_url: null,
      completed_at: null,
      cancellation_reason: 'insufficient_funds',
    });
  });

  it('пустые строки статуса считает отсутствующими', () => {
    expect(
      parseSubscriptionPayment({
        ...paymentBody,
        completed_at: '  ',
        cancellation_reason: '',
      }),
    ).toMatchObject({ completed_at: null, cancellation_reason: null });
  });
});
