import { isFailedAutomaticRenewalNoticeDue } from 'common.subscription';
import type { UnpaidRenewalNotice } from './types';

type SubscriptionNoticeSource = {
  subscription: { ends_at: string } | null;
  auto_renewal: unknown | null;
  latest_automatic_payment: {
    id: string;
    created_at: string;
    completed_at: string | null;
    cancellation_reason: string | null;
  } | null;
};

/** Красная плашка берёт платёж из v2-подписки. Карты в ответе нет, поэтому кнопка — «Оплатить». */
export const unpaidRenewalNoticeFromDetails = (
  details: SubscriptionNoticeSource | undefined,
  now = Date.now(),
): UnpaidRenewalNotice | null => {
  const payment = details?.latest_automatic_payment;
  if (!details || !payment) return null;

  const due = isFailedAutomaticRenewalNoticeDue(
    {
      endsAt: details.subscription?.ends_at,
      autoRenewalEnabled: details.auto_renewal !== null,
      payment: {
        createdAt: payment.created_at,
        completedAt: payment.completed_at,
        cancellationReason: payment.cancellation_reason,
      },
    },
    now,
  );

  if (!due) return null;

  return { paymentId: payment.id, hasCard: true };
};
