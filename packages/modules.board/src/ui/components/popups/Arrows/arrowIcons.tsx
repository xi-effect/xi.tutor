import { cn } from '@xipkg/utils';
import type { LineShapeId } from '../../../../shapes/arrow';
import type { ArrowEnd, ArrowHeadId } from './lineStyle';

const svgProps = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  xmlns: 'http://www.w3.org/2000/svg',
  'aria-hidden': true as const,
};

const iconClass = 'text-icon-primary size-6 shrink-0';

export const LINE_SHAPE_ICONS: Record<LineShapeId, () => React.ReactNode> = {
  straight: () => (
    <svg {...svgProps} className={iconClass}>
      <path d="M5 19 L19 5" />
    </svg>
  ),
  curved: () => (
    <svg {...svgProps} className={iconClass}>
      <path d="M5 19 C5 10 10 5 19 5" />
    </svg>
  ),
  elbow: () => (
    <svg {...svgProps} className={iconClass}>
      <path d="M4 18 H12 V6 H20" />
    </svg>
  ),
};

const HEADS: Record<ArrowHeadId, { lineEnd: number; head: React.ReactNode }> = {
  // Бледный конец отличает «без наконечника» от сплошной линии в соседнем списке
  none: { lineEnd: 12, head: <path d="M12 12 H20.5" opacity={0.3} /> },
  arrow: { lineEnd: 20, head: <path d="M14.5 6.5 L20 12 L14.5 17.5" /> },
  triangle: {
    lineEnd: 12,
    head: <path d="M12.5 7 L20.5 12 L12.5 17 Z" className="fill-current!" />,
  },
  dot: { lineEnd: 13, head: <circle cx="17" cy="12" r="3.5" className="fill-current!" /> },
  diamond: {
    lineEnd: 11,
    head: <path d="M11 12 L16 7.5 L21 12 L16 16.5 Z" className="fill-current!" />,
  },
  bar: { lineEnd: 19, head: <path d="M19 6.5 V17.5" /> },
};

function createHeadIcon(id: ArrowHeadId, end: ArrowEnd) {
  const { lineEnd, head } = HEADS[id];
  return function ArrowHeadIcon() {
    return (
      <svg {...svgProps} className={cn(iconClass, end === 'start' && '-scale-x-100')}>
        <path d={`M3.5 12 H${lineEnd}`} />
        {head}
      </svg>
    );
  };
}

const headIcons = new Map<string, () => React.ReactNode>();

/** Компонент иконки должен оставаться тем же между рендерами, иначе React пересоздаёт svg. */
export function getArrowHeadIcon(id: ArrowHeadId, end: ArrowEnd) {
  const key = `${end}:${id}`;
  const icon = headIcons.get(key) ?? createHeadIcon(id, end);
  headIcons.set(key, icon);
  return icon;
}

export const SwapDirectionIcon = () => (
  <svg {...svgProps} className={iconClass}>
    <path d="M4 8.5 H19 M15.5 5 L19 8.5 L15.5 12" />
    <path d="M20 15.5 H5 M8.5 12 L5 15.5 L8.5 19" />
  </svg>
);
