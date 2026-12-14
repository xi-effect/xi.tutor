import type { UnpaidInvoiceView, UnpaidRenewalMockScenario, UnpaidRenewalNotice } from './types';

/**
 * Единый переключатель моковых сценариев.
 * В production игнорируется: плашка не показывается, модалка читает платёж из API.
 *
 * - `insufficient_funds` — плашка, карта есть, причина insufficient_funds
 * - `missing_card` — плашка без карты, кнопка «Привязать карту»
 * - `none` — плашки нет; ссылка с mock id говорит, что неоплаченного счёта нет
 * - `already_paid` — плашки нет; ссылка с mock id открывает уже оплаченный счёт
 * - `unknown_payment` — плашки нет; любой payment_id считается неизвестным
 * - `null` — мок выключен: плашку решает v2-подписка, модалка читает GET .../payments/{payment_id}/
 *
 * Пока сценарий задан, модалка не ходит в API. Чужой payment_id в сценариях
 * с известным счётом открывает состояние «счёт не найден».
 */
export const UNPAID_RENEWAL_MOCK_SCENARIO: UnpaidRenewalMockScenario | null = null;

export const UNPAID_RENEWAL_MOCK_PAYMENT_ID = 'mock-unpaid-renewal';

const MOCK_ATTEMPTED_AT = '2026-12-01T06:15:00.000Z';

export const activeUnpaidRenewalMockScenario = (): UnpaidRenewalMockScenario | null =>
  import.meta.env.PROD ? null : UNPAID_RENEWAL_MOCK_SCENARIO;

export const unpaidRenewalNoticeForScenario = (
  scenario: UnpaidRenewalMockScenario | null,
): UnpaidRenewalNotice | null => {
  if (scenario === 'insufficient_funds') {
    return { paymentId: UNPAID_RENEWAL_MOCK_PAYMENT_ID, hasCard: true };
  }

  if (scenario === 'missing_card') {
    return { paymentId: UNPAID_RENEWAL_MOCK_PAYMENT_ID, hasCard: false };
  }

  return null;
};

export type MockInvoiceLookup =
  | { kind: 'api' }
  | { kind: 'not_found' }
  | { kind: 'no_unpaid' }
  | { kind: 'invoice'; invoice: UnpaidInvoiceView };

const invoice = (patch: Partial<UnpaidInvoiceView>): UnpaidInvoiceView => ({
  paymentId: UNPAID_RENEWAL_MOCK_PAYMENT_ID,
  plan: 'pro',
  amountRoubles: 1499,
  subscriptionDays: 30,
  attemptedAt: MOCK_ATTEMPTED_AT,
  status: 'cancelled',
  cancellationReason: 'insufficient_funds',
  card: { maskedPan: '•••• 4242' },
  ...patch,
});

export const lookupMockUnpaidInvoice = (
  scenario: UnpaidRenewalMockScenario | null,
  paymentId: string,
): MockInvoiceLookup => {
  if (!scenario) return { kind: 'api' };
  if (!paymentId || scenario === 'unknown_payment') return { kind: 'not_found' };

  if (scenario === 'none') {
    return paymentId === UNPAID_RENEWAL_MOCK_PAYMENT_ID
      ? { kind: 'no_unpaid' }
      : { kind: 'not_found' };
  }

  if (paymentId !== UNPAID_RENEWAL_MOCK_PAYMENT_ID) return { kind: 'not_found' };

  if (scenario === 'already_paid') {
    return {
      kind: 'invoice',
      invoice: invoice({ status: 'success', cancellationReason: null }),
    };
  }

  if (scenario === 'missing_card') {
    return {
      kind: 'invoice',
      invoice: invoice({ card: null, cancellationReason: 'permission_revoked' }),
    };
  }

  return { kind: 'invoice', invoice: invoice({}) };
};
