import { useCallback } from 'react';
import { track, useEditor, useValue, type DrArrowShape } from '@ibodr/draw';
import { Button } from '@xipkg/button';
import { Trash, Copy, Locked, Unlocked } from '@xipkg/icons';
import { boardSelectionToolbarButtonClass, boardSelectionToolbarIconClass } from '../../boardTheme';
import { MoreActionsMenu } from './MoreActionsMenu';
import { ColorPicker } from './ColorPicker';
import { ShapeTypePicker } from './ShapeTypePicker';
import { TextColorPicker } from './TextColorPicker';
import { useYjsContext } from '../../../providers/YjsProvider';
import { isMac } from '../../../utils';
import { BorderPicker } from '../../../shapes/geo';
import { CoordinateAxesSettingsPicker } from '../../../shapes/coordinate-axes';
import { MathFigureSettingsPicker } from '../../../shapes/math-figure';
import { TextEditorToolbar } from '../../../shapes/text';
import { FlipCardImageButton } from '../../../shapes/flipCard';
import { VisualizeSelectionButton } from './VisualizeMenu';
import { useTranslation } from 'react-i18next';
import { ArrowControls, hasArrowLabel } from '../popups/Arrows/ArrowControls';
import { isConnectableShape } from '../../../shapes/connections';

const modKey = isMac ? '⌘' : 'Ctrl';

/** Отступ панели от объекта. Над объектом с точками соединения она стоит выше верхней точки. */
const MENU_OFFSET = 16;
const MENU_OFFSET_FRAME = 30;
const MENU_OFFSET_CONNECTABLE = 42;
const MENU_OFFSET_CONNECTABLE_COARSE = 72;

const shapesWithRichTextSet = new Set(['note', 'text', 'arrow', 'xi-geo']);

export const SelectionMenu = track(function SelectionMenu() {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const { isReadonly } = useYjsContext();

  const selectedShapes = useValue('selection-menu-shapes', () => editor.getSelectedShapes(), [
    editor,
  ]);
  const isLocked = selectedShapes.every((shape) => shape.isLocked);
  const isFrame = selectedShapes.length === 1 && selectedShapes[0].type === 'frame';
  const isGeo = selectedShapes.some(
    (shape) => shape.type === 'xi-geo' || shape.type === 'xi-polygon',
  );
  const isRichText = selectedShapes.some((shape) => shapesWithRichTextSet.has(shape.type));
  const isCoordinateAxes =
    selectedShapes.length === 1 && selectedShapes[0].type === 'coordinate-axes';
  const isFlipCard = selectedShapes.length === 1 && selectedShapes[0].type === 'flip-card';
  const isMathFigure = selectedShapes.length === 1 && selectedShapes[0].type === 'math-figure';
  const isArrowSelection =
    selectedShapes.length > 0 && selectedShapes.every((shape) => shape.type === 'arrow');
  const arrowShapes = isArrowSelection ? (selectedShapes as DrArrowShape[]) : [];
  // Пустую подпись форматировать нечем: сначала её добавляют кнопкой в настройках стрелки
  const hasText =
    isRichText && (!isArrowSelection || arrowShapes.some((a) => hasArrowLabel(editor, a)));

  // --- Данные / вычисления (без ранних return) ---
  const selectedIds = useValue('selection-menu-ids', () => editor.getSelectedShapeIds(), [editor]);
  const isSelect = useValue('selection-menu-select', () => editor.isIn('select'), [editor]);
  const isBrushing = useValue('selection-menu-brushing', () => editor.isIn('select.brushing'), [
    editor,
  ]);
  const isEditingShape = useValue(
    'selection-menu-editing',
    () => editor.isIn('select.editing_shape'),
    [editor],
  );
  const screenBounds = useValue(
    'selection-menu-bounds',
    () => editor.getSelectionRotatedScreenBounds(),
    [editor],
  );

  // --- Обработчики (хуки всегда вызываются) ---
  const handleDuplicate = useCallback(() => {
    if (!selectedIds.length) return;
    editor.duplicateShapes(selectedIds);
  }, [editor, selectedIds]);

  const handleDelete = useCallback(() => {
    if (!selectedIds.length) return;
    editor.deleteShapes(selectedIds);
  }, [editor, selectedIds]);

  // --- Логика показа ПОСЛЕ хуков ---
  // Скрываем меню в readonly режиме или если нет выделения
  if (isReadonly) return null;

  const shouldShow =
    selectedIds.length > 0 && isSelect && !isBrushing && !isEditingShape && !!screenBounds;

  if (!shouldShow) return null;

  // --- Перевод координат в систему контейнера ---
  const container = editor.getContainer();
  const rect = container.getBoundingClientRect();
  const localX = screenBounds!.x - rect.left;
  const localY = screenBounds!.y - rect.top;
  const centerX = localX + screenBounds!.width / 2;
  let offset = isFrame ? MENU_OFFSET_FRAME : MENU_OFFSET;
  if (selectedShapes.length === 1 && !isLocked && isConnectableShape(selectedShapes[0])) {
    offset = editor.getInstanceState().isCoarsePointer
      ? MENU_OFFSET_CONNECTABLE_COARSE
      : MENU_OFFSET_CONNECTABLE;
  }
  const topY = localY - offset;

  return (
    <div
      className="border-border-default bg-background-surface pointer-events-auto absolute z-30 flex items-center gap-0.5 rounded-xl border p-1 shadow-md"
      style={{
        left: centerX,
        top: topY,
        transform: 'translate(-50%, -100%)',
        transition: 'left 60ms linear, top 60ms linear',
      }}
      onPointerDown={(e) => {
        editor.markEventAsHandled(e);
        e.stopPropagation();
      }}
    >
      {isLocked ? (
        <>
          <Button
            variant="none"
            size="s"
            className={boardSelectionToolbarButtonClass}
            onClick={() => {
              editor.toggleLock(selectedIds);
            }}
            title={t('toolbar.unlock', { modKey })}
          >
            <Unlocked className={boardSelectionToolbarIconClass} />
          </Button>
          <MoreActionsMenu />
        </>
      ) : (
        <>
          <Button
            variant="none"
            size="s"
            className={boardSelectionToolbarButtonClass}
            onClick={handleDuplicate}
            title={t('toolbar.duplicate')}
          >
            <Copy className={boardSelectionToolbarIconClass} />
          </Button>
          <Button
            variant="none"
            size="s"
            className={boardSelectionToolbarButtonClass}
            onClick={handleDelete}
            title={t('toolbar.delete')}
          >
            <Trash className={boardSelectionToolbarIconClass} />
          </Button>
          <Button
            variant="none"
            size="s"
            className={boardSelectionToolbarButtonClass}
            onClick={() => {
              editor.toggleLock(selectedIds);
            }}
            title={t('toolbar.lock', { modKey })}
          >
            <Locked className={boardSelectionToolbarIconClass} />
          </Button>
          {isArrowSelection && <ArrowControls />}
          <ShapeTypePicker />
          {isGeo && <BorderPicker />}
          {isCoordinateAxes && <CoordinateAxesSettingsPicker />}
          {isMathFigure && <MathFigureSettingsPicker />}
          <ColorPicker />
          <TextColorPicker />
          {hasText && <TextEditorToolbar editor={editor} />}
          {hasText && <VisualizeSelectionButton />}
          {isFlipCard && <FlipCardImageButton />}

          <MoreActionsMenu />
        </>
      )}
    </div>
  );
});
