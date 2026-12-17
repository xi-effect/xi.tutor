import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { detectedPointerKey, usePointerDevice } from './usePointerDevice';
import type { PointerDevicePreference } from './preferences';
import type { WheelDevice } from './decideWheel';

const OPTIONS = ['auto', 'mouse', 'trackpad'] as const;

/** Общий список: авто, мышь, трекпад. Его же показывает меню доски. */
export function PointerDeviceField() {
  const { t } = useTranslation('board');
  const { preference, detected, setPreference } = usePointerDevice();

  return (
    <div className="flex flex-col">
      <div role="radiogroup" aria-label={t('settings.pointerDevice')} className="flex flex-col">
        {OPTIONS.map((device) => (
          <button
            key={device}
            type="button"
            role="radio"
            aria-checked={preference === device}
            onClick={() => setPreference(device)}
            className="hover:bg-background-subtle flex w-full cursor-pointer appearance-none items-center gap-3 rounded-lg bg-transparent px-1 py-2 text-left"
            data-umami-event="board-pointer-device"
            data-umami-event-device={device}
          >
            <PointerDeviceOption
              device={device}
              selected={preference === device}
              detected={detected}
              iconClassName="text-icon-brand size-6"
            />
          </button>
        ))}
      </div>
      {preference === 'auto' ? (
        <p className="text-text-secondary px-1 pt-1 text-xs leading-4">
          {t('navigation.autoHint')}
        </p>
      ) : null}
    </div>
  );
}

export function PointerDeviceOption({
  device,
  selected,
  detected,
  iconClassName,
}: {
  device: PointerDevicePreference;
  selected: boolean;
  detected: WheelDevice | null;
  iconClassName?: string;
}) {
  const { t } = useTranslation('board');

  return (
    <>
      <PointerDeviceIcon device={device} className={iconClassName} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-text-primary text-sm leading-5 font-normal">
          {t(`pointerDevice.${device}`)}
        </span>
        <span className="text-text-secondary text-xs leading-4 font-normal">
          {t(`pointerDevice.description.${device}`)}
        </span>
        {device === 'auto' ? (
          <span className="text-text-secondary text-xs leading-4 font-normal">
            {t(detectedPointerKey(detected), {
              device: detected ? t(`pointerDevice.detected.${detected}`) : '',
            })}
          </span>
        ) : null}
      </span>
      <span
        className={cn(
          'border-border-default flex size-4 shrink-0 items-center justify-center rounded-full border',
          selected && 'border-action-primary-background-default',
        )}
      >
        {selected ? (
          <span className="bg-action-primary-background-default size-2 rounded-full" />
        ) : null}
      </span>
    </>
  );
}

export function PointerDeviceIcon({
  device,
  className,
}: {
  device: PointerDevicePreference;
  className?: string;
}) {
  const common = {
    viewBox: '0 0 24 24',
    'aria-hidden': true,
    className: cn('size-5 shrink-0', className),
    fill: 'none',
  } as const;
  if (device === 'mouse') {
    return (
      <svg {...common}>
        <rect x="7" y="3" width="10" height="18" rx="5" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 3.5v6" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (device === 'trackpad') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3 10h18" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path
        d="M16 7H8m0 0 2.5-2.5M8 7l2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 17h8m0 0-2.5-2.5M16 17l-2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
