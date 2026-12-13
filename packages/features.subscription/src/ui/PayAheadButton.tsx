import { Button } from '@xipkg/button';
import { cn } from '@xipkg/utils';
import {
  buildPeriodQuote,
  isSubscriptionPeriodActive,
  resolveCheckoutPeriodDays,
  useSubscriptionUiStore,
  type CheckoutReturnScreen,
} from 'common.subscription';
import { useCurrentSubscription } from 'common.services';
import { trackSubscriptionPlanSelected } from 'common.utils';
import { useTranslation } from 'react-i18next';
import { offerAnalytics, resolveSubscriptionEntrySource } from '../analytics';

export const PayAheadButton = ({
  returnTo = 'overview',
  block = false,
}: {
  returnTo?: CheckoutReturnScreen;
  block?: boolean;
}) => {
  const { t } = useTranslation('subscription');
  const openCheckout = useSubscriptionUiStore((state) => state.openCheckout);
  const subscriptionQuery = useCurrentSubscription();
  const endsAt = subscriptionQuery.data?.subscription.ends_at;
  const autoRenew = Boolean(
    isSubscriptionPeriodActive(endsAt) && subscriptionQuery.data?.auto_renewal,
  );

  return (
    <Button
      type="button"
      variant="primary"
      size="m"
      className={cn('h-10 rounded-xl px-4 font-medium', block && 'h-12 w-full')}
      onClick={() => {
        const days = resolveCheckoutPeriodDays(
          useSubscriptionUiStore.getState().selectedCheckoutDays,
        );
        trackSubscriptionPlanSelected({
          source: resolveSubscriptionEntrySource(),
          currentPlan: 'pro',
          targetPlan: 'pro',
          wasActive: true,
          hadSubscription: true,
          autoRenewWasOn: autoRenew,
          ...offerAnalytics(buildPeriodQuote(days), autoRenew),
        });
        openCheckout(returnTo);
      }}
    >
      {t('overview.extend')}
    </Button>
  );
};
