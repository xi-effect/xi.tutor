import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';

const SNOWFLAKES = [
  {
    src: '/assets/snowflackes/SnowflakeBundle-01.svg',
    className: 'top-[-10px] right-3 size-16 rotate-12 opacity-90',
  },
  {
    src: '/assets/snowflackes/SnowflakeBundle-06.svg',
    className: 'right-16 bottom-[-8px] size-9 -rotate-6 opacity-50',
  },
  {
    src: '/assets/snowflackes/SnowflakeBundle-11.svg',
    className: 'top-5 -right-2 size-11 rotate-[22deg] opacity-40',
  },
] as const;

export const NewYearPromoBanner = ({
  active,
  onActivate,
}: {
  active: boolean;
  onActivate?: () => void;
}) => {
  const { t } = useTranslation('subscription');
  if (!active) return null;

  const className =
    'relative w-full overflow-hidden rounded-2xl bg-brand-80 px-5 py-4 text-left text-brand-0';
  const body = (
    <>
      <div className="relative z-10 pr-24 sm:pr-36">
        <p className="text-brand-20 text-sm leading-5 font-medium">{t('checkout.promoTitle')}</p>
        <p className="mt-1 text-lg leading-6 font-semibold">{t('checkout.promoHeadline')}</p>
        <p className="text-brand-20 mt-1 text-sm leading-5">{t('checkout.promoUntil')}</p>
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 w-28 sm:w-36" aria-hidden>
        {SNOWFLAKES.map((flake) => (
          <img
            key={flake.src}
            src={flake.src}
            alt=""
            className={cn('absolute brightness-0 invert select-none', flake.className)}
          />
        ))}
      </div>
    </>
  );

  if (!onActivate) {
    return <section className={className}>{body}</section>;
  }

  return (
    <button
      type="button"
      className={cn(
        className,
        'hover:bg-brand-90 focus-visible:ring-brand-40 cursor-pointer border-0 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
      )}
      onClick={onActivate}
    >
      {body}
    </button>
  );
};
