import {
  overlayMonetizationQuery,
  resolveMonetizationPlan,
  useMonetizationDevStore,
} from './monetizationDevtools';
import { useCurrentSubscriptionDetails } from './useCurrentSubscriptionDetails';

export const useCurrentPlan = (options?: { enabled?: boolean }) => {
  const query = useCurrentSubscriptionDetails(options, (details) => details.plan);
  const override = useMonetizationDevStore((state) => state.override);
  const plan = resolveMonetizationPlan(query.data, override);

  if (!plan || plan === query.data) return query;

  return overlayMonetizationQuery(query, plan, true);
};
