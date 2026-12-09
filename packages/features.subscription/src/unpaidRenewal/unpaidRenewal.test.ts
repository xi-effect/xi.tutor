import { describe, expect, it } from 'vitest';
import { cancellationReasonI18nKey } from './cancellationReasons';
import { unpaidRenewalNoticeFromDetails } from './notice';
import {
  lookupMockUnpaidInvoice,
  unpaidRenewalNoticeForScenario,
  UNPAID_RENEWAL_MOCK_PAYMENT_ID,
} from './mock';
import { readUnpaidInvoicePaymentId, withoutUnpaidInvoiceSearch } from './search';

describe('неоплаченное автопродление', () => {
  it('показывает плашку только для неуспешных сценариев', () => {
    expect(unpaidRenewalNoticeForScenario('insufficient_funds')).toEqual({
      paymentId: UNPAID_RENEWAL_MOCK_PAYMENT_ID,
      hasCard: true,
    });
    expect(unpaidRenewalNoticeForScenario('missing_card')?.hasCard).toBe(false);
    expect(unpaidRenewalNoticeForScenario('none')).toBeNull();
    expect(unpaidRenewalNoticeForScenario('already_paid')).toBeNull();
    expect(unpaidRenewalNoticeForScenario('unknown_payment')).toBeNull();
    expect(unpaidRenewalNoticeForScenario(null)).toBeNull();
  });

  it('разводит моковые состояния счёта и не зовёт API, пока сценарий включён', () => {
    expect(lookupMockUnpaidInvoice(null, UNPAID_RENEWAL_MOCK_PAYMENT_ID).kind).toBe('api');
    expect(
      lookupMockUnpaidInvoice('insufficient_funds', UNPAID_RENEWAL_MOCK_PAYMENT_ID),
    ).toMatchObject({
      kind: 'invoice',
      invoice: { cancellationReason: 'insufficient_funds', card: { maskedPan: '•••• 4242' } },
    });
    expect(lookupMockUnpaidInvoice('missing_card', UNPAID_RENEWAL_MOCK_PAYMENT_ID)).toMatchObject({
      kind: 'invoice',
      invoice: { card: null, cancellationReason: 'permission_revoked' },
    });
    expect(lookupMockUnpaidInvoice('none', UNPAID_RENEWAL_MOCK_PAYMENT_ID).kind).toBe('no_unpaid');
    expect(lookupMockUnpaidInvoice('already_paid', UNPAID_RENEWAL_MOCK_PAYMENT_ID)).toMatchObject({
      kind: 'invoice',
      invoice: { status: 'success', cancellationReason: null },
    });
    expect(lookupMockUnpaidInvoice('unknown_payment', UNPAID_RENEWAL_MOCK_PAYMENT_ID).kind).toBe(
      'not_found',
    );
    expect(lookupMockUnpaidInvoice('insufficient_funds', 'other-id').kind).toBe('not_found');
  });

  it('читает и снимает только параметры модалки', () => {
    expect(
      readUnpaidInvoicePaymentId({
        modal: 'cancelled-automatic-payment',
        payment_id: ' pay-1 ',
        call: 'room',
      }),
    ).toBe('pay-1');
    expect(readUnpaidInvoicePaymentId({ payment_id: 'pay-1' })).toBeNull();
    expect(
      readUnpaidInvoicePaymentId({ modal: 'cancelled-automatic-payment', payment_id: 123 }),
    ).toBe('123');

    expect(
      withoutUnpaidInvoiceSearch({
        modal: 'cancelled-automatic-payment',
        payment_id: 'pay-1',
        call: 'room',
        period: 'month',
      }),
    ).toEqual({ call: 'room', period: 'month' });
    expect(withoutUnpaidInvoiceSearch({ payment_id: 'pay-1', call: 'room' })).toEqual({
      payment_id: 'pay-1',
      call: 'room',
    });
  });

  it('переводит известную причину ЮKassa и оставляет запасной ключ для неизвестной', () => {
    expect(cancellationReasonI18nKey('insufficient_funds')).toBe(
      'unpaidInvoice.reasons.insufficient_funds',
    );
    expect(cancellationReasonI18nKey('not_a_reason')).toBe('unpaidInvoice.reasons.unknown');
    expect(cancellationReasonI18nKey(null)).toBe('unpaidInvoice.reasons.unknown');
  });

  it('берёт красную плашку из свежего отклонённого автоплатежа', () => {
    const now = Date.parse('2026-12-10T12:00:00Z');
    const details = {
      subscription: { ends_at: '2026-12-12T12:00:00Z' },
      auto_renewal: { renewal_period: 'monthly' as const },
      latest_automatic_payment: {
        id: 'pay-1',
        created_at: '2026-12-09T12:00:00Z',
        completed_at: '2026-12-09T12:01:00Z',
        cancellation_reason: 'insufficient_funds',
      },
    };

    expect(unpaidRenewalNoticeFromDetails(details, now)).toEqual({
      paymentId: 'pay-1',
      hasCard: true,
    });
    expect(
      unpaidRenewalNoticeFromDetails(
        {
          ...details,
          latest_automatic_payment: {
            ...details.latest_automatic_payment,
            completed_at: null,
          },
        },
        now,
      ),
    ).toBeNull();
    expect(unpaidRenewalNoticeFromDetails({ ...details, subscription: null }, now)).toBeNull();
  });
});
