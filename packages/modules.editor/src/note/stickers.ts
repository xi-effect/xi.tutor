export type NoteSticker = {
  id: string;
  name: string;
  src: string;
};

export const NOTE_STICKERS: NoteSticker[] = Array.from({ length: 29 }, (_, index) => ({
  id: String(index),
  name: String(index),
  src: `/stickers/${index}.webp`,
}));

const STICKER_SRC = /^\/stickers\/\d+\.webp$/;

export const isNoteStickerIcon = (icon: string | null | undefined): icon is string =>
  Boolean(icon && STICKER_SRC.test(icon));

export const noteIconOverlapClass = (icon: string) =>
  isNoteStickerIcon(icon) ? '-mt-12' : '-mt-6';
