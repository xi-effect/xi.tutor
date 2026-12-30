import {
  useEditor,
  useValue,
  ArrowShapeArrowheadStartStyle,
  ArrowShapeArrowheadEndStyle,
  ArrowShapeKindStyle,
  DefaultDashStyle,
} from '@ibodr/draw';
import { Arrow, ArrowDouble } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import {
  DashDotLineIcon,
  DashedLineIcon,
  DottedLineIcon,
  DoubleLineIcon,
  SolidLineIcon,
  SparseLineIcon,
  WavyLineIcon,
} from './lineStyleIcons';
import { LINE_SHAPES, setNextLineShape, useNextLineShape } from '../../../../shapes/arrow';
import { LINE_SHAPE_ICONS } from './arrowIcons';
import {
  applyArrowHeads,
  applyArrowLineStyle,
  availableLineStyles,
  type LineStyleId,
} from './lineStyle';
import { isBoardToolRepeating, selectBoardTool, useBoardToolPress } from '../../../../tools';

const LINE_ICONS: Record<LineStyleId, () => React.ReactNode> = {
  solid: SolidLineIcon,
  dashed: DashedLineIcon,
  dotted: DottedLineIcon,
  sparse: SparseLineIcon,
  'dash-dot': DashDotLineIcon,
  wavy: WavyLineIcon,
  double: DoubleLineIcon,
};

const optionClass = (active: boolean) =>
  cn(
    'flex size-8 shrink-0 appearance-none items-center justify-center rounded-lg border bg-transparent p-0',
    active ? 'border-border-focus' : 'border-transparent',
  );

export const ArrowSet = ({
  className,
  vertical = false,
}: {
  className?: string;
  vertical?: boolean;
}) => {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const bindPress = useBoardToolPress();
  const start = useValue(
    'arrow-head-start',
    () => editor.getStyleForNextShape(ArrowShapeArrowheadStartStyle),
    [editor],
  );
  const end = useValue(
    'arrow-head-end',
    () => editor.getStyleForNextShape(ArrowShapeArrowheadEndStyle),
    [editor],
  );
  const dash = useValue('arrow-dash', () => editor.getStyleForNextShape(DefaultDashStyle), [
    editor,
  ]);

  const lineShape = useNextLineShape(
    useValue('arrow-kind', () => editor.getStyleForNextShape(ArrowShapeKindStyle), [editor]),
  );

  const isPlainLine = start === 'none' && end === 'none';
  const repeating = useValue('arrow-tool-repeat', () => isBoardToolRepeating(editor), [editor]);
  const lineStyles = availableLineStyles;

  const chooseArrow = (apply: () => void, repeat: boolean) => {
    apply();
    const keepRepeat = isBoardToolRepeating(editor) && editor.getCurrentToolId() === 'arrow';
    selectBoardTool(editor, 'arrow', { repeat: repeat || keepRepeat });
  };

  return (
    <div
      className={cn(
        'border-border-default bg-background-surface flex w-max max-w-full items-center gap-1 rounded-xl border p-1 shadow-none',
        vertical ? 'flex-col' : 'flex-wrap',
        className,
      )}
    >
      <button
        type="button"
        className={cn(
          optionClass(start === 'none' && end === 'arrow'),
          repeating && start === 'none' && end === 'arrow' && 'ring-border-focus ring-2 ring-inset',
        )}
        title={t('lineStyle.arrowSingle')}
        {...bindPress({
          id: 'arrow-single',
          onSingle: () =>
            chooseArrow(
              () => applyArrowHeads(editor, 'none', 'arrow', { applyToSelection: false }),
              false,
            ),
          onDouble: () =>
            chooseArrow(
              () => applyArrowHeads(editor, 'none', 'arrow', { applyToSelection: false }),
              true,
            ),
        })}
      >
        <Arrow />
      </button>
      <button
        type="button"
        className={cn(
          optionClass(start === 'arrow' && end === 'arrow'),
          repeating &&
            start === 'arrow' &&
            end === 'arrow' &&
            'ring-border-focus ring-2 ring-inset',
        )}
        title={t('lineStyle.arrowDouble')}
        {...bindPress({
          id: 'arrow-double',
          onSingle: () =>
            chooseArrow(
              () => applyArrowHeads(editor, 'arrow', 'arrow', { applyToSelection: false }),
              false,
            ),
          onDouble: () =>
            chooseArrow(
              () => applyArrowHeads(editor, 'arrow', 'arrow', { applyToSelection: false }),
              true,
            ),
        })}
      >
        <ArrowDouble />
      </button>

      <span className={cn('shrink-0', vertical ? 'h-2' : 'w-2')} aria-hidden />

      {lineStyles.map((style) => {
        const Icon = LINE_ICONS[style];
        return (
          <button
            key={style}
            type="button"
            className={cn(
              optionClass(isPlainLine && String(dash) === style),
              'text-icon-primary touch-manipulation',
              repeating &&
                isPlainLine &&
                String(dash) === style &&
                'ring-border-focus ring-2 ring-inset',
            )}
            title={t(`lineStyle.${style}`)}
            {...bindPress({
              id: `line-${style}`,
              onSingle: () =>
                chooseArrow(
                  () =>
                    applyArrowLineStyle(editor, style, { asLine: true, applyToSelection: false }),
                  false,
                ),
              onDouble: () =>
                chooseArrow(
                  () =>
                    applyArrowLineStyle(editor, style, { asLine: true, applyToSelection: false }),
                  true,
                ),
            })}
          >
            <Icon />
          </button>
        );
      })}

      <span className={cn('shrink-0', vertical ? 'h-2' : 'w-2')} aria-hidden />

      {LINE_SHAPES.map((id) => {
        const Icon = LINE_SHAPE_ICONS[id];
        return (
          <button
            key={id}
            type="button"
            className={cn(optionClass(lineShape === id), 'text-icon-primary touch-manipulation')}
            title={t(`lineShape.${id}`)}
            aria-pressed={lineShape === id}
            onClick={() => {
              setNextLineShape(editor, id);
              selectBoardTool(editor, 'arrow', { repeat: isBoardToolRepeating(editor) });
            }}
          >
            <Icon />
          </button>
        );
      })}
    </div>
  );
};
