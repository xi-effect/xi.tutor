export const NOTE_COVER_KINDS = ['gradient', 'gallery', 'texture', 'upload', 'link'] as const;

export type NoteCoverKind = (typeof NOTE_COVER_KINDS)[number];

export type NoteCover = {
  kind: NoteCoverKind;
  coverId?: string;
  url?: string;
  position: number;
};

export const isNoteCoverKind = (value: unknown): value is NoteCoverKind =>
  typeof value === 'string' && (NOTE_COVER_KINDS as readonly string[]).includes(value);

export const NOTE_COVER_NODE = 'noteCover';
export const NOTE_CHROME_NODE = 'noteChrome';
export const NOTE_META_MAP = 'noteMeta';
export const NOTE_ICON_KEY = 'icon';
export const NOTE_TITLE_MAX = 100;
