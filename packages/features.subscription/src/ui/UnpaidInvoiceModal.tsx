import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { Button } from '@xipkg/button';
import { Modal, ModalBody, ModalContent, ModalDescription, ModalTitle } from '@xipkg/modal';
import { cn } from '@xipkg/utils';
import {
  SubscriptionPaymentLookupError,
  SubscriptionQueryKey,
  getSubscriptionPayment,
} from 'common.services';
import {
  ModalCloseIcon,
  formatInAppTimeZone,
  getDateLocale,
  modalBodyClass,
  modalConfirmButtonClass,
  modalContentClass,
  modalDescriptionClass,
  modalFooterClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { useTranslation } from 'react-i18next';
import { subscriptionSettingsSearch } from '../settingsLocation';
import { cancellationReasonI18nKey } from '../unpaidRenewal/cancellationReasons';
import { invoiceFromSubscriptionPayment } from '../unpaidRenewal/invoiceFromPayment';
import { activeUnpaidRenewalMockScenario, lookupMockUnpaidInvoice } from '../unpaidRenewal/mock';
import { readUnpaidInvoicePaymentId, withoutUnpaidInvoiceSearch } from '../unpaidRenewal/search';
import type { UnpaidInvoiceView } from '../unpaidRenewal/types';

type InvoiceScreen =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'not_found' }
  | { kind: 'no_unpaid' }
  | { kind: 'invoice'; invoice: UnpaidInvoiceView };

const detailRowClass = 'flex items-start justify-between gap-4 px-4 py-3';

const formatAmount = (amount: number | null, language: string) => {
  if (amount === null) return '—';

  return new Intl.NumberFormat(language.startsWith('en') ? 'en-US' : 'ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatAttemptedAt = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  return formatInAppTimeZone(
    date,
    { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    getDateLocale(),
  );
};

const InvoiceDetails = ({ invoice }: { invoice: UnpaidInvoiceView }) => {
  const { t, i18n } = useTranslation('subscription');
  const rows: { label: string; value: string; failed?: boolean }[] = [
    { label: t('unpaidInvoice.plan'), value: t('plans.pro') },
    {
      label: t('unpaidInvoice.period'),
      value:
        invoice.subscriptionDays != null
          ? t('checkout.periodOption', { days: invoice.subscriptionDays })
          : '—',
    },
    {
      label: t('unpaidInvoice.amount'),
      value: formatAmount(invoice.amountRoubles, i18n.language),
    },
    { label: t('unpaidInvoice.attemptedAt'), value: formatAttemptedAt(invoice.attemptedAt) },
  ];

  rows.push({
    label: t('unpaidInvoice.paymentStatus'),
    value: t(`unpaidInvoice.statuses.${invoice.status}`),
    failed: invoice.status === 'cancelled',
  });

  if (invoice.cancellationReason) {
    rows.push({
      label: t('unpaidInvoice.reason'),
      value: t(cancellationReasonI18nKey(invoice.cancellationReason)),
    });
  }

  return (
    <dl className="border-border-default divide-border-default m-0 flex flex-col divide-y rounded-2xl border">
      {rows.map((row) => (
        <div key={row.label} className={detailRowClass}>
          <dt className="text-s-base text-text-secondary">{row.label}</dt>
          <dd
            className={cn(
              'text-s-base m-0 text-right font-medium',
              row.failed ? 'text-status-error-text' : 'text-text-primary',
            )}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
};

const invoiceCopy = (
  invoice: UnpaidInvoiceView,
  t: (key: string) => string,
): { title: string; description: string } => {
  if (invoice.status === 'success') {
    return {
      title: t('unpaidInvoice.paidTitle'),
      description: t('unpaidInvoice.paidDescription'),
    };
  }

  if (invoice.status === 'pending') {
    return {
      title: t('unpaidInvoice.pendingTitle'),
      description: t('unpaidInvoice.pendingDescription'),
    };
  }

  if (invoice.card === null) {
    return {
      title: t('unpaidInvoice.title'),
      description: t('unpaidInvoice.descriptionMissingCard'),
    };
  }

  if (!invoice.cancellationReason || invoice.cancellationReason === 'insufficient_funds') {
    return {
      title: t('unpaidInvoice.title'),
      description: t('unpaidInvoice.description'),
    };
  }

  return {
    title: t('unpaidInvoice.title'),
    description: t('unpaidInvoice.descriptionGeneric'),
  };
};

export const UnpaidInvoiceModal = () => {
  const { t } = useTranslation('subscription');
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { callId } = useParams({ strict: false });
  const paymentId = readUnpaidInvoicePaymentId(search);
  const open = paymentId !== null;
  const mockLookup = lookupMockUnpaidInvoice(activeUnpaidRenewalMockScenario(), paymentId ?? '');
  const shouldFetch = open && Boolean(paymentId) && mockLookup.kind === 'api';

  const paymentQuery = useQuery({
    queryKey: [SubscriptionQueryKey.GetPayment, paymentId],
    queryFn: () => getSubscriptionPayment(paymentId ?? ''),
    enabled: shouldFetch,
    retry: false,
  });

  const close = () => {
    void navigate({
      // Параметры поиска различаются между маршрутами, контракт модалки общий.
      // @ts-expect-error TanStack Router search params typing issue
      search: (prev: Record<string, unknown> = {}) => withoutUnpaidInvoiceSearch(prev),
      replace: true,
    });
  };

  const openSubscriptionSettings = () => {
    const current = search && typeof search === 'object' ? (search as Record<string, unknown>) : {};
    const callFromRoute =
      pathname.includes('/call/') && typeof callId === 'string' ? callId : undefined;

    void navigate({
      to: '/settings/$section',
      params: { section: 'subscription' },
      search: subscriptionSettingsSearch(withoutUnpaidInvoiceSearch(current), callFromRoute),
    });
  };

  let screen: InvoiceScreen = { kind: 'not_found' };

  if (!open) {
    screen = { kind: 'not_found' };
  } else if (!paymentId) {
    screen = { kind: 'not_found' };
  } else if (mockLookup.kind === 'invoice') {
    screen = mockLookup;
  } else if (mockLookup.kind === 'no_unpaid') {
    screen = { kind: 'no_unpaid' };
  } else if (mockLookup.kind === 'not_found') {
    screen = { kind: 'not_found' };
  } else if (paymentQuery.isPending) {
    screen = { kind: 'loading' };
  } else if (paymentQuery.isError) {
    screen =
      paymentQuery.error instanceof SubscriptionPaymentLookupError
        ? { kind: 'not_found' }
        : { kind: 'error' };
  } else if (paymentQuery.data) {
    screen = { kind: 'invoice', invoice: invoiceFromSubscriptionPayment(paymentQuery.data) };
  }

  const invoice = screen.kind === 'invoice' ? screen.invoice : null;
  const copy = invoice
    ? invoiceCopy(invoice, t)
    : screen.kind === 'no_unpaid'
      ? { title: t('unpaidInvoice.noneTitle'), description: t('unpaidInvoice.noneDescription') }
      : screen.kind === 'error'
        ? { title: t('unpaidInvoice.errorTitle'), description: t('unpaidInvoice.errorDescription') }
        : screen.kind === 'loading'
          ? { title: t('unpaidInvoice.title'), description: t('unpaidInvoice.loading') }
          : {
              title: t('unpaidInvoice.notFoundTitle'),
              description: t('unpaidInvoice.notFoundDescription'),
            };

  const showPay = invoice?.status === 'cancelled' || invoice?.status === 'pending';
  const bindCard = invoice?.card === null;

  return (
    <Modal open={open} onOpenChange={(next) => !next && close()}>
      <ModalContent className={modalContentClass}>
        <ModalBody
          className={cn(modalBodyClass, 'max-h-[min(720px,calc(100dvh-2rem))] overflow-y-auto')}
        >
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>{copy.title}</ModalTitle>
            <ModalCloseIcon onClick={close} aria-label={t('unpaidInvoice.close')} />
          </div>
          <ModalDescription className={modalDescriptionClass}>{copy.description}</ModalDescription>
          {invoice ? <InvoiceDetails invoice={invoice} /> : null}
          <div className={modalFooterClass}>
            {screen.kind === 'error' ? (
              <Button
                type="button"
                variant="primary"
                size="m"
                className={modalConfirmButtonClass}
                onClick={() => void paymentQuery.refetch()}
              >
                {t('unpaidInvoice.retry')}
              </Button>
            ) : null}
            {showPay ? (
              <Button
                type="button"
                variant="primary"
                size="m"
                className={modalConfirmButtonClass}
                onClick={openSubscriptionSettings}
              >
                {bindCard ? t('unpaidInvoice.bindCard') : t('unpaidInvoice.pay')}
              </Button>
            ) : screen.kind !== 'error' && screen.kind !== 'loading' ? (
              <Button
                type="button"
                variant="primary"
                size="m"
                className={modalConfirmButtonClass}
                onClick={close}
              >
                {t('unpaidInvoice.close')}
              </Button>
            ) : null}
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};
