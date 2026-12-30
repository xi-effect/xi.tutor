import { cn } from '@xipkg/utils';
import { isPersonalStickerIcon } from '../model/stickers';

type PersonalTaskIconSize = 'card' | 'modal' | 'editor';

type PersonalTaskIconProps = {
  icon: string;
  size?: PersonalTaskIconSize;
  className?: string;
};

const EMOJI_SIZE_CLASS: Record<PersonalTaskIconSize, string> = {
  card: 'text-base leading-none',
  modal: 'text-[40px] leading-none',
  editor: 'text-[48px] leading-none',
};

const STICKER_SIZE_CLASS: Record<PersonalTaskIconSize, string> = {
  card: 'size-6',
  modal: 'size-20',
  editor: 'size-24',
};

export const PersonalTaskIcon = ({ icon, size = 'editor', className }: PersonalTaskIconProps) => {
  if (isPersonalStickerIcon(icon)) {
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
