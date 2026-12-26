import { cn } from '@xipkg/utils';
import { isHomeworkStickerIcon } from '../model/stickers';

type HomeworkTaskIconSize = 'card' | 'modal' | 'editor';

type HomeworkTaskIconProps = {
  icon: string;
  size?: HomeworkTaskIconSize;
  className?: string;
};

const EMOJI_SIZE_CLASS: Record<HomeworkTaskIconSize, string> = {
  card: 'text-base leading-none',
  modal: 'text-[40px] leading-none',
  editor: 'text-[48px] leading-none',
};

const STICKER_SIZE_CLASS: Record<HomeworkTaskIconSize, string> = {
  card: 'size-6',
  modal: 'size-20',
  editor: 'size-24',
};

export const HomeworkTaskIcon = ({ icon, size = 'editor', className }: HomeworkTaskIconProps) => {
  if (isHomeworkStickerIcon(icon)) {
    return (
      <img
        src={icon}
        alt=""
        draggable={false}
        className={cn('object-contain', STICKER_SIZE_CLASS[size], className)}
      />
    );
  }

  return <span className={cn(EMOJI_SIZE_CLASS[size], className)}>{icon}</span>;
};
