import { useState } from 'react';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { useMediaQuery } from '@xipkg/utils';
import { useGetTutorPaymentsList } from 'common.services';
import type { InvoiceSearchFilters } from 'common.api';
import type { StudentPaymentT } from 'common.types';
import { useTranslation } from 'react-i18next';
import { AnalyticsInvoicesTable } from './AnalyticsInvoicesTable';

type AnalyticsListTab = 'payment' | 'confirmation';

const LIST_FILTERS: Record<AnalyticsListTab, InvoiceSearchFilters> = {
  payment: { statuses: ['wf_sender_confirmation'] },
  confirmation: { statuses: ['wf_receiver_confirmation'] },
};

const asPayments = (data: unknown): StudentPaymentT[] =>
  Array.isArray(data) ? (data as StudentPaymentT[]) : [];

const attentionSwitcherTrackClass =
  'bg-background-subtle h-auto w-fit shrink-0 justify-start gap-0.5 rounded-lg p-1';

const attentionSwitcherTabClass =
  'h-auto flex-none rounded-md px-2.5 py-1 text-[13px] leading-5 data-[state=inactive]:text-text-secondary data-[state=inactive]:hover:text-text-secondary data-[state=active]:text-text-primary data-[state=active]:hover:text-text-primary';

const attentionSwitcherIndicatorClass =
  'rounded-md bg-background-surface shadow-[0px_1px_2px_0px_rgba(0,0,0,0.05)]';

type AnalyticsAttentionProps = {
  onViewInvoice: (payment: StudentPaymentT) => void;
};

export const AnalyticsAttention = ({ onViewInvoice }: AnalyticsAttentionProps) => {
  const { t } = useTranslation('payments');
  const isMobile = useMediaQuery('(max-width: 960px)');
  const [listTab, setListTab] = useState<AnalyticsListTab>('payment');
  const payment = useGetTutorPaymentsList({ filters: LIST_FILTERS.payment });
  const confirmation = useGetTutorPaymentsList({ filters: LIST_FILTERS.confirmation });
  const activeQuery = listTab === 'payment' ? payment : confirmation;
  const tabs = [
    { id: 'payment', label: t('analytics.kpi.awaitingPayment') },
    { id: 'confirmation', label: t('analytics.kpi.awaitingConfirmation') },
  ];

  return (
    <section
      className={
        isMobile
          ? 'bg-background-surface flex shrink-0 flex-col gap-4 rounded-2xl p-5'
          : 'bg-background-surface flex min-h-0 flex-1 flex-col gap-4 rounded-2xl p-5'
      }
    >
      <div className="flex shrink-0 flex-col gap-3">
        <div className="flex min-h-9 flex-wrap items-center gap-3">
          <h2 className="text-l-base text-text-primary font-medium">
            {t('analytics.attention.title')}
          </h2>
          <SwitcherAnimate
            tabs={tabs}
            activeTab={listTab}
            onChange={(tabId) => {
              if (tabId === 'payment' || tabId === 'confirmation') {
                setListTab(tabId);
              }
            }}
            className={attentionSwitcherTrackClass}
            tabClassName={attentionSwitcherTabClass}
            indicatorClassName={attentionSwitcherIndicatorClass}
          />
        </div>
        <p className="text-s-base text-text-secondary">
          {t(
            listTab === 'payment'
              ? 'analytics.attention.paymentMeaning'
              : 'analytics.attention.confirmationMeaning',
          )}
        </p>
      </div>
      <div className={isMobile ? 'flex shrink-0 flex-col' : 'flex min-h-0 flex-1 flex-col'}>
        <AnalyticsInvoicesTable
          items={asPayments(activeQuery.data)}
          isLoading={activeQuery.isLoading}
          isError={activeQuery.isError}
          isFetching={activeQuery.isFetching}
          showApprove={listTab === 'confirmation'}
          emptyTitle={t(
            listTab === 'payment'
              ? 'analytics.attention.emptyPaymentTitle'
              : 'analytics.attention.emptyConfirmationTitle',
          )}
          emptyDescription={t(
            listTab === 'payment'
              ? 'analytics.attention.emptyPaymentDescription'
              : 'analytics.attention.emptyConfirmationDescription',
          )}
          onRetry={() => {
            void activeQuery.refetch();
          }}
          onViewInvoice={onViewInvoice}
        />
      </div>
    </section>
  );
};
