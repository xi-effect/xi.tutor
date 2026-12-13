import { getSubscriptionPaymentStatus, type SubscriptionPayment } from 'common.services';
import type { UnpaidInvoiceView } from './types';

export const invoiceFromSubscriptionPayment = (payment: SubscriptionPayment): UnpaidInvoiceView => {
  return {
    paymentId: payment.id,
    plan: 'pro',
    amountRoubles: payment.amount_roubles,
    subscriptionDays: payment.subscription_days,
    attemptedAt: payment.created_at,
    status: getSubscriptionPaymentStatus(payment),
    cancellationReason: payment.cancellation_reason,
    card: undefined,
  };
};
