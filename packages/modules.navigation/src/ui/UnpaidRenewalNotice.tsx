import { useState } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { cn } from '@xipkg/utils';
import {
  useUnpaidRenewalNotice,
  withUnpaidInvoiceSearch,
  withoutUnpaidInvoiceSearch,
} from 'features.subscription';
import { useTranslation } from 'react-i18next';
import { rememberSettingsReturn } from 'modules.profile/sections';
import { useMenuStore } from '../store';
import { useSettingsSearch } from './useSettingsSearch';

const cardClassName =
  'border-red-100 bg-status-error-background text-status-error-text relative rounded-2xl border p-3';

const actionClassName =
  'text-status-error-text text-xs-base bg-transparent hover:bg-red-100/10 inline-flex h-7 cursor-pointer items-center rounded-lg border border-red-100 px-2.5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-100';

const UnpaidRenewalNoticeCard = ({
  className,
  bindCard,
  onDetails,
  onPay,
}: {
  className?: string;
  bindCard: boolean;
  onDetails: () => void;
  onPay: () => void;
}) => {
  const { t } = useTranslation('navigation');

  return (
    <div className={cn(cardClassName, className)} role="status">
      <p className="text-s-base font-semibold">{t('unpaidRenewal.title')}</p>
      <p className="text-xs-base mt-1 leading-snug">{t('unpaidRenewal.description')}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" onClick={onDetails} className={actionClassName}>
          {t('unpaidRenewal.details')}
        </button>
        <button type="button" onClick={onPay} className={actionClassName}>
          {bindCard ? t('unpaidRenewal.bindCard') : t('unpaidRenewal.pay')}
        </button>
      </div>
    </div>
  );
};

const CollapsedUnpaidRenewalNotice = ({
  bindCard,
  onDetails,
  onPay,
}: {
  bindCard: boolean;
  onDetails: () => void;
  onPay: () => void;
}) => {
  const { t } = useTranslation('navigation');
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('unpaidRenewal.title')}
          className="bg-status-error-background text-m-base hidden size-10 shrink-0 items-center justify-center rounded-2xl border border-red-100 font-semibold text-red-100 group-data-[collapsible=icon]:flex"
        >
          !
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="end"
        sideOffset={12}
        className="z-50 w-[260px] rounded-2xl border-0 bg-transparent p-0 shadow-none"
      >
        <UnpaidRenewalNoticeCard
          bindCard={bindCard}
          onDetails={() => {
            setOpen(false);
            onDetails();
          }}
          onPay={() => {
            setOpen(false);
            onPay();
          }}
        />
      </PopoverContent>
    </Popover>
  );
};

export const UnpaidRenewalNotice = ({
  className,
  collapsedFallback = true,
  onNavigate,
}: {
  className?: string;
  collapsedFallback?: boolean;
  onNavigate?: () => void;
}) => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const settingsSearch = useSettingsSearch();
  const closeMenu = useMenuStore((state) => state.close);
  const notice = useUnpaidRenewalNotice();

  if (!notice) return null;

  const currentSearch =
    search && typeof search === 'object' ? (search as Record<string, unknown>) : {};

  const openDetails = () => {
    onNavigate?.();
    closeMenu();
    void navigate({
      // @ts-expect-error TanStack Router search params typing issue
      search: (prev: Record<string, unknown> = {}) =>
        withUnpaidInvoiceSearch(prev, notice.paymentId),
    });
  };

  const openSubscriptionSettings = () => {
    const returnSearch = withoutUnpaidInvoiceSearch(currentSearch);
    rememberSettingsReturn(pathname, returnSearch);
    onNavigate?.();
    closeMenu();
    void navigate({
      to: '/settings/$section',
      params: { section: 'subscription' },
      search: settingsSearch,
    });
  };

  return (
    <>
      <UnpaidRenewalNoticeCard
        className={cn(collapsedFallback && 'group-data-[collapsible=icon]:hidden', className)}
        bindCard={!notice.hasCard}
        onDetails={openDetails}
        onPay={openSubscriptionSettings}
      />
      {collapsedFallback ? (
        <CollapsedUnpaidRenewalNotice
          bindCard={!notice.hasCard}
          onDetails={openDetails}
          onPay={openSubscriptionSettings}
        />
      ) : null}
    </>
  );
};
