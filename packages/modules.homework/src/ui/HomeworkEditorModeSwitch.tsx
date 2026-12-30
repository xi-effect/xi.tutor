import { useLayoutEffect, useRef, useState } from 'react';
import { Edit, Eyeon, Settings } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useReducedMotion } from 'motion/react';

export type HomeworkEditorMode = 'edit' | 'preview' | 'settings';

type HomeworkEditorModeSwitchProps = {
  mode: HomeworkEditorMode;
  modes: HomeworkEditorMode[];
  labels: Record<HomeworkEditorMode, string>;
  onChange: (mode: HomeworkEditorMode) => void;
};

const TABS: Array<{
  id: HomeworkEditorMode;
  Icon: typeof Edit;
}> = [
  { id: 'edit', Icon: Edit },
  { id: 'preview', Icon: Eyeon },
  { id: 'settings', Icon: Settings },
];

const COLLAPSED_WIDTH = 36;
const LABEL_GAP = 6;
const TRACK_PAD = 4;
const TAB_GAP = 2;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DURATION_MS = 280;

export const HomeworkEditorModeSwitch = ({
  mode,
  modes,
  labels,
  onChange,
}: HomeworkEditorModeSwitchProps) => {
  const reduceMotion = useReducedMotion();
  const measureRef = useRef<HTMLDivElement>(null);
  const [labelWidths, setLabelWidths] = useState<Record<HomeworkEditorMode, number>>({
    edit: 0,
    preview: 0,
    settings: 0,
  });
  const visibleTabs = TABS.filter((tab) => modes.includes(tab.id));

  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) {
      return;
    }

    const measure = () => {
      const next = {
        edit: root.querySelector<HTMLElement>('[data-measure="edit"]')?.offsetWidth ?? 0,
        preview: root.querySelector<HTMLElement>('[data-measure="preview"]')?.offsetWidth ?? 0,
        settings: root.querySelector<HTMLElement>('[data-measure="settings"]')?.offsetWidth ?? 0,
      };
      setLabelWidths((current) =>
        current.edit === next.edit &&
        current.preview === next.preview &&
        current.settings === next.settings
          ? current
          : next,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    void document.fonts?.ready.then(measure);

    return () => observer.disconnect();
  }, [labels.edit, labels.preview, labels.settings]);

  const widths = Object.fromEntries(
    visibleTabs.map(({ id }) => [
      id,
      mode === id ? COLLAPSED_WIDTH + LABEL_GAP + labelWidths[id] : COLLAPSED_WIDTH,
    ]),
  ) as Record<HomeworkEditorMode, number>;
  const activeIndex = Math.max(
    0,
    visibleTabs.findIndex((tab) => tab.id === mode),
  );
  const indicatorLeft =
    TRACK_PAD +
    visibleTabs.slice(0, activeIndex).reduce((sum, tab) => sum + widths[tab.id] + TAB_GAP, 0);
  const indicatorWidth = widths[mode] ?? COLLAPSED_WIDTH;
  const motionStyle = reduceMotion ? undefined : `${DURATION_MS}ms ${EASE}`;

  return (
    <div
      role="tablist"
      aria-label={labels[mode]}
      className="bg-background-subtle relative flex h-10 shrink-0 items-center gap-0.5 rounded-[10px] p-1"
    >
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute h-0 overflow-hidden"
      >
        {TABS.map(({ id }) => (
          <span
            key={id}
            data-measure={id}
            className="inline-block text-sm font-medium whitespace-nowrap"
          >
            {labels[id]}
          </span>
        ))}
      </div>
      <span
        aria-hidden
        className="bg-background-surface absolute top-1 h-8 rounded-lg shadow-[0px_1px_2px_0px_rgba(0,0,0,0.05)]"
        style={{
          left: indicatorLeft,
          width: indicatorWidth,
          transition: motionStyle ? `left ${motionStyle}, width ${motionStyle}` : undefined,
        }}
      />
      {visibleTabs.map(({ id, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={labels[id]}
            className={cn(
              'relative z-10 inline-flex h-8 cursor-pointer appearance-none items-center overflow-hidden rounded-lg border-0 bg-transparent px-2.5 text-sm font-medium',
              active ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary',
            )}
            style={{
              width: widths[id],
              transition: motionStyle ? `width ${motionStyle}` : undefined,
            }}
            onClick={() => onChange(id)}
          >
            <Icon
              className={cn(
                'size-4 shrink-0',
                active ? 'fill-icon-primary' : 'fill-icon-secondary',
              )}
            />
            <span
              className="overflow-hidden whitespace-nowrap"
              style={{
                width: active ? labelWidths[id] : 0,
                marginLeft: active ? LABEL_GAP : 0,
                opacity: active ? 1 : 0,
                transition: motionStyle
                  ? `width ${motionStyle}, margin-left ${motionStyle}, opacity 180ms ${EASE}`
                  : undefined,
              }}
            >
              {labels[id]}
            </span>
          </button>
        );
      })}
    </div>
  );
};
