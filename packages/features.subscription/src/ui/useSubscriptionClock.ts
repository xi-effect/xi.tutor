import { useEffect, useState } from 'react';
import { NEW_YEAR_PROMO_ENDS_AT, NEW_YEAR_PROMO_STARTS_AT } from 'common.subscription';

const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Текущее время, которое обновляется на границе акции, при возврате во вкладку
 * и раз в минуту. Длительно открытое оформление не остаётся на старой цене.
 */
export const useSubscriptionClock = (stopAt?: number): { now: number; refresh: () => void } => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (stopAt !== undefined && now >= stopAt) return;

    const refresh = () => setNow(Date.now());
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);

    const nextBoundary = [Date.parse(NEW_YEAR_PROMO_STARTS_AT), Date.parse(NEW_YEAR_PROMO_ENDS_AT)]
      .filter((time) => time > Date.now())
      .sort((left, right) => left - right)[0];

    const timeout = nextBoundary
      ? window.setTimeout(refresh, Math.min(nextBoundary - Date.now() + 20, MAX_TIMEOUT_MS))
      : 0;
    const interval = window.setInterval(refresh, 60_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      if (timeout) window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [now, stopAt]);

  return { now, refresh: () => setNow(Date.now()) };
};
