import type { NoteCover } from './types';
import { isNoteCoverKind } from './types';

export const coverFromNodeAttrs = (
  attrs: Record<string, unknown> | undefined,
): NoteCover | null => {
  if (!attrs || !isNoteCoverKind(attrs.kind)) {
    return null;
  }

  const position = typeof attrs.position === 'number' ? attrs.position : Number(attrs.position);
  return {
    kind: attrs.kind,
    coverId: typeof attrs.coverId === 'string' && attrs.coverId ? attrs.coverId : undefined,
    url: typeof attrs.url === 'string' && attrs.url ? attrs.url : undefined,
    position: Number.isFinite(position) ? Math.min(100, Math.max(0, position)) : 50,
  };
};

export const coverToNodeAttrs = (cover: NoteCover) => ({
  kind: cover.kind,
  coverId: cover.coverId ?? '',
  url: cover.url ?? '',
  position: cover.position ?? 50,
});
