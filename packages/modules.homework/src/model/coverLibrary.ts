import type { HomeworkCover } from '../types';

export type CoverLibraryItem = {
  id: string;
  kind: 'gradient' | 'gallery' | 'texture';
  label: string;
  css?: string;
  svg?: string;
};

const svgUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg).replace(/\(/g, '%28').replace(/\)/g, '%29')}`;

const landscape = (sky: string, hill: string, sun: string, ground: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${hill}"/></linearGradient></defs><rect width="1200" height="400" fill="url(#s)"/><circle cx="920" cy="90" r="48" fill="${sun}"/><path d="M0 250 C 180 180, 320 280, 520 220 S 860 160, 1200 240 L 1200 400 L 0 400 Z" fill="${ground}"/><path d="M0 310 C 220 260, 420 340, 700 290 S 980 250, 1200 310 L 1200 400 L 0 400 Z" fill="${hill}" opacity=".85"/></svg>`;

const paper = (base: string, speck: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="${base}"/><g fill="${speck}" opacity=".45">${Array.from(
    { length: 80 },
    (_, index) => {
      const x = (index * 97) % 800;
      const y = (index * 53) % 400;
      return `<circle cx="${x}" cy="${y}" r="${(index % 3) + 1}"/>`;
    },
  ).join('')}</g></svg>`;

const grid = (base: string, line: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="${base}"/><g stroke="${line}" stroke-width="1" opacity=".35">${Array.from(
    { length: 20 },
    (_, index) => `<path d="M${index * 40} 0 V400"/>`,
  ).join(
    '',
  )}${Array.from({ length: 10 }, (_, index) => `<path d="M0 ${index * 40} H800"/>`).join('')}</g></svg>`;

export const COVER_GRADIENTS: CoverLibraryItem[] = [
  { id: 'mist', kind: 'gradient', label: 'mist', css: 'linear-gradient(135deg,#f8fafc,#dbeafe)' },
  { id: 'dawn', kind: 'gradient', label: 'dawn', css: 'linear-gradient(135deg,#ffe4e6,#fde68a)' },
  {
    id: 'lagoon',
    kind: 'gradient',
    label: 'lagoon',
    css: 'linear-gradient(135deg,#99f6e4,#67e8f9)',
  },
  {
    id: 'meadow',
    kind: 'gradient',
    label: 'meadow',
    css: 'linear-gradient(135deg,#bbf7d0,#86efac)',
  },
  { id: 'dusk', kind: 'gradient', label: 'dusk', css: 'linear-gradient(135deg,#c4b5fd,#fda4af)' },
  { id: 'ember', kind: 'gradient', label: 'ember', css: 'linear-gradient(135deg,#fdba74,#fb7185)' },
  { id: 'night', kind: 'gradient', label: 'night', css: 'linear-gradient(135deg,#1e293b,#334155)' },
  { id: 'ink', kind: 'gradient', label: 'ink', css: 'linear-gradient(135deg,#0f172a,#1e3a8a)' },
  { id: 'sand', kind: 'gradient', label: 'sand', css: 'linear-gradient(180deg,#fef3c7,#fde68a)' },
  { id: 'rose', kind: 'gradient', label: 'rose', css: 'linear-gradient(180deg,#fecdd3,#fda4af)' },
  { id: 'sky', kind: 'gradient', label: 'sky', css: 'linear-gradient(180deg,#bae6fd,#7dd3fc)' },
  { id: 'slate', kind: 'gradient', label: 'slate', css: 'linear-gradient(180deg,#e2e8f0,#cbd5e1)' },
];

export const COVER_GALLERY: CoverLibraryItem[] = [
  {
    id: 'valley',
    kind: 'gallery',
    label: 'valley',
    svg: landscape('#7dd3fc', '#86efac', '#fde68a', '#4ade80'),
  },
  {
    id: 'sunset',
    kind: 'gallery',
    label: 'sunset',
    svg: landscape('#fb7185', '#fdba74', '#fef3c7', '#c2410c'),
  },
  {
    id: 'night-hills',
    kind: 'gallery',
    label: 'nightHills',
    svg: landscape('#1e3a8a', '#312e81', '#e2e8f0', '#1e293b'),
  },
  {
    id: 'sea',
    kind: 'gallery',
    label: 'sea',
    svg: landscape('#38bdf8', '#0ea5e9', '#fef9c3', '#0369a1'),
  },
  {
    id: 'forest',
    kind: 'gallery',
    label: 'forest',
    svg: landscape('#bbf7d0', '#4ade80', '#fef08a', '#166534'),
  },
  {
    id: 'desert',
    kind: 'gallery',
    label: 'desert',
    svg: landscape('#fdba74', '#f59e0b', '#fef3c7', '#b45309'),
  },
  {
    id: 'chalk',
    kind: 'gallery',
    label: 'chalk',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><rect width="1200" height="400" fill="#14532d"/><path d="M80 280 C 200 120, 360 320, 520 180 S 860 80, 1120 240" fill="none" stroke="#dcfce7" stroke-width="8" opacity=".55"/><circle cx="240" cy="120" r="18" fill="#fef08a" opacity=".7"/></svg>`,
  },
  {
    id: 'notebook',
    kind: 'gallery',
    label: 'notebook',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><rect width="1200" height="400" fill="#fff7ed"/><path d="M0 80 H1200 M0 140 H1200 M0 200 H1200 M0 260 H1200 M0 320 H1200" stroke="#fdba74" stroke-width="2"/><path d="M90 0 V400" stroke="#fb7185" stroke-width="3"/></svg>`,
  },
];

export const COVER_TEXTURES: CoverLibraryItem[] = [
  { id: 'paper', kind: 'texture', label: 'paper', svg: paper('#f8fafc', '#64748b') },
  { id: 'kraft', kind: 'texture', label: 'kraft', svg: paper('#f5e6c8', '#92400e') },
  { id: 'linen', kind: 'texture', label: 'linen', svg: paper('#e2e8f0', '#334155') },
  { id: 'grid', kind: 'texture', label: 'grid', svg: grid('#f8fafc', '#94a3b8') },
  { id: 'night-grid', kind: 'texture', label: 'nightGrid', svg: grid('#0f172a', '#64748b') },
  {
    id: 'dots',
    kind: 'texture',
    label: 'dots',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="#f1f5f9"/><g fill="#64748b" opacity=".35">${Array.from(
      { length: 20 },
      (_, row) =>
        Array.from(
          { length: 40 },
          (_, col) => `<circle cx="${col * 20 + 10}" cy="${row * 20 + 10}" r="1.6"/>`,
        ).join(''),
    ).join('')}</g></svg>`,
  },
];

const ALL_LIBRARY_ITEMS = [...COVER_GRADIENTS, ...COVER_GALLERY, ...COVER_TEXTURES];

export const findCoverLibraryItem = (id: string | undefined): CoverLibraryItem | undefined =>
  ALL_LIBRARY_ITEMS.find((item) => item.id === id);

export const coverFromLibrary = (item: CoverLibraryItem): HomeworkCover => ({
  kind: item.kind,
  id: item.id,
  position: 50,
});

export const resolveCoverBackground = (
  cover: HomeworkCover | null | undefined,
): { background?: string; imageUrl?: string } => {
  if (!cover) {
    return {};
  }

  if (cover.kind === 'upload' || cover.kind === 'link') {
    return cover.url ? { imageUrl: cover.url } : {};
  }

  const item = findCoverLibraryItem(cover.id);
  if (!item) {
    return {};
  }
  if (item.css) {
    return { background: item.css };
  }
  if (item.svg) {
    return { imageUrl: svgUrl(item.svg) };
  }
  return {};
};
