import { formatMoney } from 'features.charts';
import { getDateLocale } from 'common.ui';
import { useTranslation } from 'react-i18next';
import { AnalyticsKpiCard } from './AnalyticsKpiCard';
import type { AnalyticsNowStats } from './mapAllTimeStatistics';

export const AnalyticsKpiRow = ({
  awaitingPayment,
  awaitingConfirmation,
  studentsWithOpenInvoices,
}: AnalyticsNowStats) => {
  const { t } = useTranslation('payments');
  const locale = getDateLocale();

  return (
    <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <AnalyticsKpiCard
        title={t('analytics.kpi.awaitingPayment')}
        hint={t('analytics.hints.now')}
        value={formatMoney(awaitingPayment.amount, locale)}
        caption={t('analytics.kpi.invoicesCount', { count: awaitingPayment.count })}
      />
      <AnalyticsKpiCard
        title={t('analytics.kpi.awaitingConfirmation')}
        hint={t('analytics.hints.now')}
        value={formatMoney(awaitingConfirmation.amount, locale)}
        caption={t('analytics.kpi.invoicesCount', { count: awaitingConfirmation.count })}
      />
      <AnalyticsKpiCard
        title={t('analytics.kpi.openStudents')}
        hint={t('analytics.hints.now')}
        value={t('analytics.kpi.openStudentsValue', { count: studentsWithOpenInvoices })}
      />
    </div>
  );
};
