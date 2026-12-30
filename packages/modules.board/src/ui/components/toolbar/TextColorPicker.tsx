import { useState } from 'react';
import { DefaultLabelColorStyle, track, useEditor, type DrArrowShape } from '@ibodr/draw';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { AUTO_LABEL_COLOR, BLACK_LABEL_COLOR, BOARD_COLORS } from '../../../utils/boardColors';
import { ColorDot } from '../canvas';
import { Picker } from '../popups';
import { hasArrowLabel } from '../popups/Arrows/ArrowControls';

const LABEL_TYPES = new Set(['xi-geo', 'note', 'arrow']);

const AUTO_BACKGROUND = 'linear-gradient(135deg, var(--xi-gray-100) 50%, var(--xi-gray-0) 50%)';

const PALETTE = BOARD_COLORS.filter(({ name }) => name !== AUTO_LABEL_COLOR);

/** Цвет подписи фигур, стикеров и стрелок. У текстового блока цвет один, он в общем пикере. */
export const TextColorPicker = track(function TextColorPicker() {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const [open, setOpen] = useState(false);

  const labelColors = editor
    .getSelectedShapes()
    .filter((shape) => LABEL_TYPES.has(shape.type))
    .filter((shape) => shape.type !== 'arrow' || hasArrowLabel(editor, shape as DrArrowShape))
    .map((shape) => (shape.props as { labelColor: string }).labelColor);
  if (labelColors.length === 0) return null;

  const current = labelColors.every((color) => color === labelColors[0]) ? labelColors[0] : null;
  const currentCss =
    current === BLACK_LABEL_COLOR
      ? BLACK_LABEL_COLOR
      : PALETTE.find(({ name }) => name === current)?.cssVar;

  const setLabelColor = (color: string) => {
    editor.markHistoryStoppingPoint('label color');
    editor.setStyleForSelectedShapes(DefaultLabelColorStyle, color);
  };

  return (
    <Picker
      open={open}
      setOpen={setOpen}
      triggerTitle={t('toolbar.textColor')}
      triggerChild={
        <span className="text-text-primary flex flex-col items-center gap-0.5" aria-hidden>
          <span className="text-sm leading-none font-semibold">A</span>
          <span
            className="border-border-default h-1.5 w-4 rounded-sm border"
            style={{ background: currentCss ?? AUTO_BACKGROUND }}
          />
        </span>
      }
      popoverChild={
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-board-control=""
            data-text-color="auto"
            title={t('toolbar.textColorAuto')}
            aria-label={t('toolbar.textColorAuto')}
            aria-pressed={current === AUTO_LABEL_COLOR}
            className={cn(
              'border-border-default h-6 w-6 shrink-0 cursor-pointer rounded-full border transition-all',
              current === AUTO_LABEL_COLOR
                ? 'ring-border-strong ring-2 ring-offset-1'
                : 'hover:scale-110',
            )}
            style={{ background: AUTO_BACKGROUND }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setLabelColor(AUTO_LABEL_COLOR)}
          />
          <ColorDot
            colorClass="bg-gray-100"
            colorCss={BLACK_LABEL_COLOR}
            isSelected={current === BLACK_LABEL_COLOR}
            onClick={() => setLabelColor(BLACK_LABEL_COLOR)}
          />
          {PALETTE.map(({ name, class: colorClass, cssVar }) => (
            <ColorDot
              key={name}
              colorClass={colorClass}
              colorCss={cssVar}
              isSelected={current === name}
              onClick={() => setLabelColor(name)}
            />
          ))}
        </div>
      }
    />
  );
});
