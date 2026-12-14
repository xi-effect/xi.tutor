import { currentSubscriptionFromDetails } from 'common.api';
import {
  overlayMonetizationQuery,
  resolveMonetizationSubscription,
  useMonetizationDevStore,
} from './monetizationDevtools';
import { useCurrentSubscriptionDetails } from './useCurrentSubscriptionDetails';

export const useCurrentSubscription = (options?: { enabled?: boolean }) => {
  const query = useCurrentSubscriptionDetails(options, currentSubscriptionFromDetails);
  const override = useMonetizationDevStore((state) => state.override);
  const subscription = resolveMonetizationSubscription(query.data, override);

  if (subscription === query.data || subscription === undefined) return query;

  return overlayMonetizationQuery(query, subscription, true);
};
