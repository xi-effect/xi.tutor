import { getSubscriptionPaymentStatus, type SubscriptionPayment } from 'common.services';
import { billingPeriodFromSubscriptionDays } from 'common.utils';
import type { UnpaidInvoiceView } from './types';

export const invoiceFromSubscriptionPayment = (payment: SubscriptionPayment): UnpaidInvoiceView => {
  const period =
    typeof payment.subscription_days === 'number'
      ? billingPeriodFromSubscriptionDays(payment.subscription_days) === 'year'
        ? 'year'
        : 'month'
      : null;

  return {
    paymentId: payment.id,
    plan: 'pro',
    amountRoubles: payment.amount_roubles,
    period,
    attemptedAt: payment.created_at,
    status: getSubscriptionPaymentStatus(payment),
    cancellationReason: payment.cancellation_reason,
    card: undefined,
  };
};
