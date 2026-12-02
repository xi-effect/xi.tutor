import { useTranslation } from 'react-i18next';
import { detectPlatform } from '../binding';
import type { ShortcutBinding } from '../types';
import { bindingParts, bindingText } from './format';
import { ShortcutKeycap } from './ShortcutKeycap';

export function ShortcutLabel({
  bindings,
  className,
}: {
  bindings: readonly ShortcutBinding[];
  className?: string;
}) {
  const { t } = useTranslation('shortcuts');
  const mac = detectPlatform() === 'macos';

  if (bindings.length === 0) {
    return <span className="text-text-secondary text-sm">{t('unassigned')}</span>;
  }

  return (
    <span className={className ?? 'inline-flex max-w-full flex-wrap items-center gap-2'}>
      {bindings.map((item, index) => (
        <span
          key={`${bindingText(item, t, mac)}-${index}`}
          className="inline-flex items-center gap-2"
        >
          {index > 0 ? <span className="text-text-secondary text-xs">{t('or')}</span> : null}
          <span className="inline-flex items-center gap-1" aria-label={bindingText(item, t, mac)}>
            {bindingParts(item, t, mac).map((label, partIndex) => (
              <ShortcutKeycap key={`${label}-${partIndex}`} label={label} />
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
