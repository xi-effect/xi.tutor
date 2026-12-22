import { useState } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { Button } from '@xipkg/button';
import { DrawerClose } from '@xipkg/drawer';
import { Close } from '@xipkg/icons';
import { Modal, ModalBody, ModalContent, ModalDescription, ModalTitle } from '@xipkg/modal';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { cn } from '@xipkg/utils';
import { useCurrentSubscription } from 'common.services';
import {
  buildPeriodQuote,
  defaultPeriodDays,
  formatRub,
  isNewYearPromoActive,
  isSubscriptionPeriodActive,
  offeredPeriodDays,
  readPeriodDays,
  useSubscriptionUiStore,
  type CatalogPeriodDays,
} from 'common.subscription';
import { ModalCloseIcon, modalContentClass, modalHeaderRowClass, modalTitleClass } from 'common.ui';
import { setSubscriptionAnalyticsSource } from 'common.utils';
import { withoutUnpaidInvoiceSearch } from 'features.subscription';
import { rememberSettingsReturn } from 'modules.profile/sections';
import { useTranslation } from 'react-i18next';
import { withoutNewYearPromoSearch } from './newYearPromoSearch';
import { useSettingsSearch } from './useSettingsSearch';
import './newYearPromoMotion.css';

const snowflake = '/assets/snowflackes/SnowflakeBundle-01.svg';
const DISMISS_STORAGE_KEY = 'navigation.new-year-promo-2026.dismissed';

const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

const Snowflake = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn('inline-block size-5 shrink-0 bg-white', className)}
    style={{ mask: `url(${snowflake}) center / contain no-repeat` }}
  />
);

export type OpenNewYearPromo = (trigger: HTMLButtonElement) => void;

export const NewYearPromoNotice = ({
  onOpen,
  mobile = false,
}: {
  onOpen: OpenNewYearPromo;
  mobile?: boolean;
}) => {
  const { t } = useTranslation('navigation');
  const [dismissed, setDismissed] = useState(readDismissed);

  if (dismissed) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {
      // Скрываем плашку и при недоступном хранилище.
    }
    setDismissed(true);
  };

  const button = (
    <button
      type="button"
      aria-label={t('newYearPromo.title')}
      aria-haspopup="dialog"
      onClick={(event) => onOpen(event.currentTarget)}
      className="new-year-promo-trigger hover:bg-brand-90 active:bg-brand-100 text-s-base flex h-10 min-w-0 flex-1 cursor-pointer appearance-none items-center gap-2 overflow-hidden rounded-l-2xl border-0 bg-transparent pr-1 pl-3 text-left font-semibold transition-colors group-data-[collapsible=icon]:size-10 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:rounded-2xl group-data-[collapsible=icon]:px-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
    >
      <Snowflake className="new-year-promo-trigger-flake" />
      <span className="min-w-0 overflow-hidden whitespace-nowrap text-white transition-[opacity,transform] delay-200 duration-150 ease-out group-data-[collapsible=icon]:w-0 group-data-[collapsible=icon]:-translate-x-1 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:delay-0 group-data-[collapsible=icon]:duration-0 motion-reduce:transition-none">
        {t('newYearPromo.title')}
      </span>
    </button>
  );
  return (
    <div className="bg-brand-80 flex h-10 w-full rounded-2xl group-data-[collapsible=icon]:size-10">
      {mobile ? <DrawerClose asChild>{button}</DrawerClose> : button}
      <button
        type="button"
        aria-label={t('newYearPromo.dismiss')}
        onClick={dismiss}
        className="hover:bg-brand-90 active:bg-brand-100 flex h-full w-10 shrink-0 cursor-pointer appearance-none items-center justify-center rounded-r-2xl border-0 bg-transparent p-0 transition-colors group-data-[collapsible=icon]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
      >
        <Close aria-hidden size="sm" className="fill-white" />
      </button>
    </div>
  );
};

const NewYearPromoOffer = ({
  now,
  onContinue,
}: {
  now: number;
  onContinue: (days: CatalogPeriodDays) => void;
}) => {
  const { t, i18n } = useTranslation(['navigation', 'subscription']);
  const { data: subscription } = useCurrentSubscription();
  const [selectedDays, setSelectedDays] = useState(() => defaultPeriodDays(now));
  const hasActiveSubscription = isSubscriptionPeriodActive(subscription?.subscription.ends_at, now);
  const quotes = offeredPeriodDays(now)
    .map((days) => buildPeriodQuote(days, now))
    .filter((quote) => quote.promoDiscountRub > 0);
  const quote = quotes.find(({ days }) => days === selectedDays) ?? quotes[0];
  const formatPrice = (amount: number) => formatRub(amount, i18n.language);
  if (!quote) return null;

  return (
    <>
      <SwitcherAnimate
        layoutId="navigation-new-year-promo-period"
        tabs={quotes.map(({ days }) => ({
          id: String(days),
          label: t('newYearPromo.days', { count: days }),
        }))}
        activeTab={String(quote.days)}
        onChange={(id) => {
          const days = readPeriodDays(id);
          if (days) setSelectedDays(days);
        }}
        className="bg-background-subtle w-full"
        tabClassName="min-w-0 flex-1 justify-center px-1.5 text-sm whitespace-nowrap sm:px-3"
        indicatorClassName="rounded-lg"
      />

      <section
        aria-live="polite"
        aria-atomic="true"
        className="border-status-info-accent/20 bg-status-info-background text-status-info-text relative overflow-hidden rounded-2xl border p-4 sm:p-5"
      >
        <div aria-hidden className="pointer-events-none absolute -top-2 -right-4 h-32 w-40">
          <div className="absolute -top-3 -right-1 opacity-10">
            <Snowflake className="new-year-promo-flake new-year-promo-flake-main bg-status-info-accent size-28" />
          </div>
          <div className="absolute top-7 right-24 opacity-[0.12]">
            <Snowflake className="new-year-promo-flake new-year-promo-flake-side bg-status-info-accent size-6" />
          </div>
          <div className="absolute top-21 right-14 opacity-[0.08]">
            <Snowflake className="new-year-promo-flake new-year-promo-flake-small bg-status-info-accent size-8" />
          </div>
        </div>
        <dl className="relative m-0 flex flex-col gap-2">
          <div className="text-s-base flex flex-wrap items-baseline justify-between gap-x-3">
            <dt>{t('newYearPromo.regularPrice')}</dt>
            <dd className="m-0 shrink-0 tabular-nums">
              <span key={quote.days} className="new-year-promo-value inline-block line-through">
                {formatPrice(quote.regularRub)}
              </span>
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <dt className="text-s-base font-semibold">{t('newYearPromo.promoPrice')}</dt>
            <dd className="m-0 shrink-0 text-2xl font-semibold tabular-nums">
              <span key={quote.days} className="new-year-promo-value inline-block">
                {formatPrice(quote.chargeRub)}
              </span>
            </dd>
          </div>
        </dl>
        <p className="text-xs-base bg-status-info-accent/10 relative mt-3 inline-flex rounded-lg px-2.5 py-1 font-semibold">
          <span key={quote.days} className="new-year-promo-value">
            {t('newYearPromo.savings', { amount: formatPrice(quote.promoDiscountRub) })}
          </span>
        </p>
      </section>

      <p className="text-text-secondary text-s-base m-0">{t('newYearPromo.renewal')}</p>
      {hasActiveSubscription && (
        <p className="text-text-primary bg-background-subtle text-s-base m-0 rounded-xl p-3">
          {t('newYearPromo.payAhead')}
        </p>
      )}

      <Button
        type="button"
        variant="primary"
        size="m"
        className="h-11 w-full rounded-xl font-semibold"
        onClick={() => onContinue(quote.days)}
      >
        {t('newYearPromo.continue')}
      </Button>
    </>
  );
};

type ModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  now: number;
  refresh: () => void;
  restoreFocus: () => void;
};

export const NewYearPromoModal = ({
  open,
  onOpenChange,
  now,
  refresh,
  restoreFocus,
}: ModalProps) => {
  const { t } = useTranslation(['navigation', 'subscription']);
  const { pathname, search } = useLocation();
  const settingsSearch = useSettingsSearch();
  const navigate = useNavigate();

  const goToCheckout = (days: CatalogPeriodDays) => {
    const quote = buildPeriodQuote(days, Date.now());
    if (!isNewYearPromoActive() || quote.promoDiscountRub <= 0) {
      refresh();
      onOpenChange(false);
      return;
    }
    const returnSearch = withoutNewYearPromoSearch(
      withoutUnpaidInvoiceSearch(search as Record<string, unknown>),
    );
    rememberSettingsReturn(pathname, returnSearch);
    setSubscriptionAnalyticsSource('new_year_promo');
    useSubscriptionUiStore.getState().setAnalyticsSource('new_year_promo');
    onOpenChange(false);
    void navigate({
      to: '/settings/$section',
      params: { section: 'subscription' },
      search: { ...settingsSearch, period: quote.renewalApiPeriod },
    });
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        className={cn(
          modalContentClass,
          'w-[calc(100%-2rem)] max-w-[520px] motion-reduce:animate-none sm:w-full',
        )}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <ModalBody className="flex min-w-0 flex-col gap-4 overflow-y-auto p-5 sm:p-6">
          <div>
            <div className={modalHeaderRowClass}>
              <ModalTitle className={modalTitleClass}>{t('newYearPromo.title')}</ModalTitle>
              <ModalCloseIcon onClick={() => onOpenChange(false)} aria-label={t('close')} />
            </div>
            <ModalDescription className="text-text-secondary text-s-base mt-2">
              {t('newYearPromo.description')} {t('checkout.promoUntil', { ns: 'subscription' })}.
            </ModalDescription>
          </div>
          <NewYearPromoOffer now={now} onContinue={goToCheckout} />
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};
