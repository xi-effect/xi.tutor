import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  SubscriptionQueryKey,
  subscriptionQueryKeys,
  type CurrentSubscriptionDetails,
} from 'common.api';
import { toSubscriptionBillingPeriod, trackSubscriptionAutoRenewDisabled } from 'common.utils';
import { useCurrentUser } from '../user';
import { deleteCurrentAutoRenewal } from './subscriptionApi';

export const useDeleteAutoRenewal = () => {
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();

  return useMutation({
    mutationFn: deleteCurrentAutoRenewal,
    onSuccess: async () => {
      if (typeof user?.id === 'number') {
        const details = queryClient.getQueryData<CurrentSubscriptionDetails>(
          subscriptionQueryKeys.currentSubscriptionDetails(user.id),
        );
        const billingPeriod = toSubscriptionBillingPeriod(details?.auto_renewal?.renewal_period);
        if (billingPeriod) {
          trackSubscriptionAutoRenewDisabled({
            plan: details?.plan.kind ?? 'pro',
            billingPeriod,
          });
        }
      }

      await queryClient.invalidateQueries({
        queryKey: [SubscriptionQueryKey.CurrentSubscriptionDetails],
      });
    },
  });
};
