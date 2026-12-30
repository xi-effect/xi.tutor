import { renderPlaintextFromRichText, track, useEditor, type DrArrowShape } from '@ibodr/draw';
import { Button } from '@xipkg/button';
import { TText } from '@xipkg/icons';
import { useTranslation } from 'react-i18next';
import { applyLineShape, getLineShape, LINE_SHAPES } from '../../../../shapes/arrow';
import { startLabelEditing } from '../../../../shapes/labels/startLabelEditing';
import { boardSelectionToolbarButtonClass } from '../../../boardTheme';
import { IconOptionPicker } from '../../shared/IconOptionPicker';
import { LineStylePicker } from './LineStylePicker';
import { getArrowHeadIcon, LINE_SHAPE_ICONS, SwapDirectionIcon } from './arrowIcons';
import {
  applyArrowLineStyle,
  ARROW_HEADS,
  isArrowHeadId,
  isPlainArrowLine,
  setSelectedArrowHead,
  swapSelectedArrowHeads,
  type ArrowEnd,
} from './lineStyle';

function getShared<T>(values: T[]): T | null {
  return values.every((value) => value === values[0]) ? values[0] : null;
}

export function hasArrowLabel(editor: ReturnType<typeof useEditor>, arrow: DrArrowShape) {
  return renderPlaintextFromRichText(editor, arrow.props.richText).trim() !== '';
}

/** Настройки выделенных стрелок: форма, начертание, наконечники, направление и подпись. */
export const ArrowControls = track(function ArrowControls() {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const arrows = editor
    .getSelectedShapes()
    .filter((shape): shape is DrArrowShape => shape.type === 'arrow');
  if (arrows.length === 0) return null;

  const isPlain = arrows.every((arrow) => isPlainArrowLine(arrow.props));

  const renderHeadPicker = (end: ArrowEnd) => {
    const head = getShared(
      arrows.map(({ props }) => (end === 'start' ? props.arrowheadStart : props.arrowheadEnd)),
    );
    return (
      <IconOptionPicker
        label={t(`arrowHead.${end}`)}
        options={ARROW_HEADS.map((id) => ({
          id,
          label: t(`arrowHead.${id}`),
          Icon: getArrowHeadIcon(id, end),
        }))}
        value={head && isArrowHeadId(head) ? head : null}
        onChange={(next) => setSelectedArrowHead(editor, end, next)}
      />
    );
  };

  return (
    <>
      <IconOptionPicker
        label={t('lineShape.label')}
        options={LINE_SHAPES.map((id) => ({
          id,
          label: t(`lineShape.${id}`),
          Icon: LINE_SHAPE_ICONS[id],
        }))}
        value={getShared(arrows.map((arrow) => getLineShape(arrow.props)))}
        onChange={(lineShape) => applyLineShape(editor, lineShape)}
      />
      <LineStylePicker
        value={getShared(arrows.map((arrow) => String(arrow.props.dash)))}
        allowDouble={isPlain}
        allowWavy={isPlain}
        onChange={(style) => applyArrowLineStyle(editor, style)}
      />
      {renderHeadPicker('start')}
      <Button
        variant="none"
        size="s"
        className={boardSelectionToolbarButtonClass}
        onClick={() => swapSelectedArrowHeads(editor)}
        title={t('arrowHead.swap')}
        aria-label={t('arrowHead.swap')}
      >
        <SwapDirectionIcon />
      </Button>
      {renderHeadPicker('end')}
      {arrows.length === 1 && (
        <Button
          variant="none"
          size="s"
          className={boardSelectionToolbarButtonClass}
          onClick={() => startLabelEditing(editor, arrows[0].id)}
          title={t('arrowHead.text')}
          aria-label={t('arrowHead.text')}
        >
          <TText className="size-5 shrink-0" />
        </Button>
      )}
    </>
  );
});
