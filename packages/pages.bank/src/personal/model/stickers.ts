export type PersonalSticker = {
  id: string;
  name: string;
  src: string;
};

export const PERSONAL_STICKERS: PersonalSticker[] = Array.from({ length: 29 }, (_, index) => ({
  id: String(index),
  name: String(index),
  src: `/stickers/${index}.webp`,
}));

const STICKER_SRC = /^\/stickers\/\d+\.webp$/;

export const isPersonalStickerIcon = (icon: string | null | undefined): icon is string =>
  Boolean(icon && STICKER_SRC.test(icon));

export const personalTaskIconOverlapClass = (icon: string, size: 'modal' | 'editor') => {
  if (isPersonalStickerIcon(icon)) {
    return size === 'editor' ? '-mt-12' : '-mt-10';
  }

  return size === 'editor' ? '-mt-6' : '-mt-5';
};
