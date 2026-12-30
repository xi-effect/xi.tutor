import { useEffect, useState } from 'react';
import {
  cancelPendingConnection,
  completePendingConnection,
  getPendingConnection,
  previewPendingConnection,
  track,
  useEditor,
  type PendingConnection,
} from '@ibodr/draw';
import { Circle, Copy, Diamond, MenuDots, Rectangle, Sticker, TText } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import {
  getConnectedShapeChoice,
  type ConnectedShapeOption,
} from '../../../shapes/connections/connectedShapeChoices';
import { boardPanelClass } from '../../boardTheme';
import { SolidLineIcon } from '../popups/Arrows/lineStyleIcons';
import { OvalIcon, ParallelogramIcon, RoundedRectangleIcon } from '../popups/Shapes/figureIcons';
import { flowchartShapes, shapes } from '../popups/Shapes/shapeVariants';

type MenuItem = {
  id: string;
  labelKey: string;
  icon: React.ReactNode;
  option: ConnectedShapeOption;
};

const geoItem = (
  geo: Extract<ConnectedShapeOption, { type: 'geo' }>['geo'],
  labelKey: string,
  icon: React.ReactNode,
  lockAspect?: boolean,
): MenuItem => ({ id: geo, labelKey, icon, option: { type: 'geo', geo, lockAspect } });

const MAIN_ITEMS: MenuItem[] = [
  { id: 'same', labelKey: 'connections.same', icon: <Copy />, option: { type: 'same' } },
  geoItem('rectangle', 'shapesPopup.geo.rectangle', <Rectangle />),
  geoItem('rounded-rectangle', 'shapesPopup.geo.roundedRectangle', <RoundedRectangleIcon />),
  geoItem('diamond', 'shapesPopup.geo.diamond', <Diamond />),
  geoItem('oval', 'shapesPopup.geo.oval', <OvalIcon />),
  geoItem('rhombus', 'shapesPopup.geo.rhombus', <ParallelogramIcon />),
  geoItem('ellipse', 'connections.circle', <Circle />, true),
  { id: 'note', labelKey: 'connections.note', icon: <Sticker />, option: { type: 'note' } },
  { id: 'text', labelKey: 'connections.text', icon: <TText />, option: { type: 'text' } },
];

const LINE_ITEM: MenuItem = {
  id: 'line',
  labelKey: 'connections.line',
  icon: <SolidLineIcon />,
  option: { type: 'line' },
};

const mainGeos = new Set(MAIN_ITEMS.map((item) => item.id));

/** Остальные фигуры из общего набора: по одной на каждый контур. */
const OTHER_ITEMS: MenuItem[] = [...flowchartShapes, ...shapes].flatMap((item) => {
  if (!item.geo || mainGeos.has(item.geo)) return [];
  mainGeos.add(item.geo);
  return [geoItem(item.geo, item.labelKey, item.icon)];
});

const MENU_WIDTH = 212;
const MENU_HEIGHT = 90;
const MENU_HEIGHT_EXPANDED = 180;
const EDGE = 8;
const MIN_GAP = 24;
const MAX_GAP = 140;

const itemClass =
  'hover:bg-status-info-background focus-visible:bg-status-info-background text-icon-primary flex size-8 touch-manipulation items-center justify-center rounded-lg bg-transparent p-1 [&_svg]:size-6';

/** Меню стоит сбоку от будущего объекта, чтобы не закрывать его предпросмотр. */
function getMenuPosition(
  editor: ReturnType<typeof useEditor>,
  { sourceId, point }: PendingConnection,
  height: number,
) {
  const bounds = editor.getShapePageBounds(sourceId);
  const { x, y } = editor.pageToViewport(point);
  if (!bounds) return { left: x, top: y };

  const viewport = editor.getViewportScreenBounds();
  const zoom = editor.getZoomLevel();
  const getGap = (size: number) => Math.min(Math.max((size * zoom) / 2 + 16, MIN_GAP), MAX_GAP);
  const isHorizontal = Math.abs(point.x - bounds.center.x) > Math.abs(point.y - bounds.center.y);

  let left = x - MENU_WIDTH / 2;
  let top = y - height / 2;
  if (isHorizontal) {
    const gap = getGap(bounds.height);
    top = y + gap;
    if (top + height > viewport.h - EDGE) top = y - gap - height;
  } else {
    const gap = getGap(bounds.width);
    left = x + gap;
    if (left + MENU_WIDTH > viewport.w - EDGE) left = x - gap - MENU_WIDTH;
  }

  return {
    left: Math.max(EDGE, Math.min(left, viewport.w - MENU_WIDTH - EDGE)),
    top: Math.max(EDGE, Math.min(top, viewport.h - height - EDGE)),
  };
}

/** Выбор объекта на конце связи, которую отпустили в пустом месте доски. */
export const ConnectedShapeMenu = track(function ConnectedShapeMenu() {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const [isExpanded, setIsExpanded] = useState(false);
  const pending = getPendingConnection(editor);
  const isOpen = pending !== null;

  useEffect(() => {
    if (!isOpen) return;
    // Раньше открытого поповера инструментов: сначала отменяется незавершённая связь
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      cancelPendingConnection(editor);
      editor.focus();
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      setIsExpanded(false);
    };
  }, [editor, isOpen]);

  const source = pending && editor.getShape(pending.sourceId);
  if (!pending || !source) return null;

  const renderItem = ({ id, labelKey, icon, option }: MenuItem) => {
    const preview = () => previewPendingConnection(editor, getConnectedShapeChoice(source, option));
    return (
      <button
        key={id}
        type="button"
        role="menuitem"
        className={itemClass}
        title={t(labelKey)}
        aria-label={t(labelKey)}
        data-connected-shape={id}
        onPointerEnter={preview}
        onFocus={preview}
        onClick={() => completePendingConnection(editor, getConnectedShapeChoice(source, option))}
      >
        {icon}
      </button>
    );
  };

  return (
    <div
      role="menu"
      aria-label={t('connections.label')}
      className={cn(
        boardPanelClass,
        'pointer-events-auto absolute z-30 flex flex-wrap gap-0.5 p-1 shadow-md',
      )}
      style={{
        width: MENU_WIDTH,
        ...getMenuPosition(editor, pending, isExpanded ? MENU_HEIGHT_EXPANDED : MENU_HEIGHT),
      }}
      onPointerDown={(event) => {
        editor.markEventAsHandled(event);
        event.stopPropagation();
      }}
      onPointerLeave={() => previewPendingConnection(editor, null)}
    >
      {MAIN_ITEMS.map(renderItem)}
      <button
        type="button"
        role="menuitem"
        aria-expanded={isExpanded}
        className={cn(itemClass, isExpanded && 'bg-status-info-background')}
        title={t('connections.more')}
        aria-label={t('connections.more')}
        data-connected-shape="more"
        onPointerEnter={() => previewPendingConnection(editor, null)}
        onClick={() => setIsExpanded((value) => !value)}
      >
        <MenuDots />
      </button>
      {renderItem(LINE_ITEM)}
      {isExpanded && (
        <div className="border-border-default mt-0.5 flex w-full flex-wrap gap-0.5 border-t pt-1">
          {OTHER_ITEMS.map(renderItem)}
        </div>
      )}
    </div>
  );
});
