import { useEffect, useState } from 'react';
import { useCurrentSubscriptionDetails, useCurrentUser } from 'common.services';
import {
  FAILED_AUTOMATIC_PAYMENT_NOTICE_WINDOW_MS,
  SUBSCRIPTION_EXPIRY_NOTICE_WINDOW_MS,
} from 'common.subscription';
import { activeUnpaidRenewalMockScenario, unpaidRenewalNoticeForScenario } from './mock';
import { unpaidRenewalNoticeFromDetails } from './notice';
import type { UnpaidRenewalNotice } from './types';

const useFailedRenewalNow = (endsAt: string | undefined, createdAt: string | undefined) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const end = endsAt ? new Date(endsAt).getTime() : Number.NaN;
    const created = createdAt ? new Date(createdAt).getTime() : Number.NaN;
    const targets = [
      end - SUBSCRIPTION_EXPIRY_NOTICE_WINDOW_MS,
      end,
      created + FAILED_AUTOMATIC_PAYMENT_NOTICE_WINDOW_MS,
    ].filter((target) => Number.isFinite(target) && target > Date.now());

    if (targets.length === 0) return;

    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(...targets) - Date.now());
    return () => window.clearTimeout(timer);
  }, [createdAt, endsAt, now]);

  return now;
};

/**
 * Красная плашка репетитора.
 * Dev-сценарий, если он задан, перекрывает API. Иначе состояние читается из v2-подписки.
 */
export const useUnpaidRenewalNotice = (): UnpaidRenewalNotice | null => {
  const { data: user } = useCurrentUser();
  const detailsQuery = useCurrentSubscriptionDetails();
  const scenario = activeUnpaidRenewalMockScenario();
  const details = scenario ? undefined : detailsQuery.data;
  const now = useFailedRenewalNow(
    details?.subscription?.ends_at,
    details?.latest_automatic_payment?.created_at,
  );

  if (user?.default_layout !== 'tutor') return null;
  if (scenario) return unpaidRenewalNoticeForScenario(scenario);

  return unpaidRenewalNoticeFromDetails(details, now);
};
