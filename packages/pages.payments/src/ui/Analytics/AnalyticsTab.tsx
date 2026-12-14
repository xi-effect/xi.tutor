import { Button } from '@xipkg/button';
import { cn, useMediaQuery } from '@xipkg/utils';
import { useGetTutorRecipientInvoiceStatistics } from 'common.services';
import type { StudentPaymentT } from 'common.types';
import { useTranslation } from 'react-i18next';
import { AnalyticsAttention } from './AnalyticsAttention';
import { AnalyticsKpiRow } from './AnalyticsKpiRow';
import { AnalyticsSkeleton } from './AnalyticsSkeleton';
import { mapAllTimeStatistics } from './mapAllTimeStatistics';

type AnalyticsTabProps = {
  onViewInvoice: (payment: StudentPaymentT) => void;
};

export const AnalyticsTab = ({ onViewInvoice }: AnalyticsTabProps) => {
  const { t } = useTranslation('payments');
  const isMobile = useMediaQuery('(max-width: 960px)');
  const { data, isLoading, isError, refetch, isFetching } = useGetTutorRecipientInvoiceStatistics();

  const stats = data ? mapAllTimeStatistics(data) : null;

  return (
    <div
      className={cn(
        'flex h-full min-h-0 w-full flex-1 flex-col gap-5',
        isMobile && 'overflow-y-auto pb-4',
      )}
    >
      <div className="flex w-full min-w-0 shrink-0 flex-col gap-5">
        {isLoading ? (
          <AnalyticsSkeleton />
        ) : isError || !stats ? (
          <div className="bg-background-surface flex flex-col items-start gap-3 rounded-2xl p-5">
            <p className="text-l-base text-text-primary font-medium">
              {t('analytics.loadErrorTitle')}
            </p>
            <p className="text-s-base text-text-secondary max-w-md">
              {t('analytics.loadErrorDescription')}
            </p>
            <Button
              type="button"
              variant="none"
              className="bg-background-page hover:bg-background-subtle text-xs-base text-text-primary h-8 rounded-lg px-4 font-medium"
              disabled={isFetching}
              onClick={() => {
                void refetch();
              }}
            >
              {t('analytics.retry')}
            </Button>
          </div>
        ) : (
          <AnalyticsKpiRow
            awaitingPayment={stats.awaitingPayment}
            awaitingConfirmation={stats.awaitingConfirmation}
            studentsWithOpenInvoices={stats.studentsWithOpenInvoices}
          />
        )}
      </div>
      <AnalyticsAttention onViewInvoice={onViewInvoice} />
    </div>
  );
};
