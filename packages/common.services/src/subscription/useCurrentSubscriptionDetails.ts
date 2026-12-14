import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { subscriptionQueryKeys, type CurrentSubscriptionDetails } from 'common.api';
import { getCurrentSubscriptionDetails } from './subscriptionApi';
import { BILLING_QUERY_FRESHNESS, useTutorBillingScope } from './useTutorBillingScope';

export function useCurrentSubscriptionDetails(options?: {
  enabled?: boolean;
}): UseQueryResult<CurrentSubscriptionDetails>;
export function useCurrentSubscriptionDetails<T>(
  options: { enabled?: boolean } | undefined,
  select: (details: CurrentSubscriptionDetails) => T,
): UseQueryResult<T>;
export function useCurrentSubscriptionDetails<T>(
  options?: { enabled?: boolean },
  select?: (details: CurrentSubscriptionDetails) => T,
) {
  const { userId, enabled } = useTutorBillingScope(options?.enabled ?? true);

  return useQuery({
    queryKey:
      userId === null
        ? (['currentSubscriptionDetails', 'anonymous'] as const)
        : subscriptionQueryKeys.currentSubscriptionDetails(userId),
    queryFn: getCurrentSubscriptionDetails,
    select,
    enabled,
    retry: 2,
    ...BILLING_QUERY_FRESHNESS,
  });
}
