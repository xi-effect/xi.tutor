import { useRef } from 'react';
import { EmojiPickerPopup } from '@xipkg/emojipicker';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { boardDropdownZClass } from '../../boardTheme';
import { OpacitySizeMenu } from '../popups/Pen/OpacitySizeMenu';
import { ShapeSet } from '../popups/Shapes/ShapeSet';
import { ColorSet } from '../popups/Sticker/ColorSet';
import { ArrowSet } from '../popups/Arrows/ArrowSet';
import { DicePicker } from '../dice/DicePicker';
import { isVerticalToolbarDock, type BoardToolbarDock } from '../../../utils/boardToolbarDock';
import { BoardDrawer, useBoardIsMobile } from '../shared';

type ToolbarSticker = {
  id: string;
  name: string;
  src: string;
};

type ToolbarOptionsPanelProps = {
  activePopup: string | null;
  dock?: BoardToolbarDock;
  recentEmojis: string[];
  stickers: ToolbarSticker[];
  onEmojiSelect: (emoji: string, repeat?: boolean) => void;
  onEmojiStickerSelect: (sticker: ToolbarSticker, repeat?: boolean) => void;
  onClose?: () => void;
};

const popupPositionClass: Record<BoardToolbarDock, string> = {
  bottom: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  top: 'top-full left-1/2 mt-2 -translate-x-1/2',
  left: 'top-1/2 left-full ml-2 -translate-y-1/2',
  right: 'top-1/2 right-full mr-2 -translate-y-1/2',
};

const drawerPanelClass = 'border-0 bg-transparent p-0 shadow-none';

const mobileEmojiPickerClass = cn(
  'flex min-h-0 !w-full max-w-none flex-1 flex-col rounded-none bg-transparent',
  '[&>div.relative.min-h-0]:min-h-0 [&>div.relative.min-h-0]:w-full [&>div.relative.min-h-0]:flex-1',
  '[&_.absolute.right-0]:static [&_.absolute.right-0]:inset-auto [&_.absolute.right-0]:min-h-0 [&_.absolute.right-0]:min-w-0 [&_.absolute.right-0]:flex-1',
  '[&>div.relative.min-h-0>div.bg-background-subtle]:min-h-full [&>div.relative.min-h-0>div.bg-background-subtle]:self-stretch',
  '[&>div.overflow-y-auto]:!h-0 [&>div.overflow-y-auto]:min-h-0 [&>div.overflow-y-auto]:flex-1',
  '[&>div.overflow-y-auto_.grid]:w-full [&>div.overflow-y-auto_.grid]:gap-3 [&>div.overflow-y-auto_.grid]:pb-2',
  '[&_.grid-cols-8]:w-full',
);

export const ToolbarOptionsPanel = ({
  activePopup,
  dock = 'bottom',
  recentEmojis,
  stickers,
  onEmojiSelect,
  onEmojiStickerSelect,
  onClose,
}: ToolbarOptionsPanelProps) => {
  const { t } = useTranslation('board');
  const isMobile = useBoardIsMobile();
  const lastEmojiPressRef = useRef<{ id: string; at: number } | null>(null);

  const pressRepeat = (id: string) => {
    const now = Date.now();
    const last = lastEmojiPressRef.current;
    const repeat = Boolean(last && last.id === id && now - last.at <= 400);
    lastEmojiPressRef.current = repeat ? null : { id, at: now };
    return repeat;
  };

  if (!activePopup) return null;

  const titleByPopup: Record<string, string> = {
    pen: t('navbar.pen'),
    shapes: t('navbar.shapes'),
    sticker: t('navbar.sticker'),
    arrow: t('navbar.arrow'),
    emoji: t('navbar.emoji'),
    dice: t('navbar.dice'),
  };

  const vertical = isVerticalToolbarDock(dock);

  const content = (
    <>
      {activePopup === 'pen' && (
        <OpacitySizeMenu className={isMobile ? drawerPanelClass : undefined} vertical={vertical} />
      )}
      {activePopup === 'shapes' && (
        <ShapeSet className={isMobile ? drawerPanelClass : undefined} onClose={onClose} />
      )}
      {activePopup === 'sticker' && (
        <ColorSet className={isMobile ? drawerPanelClass : undefined} vertical={vertical} />
      )}
      {activePopup === 'arrow' && (
        <ArrowSet className={isMobile ? drawerPanelClass : undefined} vertical={vertical} />
      )}
      {activePopup === 'dice' && (
        <DicePicker className={isMobile ? drawerPanelClass : undefined} onClose={onClose} />
      )}
      {activePopup === 'emoji' && (
        <EmojiPickerPopup
          recentEmojis={recentEmojis}
          onEmojiSelect={(emoji) => onEmojiSelect(emoji, pressRepeat(`emoji:${emoji}`))}
          stickers={stickers}
          onStickerSelect={(sticker) =>
            onEmojiStickerSelect(sticker, pressRepeat(`sticker:${sticker.id}`))
          }
          className={isMobile ? mobileEmojiPickerClass : undefined}
        />
      )}
    </>
  );

  if (isMobile) {
    return (
      <BoardDrawer
        open
        onOpenChange={(open) => {
          if (!open) onClose?.();
        }}
        title={titleByPopup[activePopup] ?? t('navbar.more')}
        hideTitle={activePopup === 'emoji'}
        fill={activePopup === 'emoji'}
      >
        <div
          data-board-toolbar-ui
          className={cn('min-h-0', activePopup === 'emoji' && 'flex min-h-0 flex-1 flex-col')}
        >
          {content}
        </div>
      </BoardDrawer>
    );
  }

  return (
    <div
      data-board-toolbar-ui
      className={cn(
        boardDropdownZClass,
        'pointer-events-auto absolute w-max max-w-[calc(100vw-6rem)]',
        popupPositionClass[dock],
      )}
    >
      {content}
    </div>
  );
};
