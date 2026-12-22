import { useEffect, useRef, useState } from 'react';
import { Button } from '@xipkg/button';
import { Checkbox } from '@xipkg/checkbox';
import { ArrowLeft } from '@xipkg/icons';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { cn } from '@xipkg/utils';
import { useSearch } from '@tanstack/react-router';
import {
  buildPeriodQuote,
  defaultPeriodDays,
  formatRub,
  isNewYearPromoActive,
  isSubscriptionPeriodActive,
  offeredPeriodDays,
  paymentMatchesQuote,
  periodQuoteKey,
  previewSubscriptionAccessEndsAt,
  readPeriodDays,
  resolveCheckoutPeriodDays,
  useSubscriptionUiStore,
  type CatalogPeriodDays,
  type PeriodQuoteOptions,
} from 'common.subscription';
import { useCreateSubscriptionPayment, useCurrentSubscription } from 'common.services';
import { getAppLanguage, useAppTimeZone } from 'common.ui';
import {
  mapSubscriptionCheckoutFailure,
  trackSubscriptionBillingPeriodChanged,
  trackSubscriptionCheckoutFailed,
  trackSubscriptionCheckoutStarted,
  trackSubscriptionPaymentRedirected,
} from 'common.utils';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { offerAnalytics, useSubscriptionPurchaseContext } from '../analytics';
import { isConfirmationUrl } from '../pendingPayment';
import { formatRenewalDate } from '../utils/dates';
import { NewYearPromoBanner } from './NewYearPromoBanner';
import { useSubscriptionClock } from './useSubscriptionClock';

const readStatus = (error: unknown): number | undefined => {
  if (!error || typeof error !== 'object' || !('response' in error)) return undefined;
  const status = (error as { response?: { status?: number } }).response?.status;
  return typeof status === 'number' ? status : undefined;
};

const discountAmount = (amount: number, locale: string) => `−${formatRub(amount, locale)}`;

export const SubscriptionCheckout = () => {
  const { t } = useTranslation('subscription');
  const reduceMotion = useReducedMotion();
  useAppTimeZone();
  const locale = getAppLanguage() === 'en' ? 'en-US' : 'ru-RU';
  const search = useSearch({ strict: false }) as { period?: string };
  const { now, refresh } = useSubscriptionClock();
  const [serverPromoEnded, setServerPromoEnded] = useState(false);
  const [termsChanged, setTermsChanged] = useState(false);
  const [error, setError] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [autoRenewal, setAutoRenewal] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const selectedCheckoutDays = useSubscriptionUiStore((state) => state.selectedCheckoutDays);
  const setSelectedCheckoutDays = useSubscriptionUiStore((state) => state.setSelectedCheckoutDays);
  const closeCheckout = useSubscriptionUiStore((state) => state.closeCheckout);
  const quoteOptions: PeriodQuoteOptions | undefined = serverPromoEnded
    ? { forceRegularPrices: true }
    : undefined;
  const [period, setPeriod] = useState<CatalogPeriodDays>(() =>
    resolveCheckoutPeriodDays(readPeriodDays(search.period) ?? selectedCheckoutDays, Date.now()),
  );
  const offered = offeredPeriodDays(now, quoteOptions);
  const quote = buildPeriodQuote(period, now, quoteOptions);
  const quoteKey = periodQuoteKey(quote);
  const acknowledgedKey = useRef<string | null>(null);
  const payLock = useRef(false);
  const autoRenewSeeded = useRef(false);
  const createPayment = useCreateSubscriptionPayment();
  const subscriptionQuery = useCurrentSubscription();
  const purchase = useSubscriptionPurchaseContext();
  const busy = createPayment.isPending || redirecting;

  useEffect(() => {
    const options = serverPromoEnded ? { forceRegularPrices: true } : undefined;
    const available = offeredPeriodDays(now, options);
    if (available.includes(period)) return;
    setPeriod(defaultPeriodDays(now, options));
  }, [now, period, serverPromoEnded]);

  useEffect(() => {
    const fromSearch = readPeriodDays(search.period);
    if (!fromSearch) return;
    const options = serverPromoEnded ? { forceRegularPrices: true } : undefined;
    setPeriod(resolveCheckoutPeriodDays(fromSearch, Date.now(), options));
    if (offeredPeriodDays(Date.now(), options).includes(fromSearch)) {
      setSelectedCheckoutDays(fromSearch);
    }
  }, [search.period, serverPromoEnded, setSelectedCheckoutDays]);

  useEffect(() => {
    if (autoRenewSeeded.current || !subscriptionQuery.isSuccess) return;
    autoRenewSeeded.current = true;
    const currentEndsAt = subscriptionQuery.data?.subscription.ends_at;
    if (!isSubscriptionPeriodActive(currentEndsAt)) return;
    setAutoRenewal(Boolean(subscriptionQuery.data?.auto_renewal));
  }, [subscriptionQuery.data, subscriptionQuery.isSuccess]);

  useEffect(() => {
    if (acknowledgedKey.current === null) {
      acknowledgedKey.current = quoteKey;
      return;
    }
    if (quoteKey !== acknowledgedKey.current) setTermsChanged(true);
  }, [quoteKey]);

  const endsAt = subscriptionQuery.isSuccess
    ? (subscriptionQuery.data?.subscription.ends_at ?? null)
    : undefined;
  const accessUntil =
    endsAt !== undefined ? previewSubscriptionAccessEndsAt(endsAt, quote.days, now) : null;
  const accessLabel = accessUntil ? formatRenewalDate(accessUntil) : '';
  const renewalPrice = formatRub(quote.renewalRub, locale);
  const extending = Boolean(endsAt && isSubscriptionPeriodActive(endsAt, now));

  const selectPeriod = (days: CatalogPeriodDays) => {
    if (days === period) return;
    const next = buildPeriodQuote(days, Date.now(), quoteOptions);
    const previousOffer = offerAnalytics(quote, autoRenewal);
    const nextOffer = offerAnalytics(next, autoRenewal);
    acknowledgedKey.current = periodQuoteKey(next);
    setTermsChanged(false);
    setMismatch(false);
    setPeriod(days);
    setSelectedCheckoutDays(days);
    if (previousOffer.billingPeriod && nextOffer.billingPeriod) {
      trackSubscriptionBillingPeriodChanged(
        nextOffer.billingPeriod,
        previousOffer.billingPeriod,
        nextOffer,
      );
    }
  };

  const handlePay = async () => {
    if (payLock.current || busy) return;
    const options = serverPromoEnded ? { forceRegularPrices: true } : undefined;
    const fresh = buildPeriodQuote(period, Date.now(), options);
    const freshKey = periodQuoteKey(fresh);

    if (freshKey !== quoteKey) {
      refresh();
      setTermsChanged(true);
      return;
    }

    if (termsChanged && acknowledgedKey.current !== freshKey) {
      acknowledgedKey.current = freshKey;
      setTermsChanged(false);
    }

    payLock.current = true;
    setError(false);
    setMismatch(false);
    const offer = offerAnalytics(fresh, autoRenewal);
    let redirectStarted = false;

    try {
      trackSubscriptionCheckoutStarted({
        source: purchase.source,
        currentPlan: purchase.currentPlan,
        targetPlan: 'pro',
        wasActive: purchase.wasActive,
        hadSubscription: purchase.hadSubscription,
        autoRenewWasOn: purchase.autoRenewWasOn,
        ...offer,
      });

      const payment = await createPayment.mutateAsync({
        period: fresh.apiPeriod,
        should_auto_renew: autoRenewal,
      });

      if (!paymentMatchesQuote(payment, fresh)) {
        trackSubscriptionCheckoutFailed('payment_create_failed', {
          source: purchase.source,
          currentPlan: purchase.currentPlan,
          targetPlan: 'pro',
          ...offer,
        });
        setMismatch(true);
        return;
      }

      if (!isConfirmationUrl(payment.confirmation_url)) {
        trackSubscriptionCheckoutFailed('payment_create_failed', {
          source: purchase.source,
          currentPlan: purchase.currentPlan,
          targetPlan: 'pro',
          ...offer,
        });
        setError(true);
        return;
      }

      trackSubscriptionPaymentRedirected();
      redirectStarted = true;
      setRedirecting(true);
      window.location.assign(payment.confirmation_url);
    } catch (payError) {
      const status = readStatus(payError);
      if (fresh.apiPeriod.endsWith('_discounted') && (status === 400 || status === 422)) {
        setServerPromoEnded(true);
        setTermsChanged(true);
        return;
      }

      trackSubscriptionCheckoutFailed(mapSubscriptionCheckoutFailure(payError), {
        source: purchase.source,
        currentPlan: purchase.currentPlan,
        targetPlan: 'pro',
        ...offer,
      });
      setError(true);
    } finally {
      if (!redirectStarted) payLock.current = false;
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={closeCheckout}
          className="text-text-secondary hover:text-text-primary inline-flex items-center gap-1.5 self-start border-0 bg-transparent p-0 shadow-none transition-colors"
        >
          <ArrowLeft className="fill-icon-secondary size-5" />
          <span className="text-sm leading-5 font-medium">{t('checkout.backToSection')}</span>
        </button>
        <h1 className="text-text-primary text-2xl leading-8 font-medium">
          {t(extending ? 'checkout.extendTitle' : 'checkout.title')}
        </h1>
        {extending ? (
          <p className="text-text-secondary m-0 text-sm leading-5">{t('checkout.extendNote')}</p>
        ) : null}
      </div>

      <NewYearPromoBanner active={isNewYearPromoActive(now) && !serverPromoEnded} />

      <div className="flex flex-col gap-3">
        <h2 className="text-text-primary text-base leading-6 font-medium">
          {t('checkout.periodLabel')}
        </h2>
        <SwitcherAnimate
          layoutId="subscription-checkout-period"
          tabs={offered.map((days) => {
            const option = buildPeriodQuote(days, now, quoteOptions);
            const name = t('checkout.periodOption', { days });
            return {
              id: String(days),
              label: option.discountPercent > 0 ? `${name}\n−${option.discountPercent}%` : name,
            };
          })}
          activeTab={String(period)}
          onChange={(tabId) => {
            const days = readPeriodDays(tabId);
            if (days) selectPeriod(days);
          }}
          className="bg-background-subtle !h-auto w-full items-stretch gap-0.5 rounded-[10px] p-1"
          tabClassName="!h-auto min-w-0 flex-1 self-stretch items-center whitespace-pre-line px-1 py-2 text-center text-sm leading-5"
          indicatorClassName="rounded-lg"
        />
        {!isNewYearPromoActive(now) || serverPromoEnded ? (
          <p className="text-text-secondary m-0 text-xs leading-4">{t('checkout.discountNote')}</p>
        ) : null}
      </div>

      <motion.section
        layout
        className="bg-background-subtle flex flex-col gap-4 rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <p className="text-text-primary text-base leading-6 font-medium">
            {t('checkout.proPeriod')}
          </p>
          <FadeSwap
            text={t('checkout.periodOption', { days: quote.days })}
            className="text-text-secondary text-sm leading-5"
          />
        </div>
        <div className="flex flex-col gap-2">
          <DetailRow label={t('checkout.listPrice')} value={formatRub(quote.listRub, locale)} />
          <AnimatePresence initial={false}>
            {quote.totalDiscountRub > 0 ? (
              <motion.div
                key="discount"
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <DetailRow
                  label={t('checkout.discount')}
                  value={discountAmount(quote.totalDiscountRub, locale)}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
        <div className="bg-border-default h-px" />
        <DetailRow
          label={t('checkout.totalDue')}
          value={formatRub(quote.chargeRub, locale)}
          emphasis
        />
      </motion.section>

      <div className="flex flex-col gap-3 pt-2">
        <Checkbox
          size="s"
          checked={autoRenewal}
          onCheckedChange={(checked) => setAutoRenewal(checked === true)}
          className="w-full items-center gap-2"
        >
          <span className="text-text-primary text-sm leading-5 font-medium">
            {t('checkout.autoRenewal')}
          </span>
        </Checkbox>

        {accessUntil ? (
          <div className="text-text-secondary flex flex-col gap-1 pl-6 text-sm leading-5">
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                key={autoRenewal ? `renew-${quote.days}` : 'until'}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-1"
              >
                {autoRenewal ? (
                  <>
                    <p>
                      {t('checkout.nextChargeLine', { date: accessLabel, price: renewalPrice })}
                    </p>
                    <p>{t('checkout.nextChargeNote', { days: quote.days })}</p>
                  </>
                ) : (
                  <>
                    <p>{t('checkout.accessUntil', { date: accessLabel })}</p>
                    <p>{t('checkout.noAutoCharges')}</p>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        ) : null}
      </div>

      <AnimatePresence initial={false}>
        {termsChanged ? (
          <motion.p
            key="terms"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="text-text-primary text-center text-sm"
          >
            {t('checkout.termsChanged')}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <Button
        type="button"
        variant="primary"
        size="m"
        className="h-12 w-full rounded-xl font-medium"
        onClick={() => void handlePay()}
        disabled={busy}
      >
        <FadeSwap text={t('checkout.payAmount', { price: formatRub(quote.chargeRub, locale) })} />
      </Button>
      {mismatch ? (
        <p className="text-status-error-text text-center text-sm" role="alert">
          {t('checkout.amountMismatch')}
        </p>
      ) : null}
      {error ? (
        <p className="text-status-error-text text-center text-sm" role="alert">
          {t('checkout.error')}
        </p>
      ) : null}
      <p className="text-text-secondary text-center text-xs leading-4">
        {t('checkout.paymentHint')}
      </p>
    </div>
  );
};

const swapEase = [0.22, 1, 0.36, 1] as const;

const FadeSwap = ({ text, className }: { text: string; className?: string }) => {
  const reduceMotion = useReducedMotion();

  return (
    <span className={cn('inline-grid', className)}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={text}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: swapEase }}
          className="col-start-1 row-start-1"
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

const DetailRow = ({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) => (
  <div className="flex items-baseline justify-between gap-4">
    <FadeSwap
      text={label}
      className={
        emphasis
          ? 'text-text-primary text-base leading-6 font-medium'
          : 'text-text-secondary text-sm leading-5'
      }
    />
    <FadeSwap
      text={value}
      className={
        emphasis
          ? 'text-text-primary text-2xl leading-8 font-semibold tabular-nums'
          : 'text-text-primary text-sm leading-5 font-medium tabular-nums'
      }
    />
  </div>
);
