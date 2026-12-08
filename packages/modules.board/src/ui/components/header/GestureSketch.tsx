import type { GuideEffect, GuideFigure } from '../../../camera/navigationGuide';

/** Схема жеста и маленький холст, который показывает масштаб или сдвиг. */
export function GestureSketch({
  figure,
  effect,
  className = 'h-16 w-24',
  viewBox = '0 0 96 64',
}: {
  figure: GuideFigure;
  effect: GuideEffect;
  className?: string;
  viewBox?: string;
}) {
  return (
    <svg viewBox={viewBox} className={`${className} shrink-0`} aria-hidden>
      <rect
        x="58"
        y="8"
        width="30"
        height="22"
        rx="3"
        className="fill-background-page stroke-border-default"
        strokeWidth="1"
      />
      <rect
        x="66"
        y="14"
        width="10"
        height="8"
        rx="1.5"
        className={`fill-action-primary-background-default board-nav-stage board-nav-stage-${effect}`}
      />
      {effect === 'finger' || effect === 'stylus' ? (
        <path
          d="M64 20c3 3 7-2 12 1"
          pathLength={1}
          className="board-nav-ink stroke-icon-brand fill-none"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      ) : null}
      {figure === 'menu' ? (
        <g className="board-nav-menu">
          <rect
            x="40"
            y="34"
            width="18"
            height="14"
            rx="2"
            className="fill-background-surface stroke-border-default"
            strokeWidth="1"
          />
          <path
            d="M43 38h12M43 42h8"
            className="stroke-icon-secondary"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
      ) : null}
      {figure === 'wheel' ||
      figure === 'drag-right' ||
      figure === 'drag-middle' ||
      figure === 'click' ||
      figure === 'menu' ? (
        <MouseBody figure={figure} />
      ) : null}
      {figure === 'drag-space' ? <SpaceDrag /> : null}
      {figure === 'two-finger' ? <TwoFingers /> : null}
      {figure === 'pinch' ? <Pinch /> : null}
      {figure === 'finger' ? <Finger /> : null}
      {figure === 'stylus' ? <Stylus /> : null}
    </svg>
  );
}

function MouseBody({ figure }: { figure: GuideFigure }) {
  const wheel =
    figure === 'drag-right' ? 'board-nav-drag' : figure === 'wheel' ? 'board-nav-wheel' : '';
  return (
    <g className={wheel}>
      <rect
        x="14"
        y="10"
        width="22"
        height="34"
        rx="11"
        className="stroke-icon-primary fill-none"
        strokeWidth="1.6"
      />
      {figure === 'menu' || figure === 'drag-right' ? (
        <path d="M25 12v14" className="stroke-icon-primary" strokeWidth="1.4" />
      ) : (
        <path d="M25 12v10" className="stroke-icon-primary" strokeWidth="1.4" />
      )}
      {figure === 'wheel' ? (
        <path
          d="M25 18v6"
          className="stroke-icon-brand board-nav-wheel-mark"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      ) : null}
      {figure === 'drag-middle' ? (
        <rect x="21" y="16" width="8" height="6" rx="1" className="fill-icon-brand" />
      ) : null}
      {figure === 'click' ? (
        <path d="M16 12h9v12H16z" className="fill-icon-brand" fillOpacity="0.35" />
      ) : null}
      {figure === 'drag-right' || figure === 'menu' ? (
        <path d="M25 12h9v14h-9z" className="fill-icon-brand" fillOpacity="0.35" />
      ) : null}
    </g>
  );
}

function SpaceDrag() {
  return (
    <g>
      <rect
        x="8"
        y="40"
        width="36"
        height="12"
        rx="3"
        className="stroke-icon-primary fill-none"
        strokeWidth="1.4"
      />
      <path d="M18 46h16" className="stroke-icon-brand" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M30 28h10"
        className="stroke-icon-secondary board-nav-drag"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  );
}

function TwoFingers() {
  return (
    <g className="board-nav-fingers">
      <rect
        x="10"
        y="16"
        width="28"
        height="22"
        rx="4"
        className="stroke-icon-primary fill-none"
        strokeWidth="1.4"
      />
      <circle cx="18" cy="26" r="2.2" className="fill-icon-brand" />
      <circle cx="28" cy="26" r="2.2" className="fill-icon-brand" />
    </g>
  );
}

function Pinch() {
  return (
    <g>
      <circle cx="16" cy="28" r="3" className="fill-icon-brand board-nav-pinch-left" />
      <circle cx="34" cy="22" r="3" className="fill-icon-brand board-nav-pinch-right" />
    </g>
  );
}

function Finger() {
  return (
    <g className="board-nav-finger">
      <rect
        x="18"
        y="14"
        width="10"
        height="22"
        rx="5"
        className="stroke-icon-primary fill-none"
        strokeWidth="1.6"
      />
      <path d="M23 36v6" className="stroke-icon-brand" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

function Stylus() {
  return (
    <g className="board-nav-stylus">
      <path
        d="M16 40 34 14"
        className="stroke-icon-primary"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M16 40 12 44"
        className="stroke-icon-brand"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
  );
}
