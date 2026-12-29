import type { PointerEvent } from 'react';
import { Button } from '@xipkg/button';
import { openUrl } from 'common.platform';
import { useTranslation } from 'react-i18next';
import type { ResolvedEmbed } from 'modules.embed';

type EmbedLinkCardProps = {
  embed: ResolvedEmbed;
  w: number;
  h: number;
  interactive: boolean;
};

export const EmbedLinkCard = ({ embed, w, h, interactive }: EmbedLinkCardProps) => {
  const { t } = useTranslation('board');

  const stopBoardPointer = (event: PointerEvent) => {
    event.stopPropagation();
  };

  return (
    <div
      className="border-border-default bg-gray-0 flex flex-col overflow-hidden rounded-xl border shadow-md"
      style={{ width: w, height: h, pointerEvents: interactive ? 'auto' : 'none' }}
    >
      <div className="border-border-default bg-background-surface flex shrink-0 rounded-t-xl border px-2 py-1.5 shadow-md">
        <span className="text-text-primary truncate text-sm">{embed.label}</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 p-4">
        <p className="text-text-secondary text-sm">{t('embed.linkOnlyReason')}</p>
        <p className="text-text-secondary truncate font-mono text-xs" title={embed.openUrl}>
          {embed.openUrl}
        </p>
        <div>
          <Button
            className="h-10"
            onPointerDown={stopBoardPointer}
            onClick={() => {
              void openUrl(embed.openUrl);
            }}
          >
            {t('embed.open')}
          </Button>
        </div>
      </div>
    </div>
  );
};
