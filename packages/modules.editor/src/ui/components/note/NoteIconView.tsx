import { cn } from '@xipkg/utils';
import { isNoteStickerIcon } from '../../../note/stickers';

type NoteIconViewProps = {
  icon: string;
  className?: string;
};

export const NoteIconView = ({ icon, className }: NoteIconViewProps) => {
  if (isNoteStickerIcon(icon)) {
    return (
      <img
        src={icon}
        alt=""
        draggable={false}
        className={cn('size-24 object-contain', className)}
      />
    );
  }

  return <span className={cn('text-[48px] leading-none', className)}>{icon}</span>;
};
