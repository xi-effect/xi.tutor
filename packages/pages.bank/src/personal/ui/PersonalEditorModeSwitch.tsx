import { useLayoutEffect, useRef, useState } from 'react';
import { Edit, Eyeon } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useReducedMotion } from 'motion/react';

type PersonalEditorMode = 'edit' | 'preview';

type PersonalEditorModeSwitchProps = {
  mode: PersonalEditorMode;
  editLabel: string;
  previewLabel: string;
  onChange: (mode: PersonalEditorMode) => void;
};

const TABS: Array<{
  id: PersonalEditorMode;
  Icon: typeof Edit;
}> = [
  { id: 'edit', Icon: Edit },
  { id: 'preview', Icon: Eyeon },
];

const COLLAPSED_WIDTH = 36;
const LABEL_GAP = 6;
const TRACK_PAD = 4;
const TAB_GAP = 2;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DURATION_MS = 280;

export const PersonalEditorModeSwitch = ({
  mode,
  editLabel,
  previewLabel,
  onChange,
}: PersonalEditorModeSwitchProps) => {
  const reduceMotion = useReducedMotion();
  const measureRef = useRef<HTMLDivElement>(null);
  const [labelWidths, setLabelWidths] = useState({ edit: 0, preview: 0 });
  const labels = { edit: editLabel, preview: previewLabel };

  useLayoutEffect(() => {
    const root = measureRef.current;
    if (!root) {
      return;
    }

    const measure = () => {
      const edit = root.querySelector<HTMLElement>('[data-measure="edit"]')?.offsetWidth ?? 0;
      const preview = root.querySelector<HTMLElement>('[data-measure="preview"]')?.offsetWidth ?? 0;
      setLabelWidths((current) =>
        current.edit === edit && current.preview === preview ? current : { edit, preview },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    void document.fonts?.ready.then(measure);

    return () => observer.disconnect();
  }, [editLabel, previewLabel]);

  const widths = {
    edit: mode === 'edit' ? COLLAPSED_WIDTH + LABEL_GAP + labelWidths.edit : COLLAPSED_WIDTH,
    preview:
      mode === 'preview' ? COLLAPSED_WIDTH + LABEL_GAP + labelWidths.preview : COLLAPSED_WIDTH,
  };
  const indicatorLeft = TRACK_PAD + (mode === 'preview' ? widths.edit + TAB_GAP : 0);
  const indicatorWidth = mode === 'edit' ? widths.edit : widths.preview;
  const motionStyle = reduceMotion ? undefined : `${DURATION_MS}ms ${EASE}`;

  return (
    <div
      role="tablist"
      aria-label={editLabel}
      className="bg-background-subtle relative flex h-10 shrink-0 items-center gap-0.5 rounded-[10px] p-1"
    >
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute h-0 overflow-hidden"
      >
        <span data-measure="edit" className="inline-block text-sm font-medium whitespace-nowrap">
          {editLabel}
        </span>
        <span data-measure="preview" className="inline-block text-sm font-medium whitespace-nowrap">
          {previewLabel}
        </span>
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
      {TABS.map(({ id, Icon }) => {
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
