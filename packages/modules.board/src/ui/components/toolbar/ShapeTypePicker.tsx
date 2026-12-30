import { useState } from 'react';
import { track, useEditor } from '@ibodr/draw';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { changeGeoType, getSelectedGeoShapes } from '../../../shapes/geo/changeGeoType';
import { Picker } from '../popups';
import { flowchartShapes, shapes } from '../popups/Shapes/shapeVariants';
import type { TShapeOption } from '../popups/Shapes/types';

type GeoOption = TShapeOption & { geo: NonNullable<TShapeOption['geo']> };

const isGeoOption = (item: TShapeOption): item is GeoOption => item.geo !== undefined;

const commonShapes = shapes.filter(isGeoOption);

/** Общие фигуры и те элементы блок-схем, контуров которых среди них нет. */
const FLOWCHART_OPTIONS: GeoOption[] = flowchartShapes
  .filter(isGeoOption)
  .filter(({ geo }) => !commonShapes.some((item) => item.geo === geo));

const GEO_OPTIONS: GeoOption[] = [...commonShapes, ...FLOWCHART_OPTIONS];

const iconButtonClass =
  'hover:bg-status-info-background text-icon-primary flex size-8 touch-manipulation items-center justify-center rounded-lg border bg-transparent p-1';

/** Смена типа фигур, которые уже стоят на доске. */
export const ShapeTypePicker = track(function ShapeTypePicker() {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const [open, setOpen] = useState(false);

  const selected = getSelectedGeoShapes(editor);
  if (selected.length === 0) return null;

  const optionNames = selected.map(({ props, meta }) => {
    const sameGeo = GEO_OPTIONS.filter((item) => item.geo === props.geo);
    const lockAspect = meta.lockAspect === true;
    return (sameGeo.find((item) => Boolean(item.lockAspect) === lockAspect) ?? sameGeo[0])?.name;
  });
  const current = optionNames.every((name) => name === optionNames[0]) ? optionNames[0] : undefined;
  const triggerOption = GEO_OPTIONS.find((item) => item.name === current) ?? GEO_OPTIONS[0];

  const renderOption = (item: GeoOption) => (
    <button
      key={item.name}
      type="button"
      title={t(item.labelKey)}
      aria-label={t(item.labelKey)}
      aria-pressed={item.name === current}
      data-board-control=""
      data-geo-option={item.name}
      className={cn(
        iconButtonClass,
        item.name === current ? 'border-border-focus' : 'border-transparent',
      )}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => {
        changeGeoType(editor, item);
        setOpen(false);
      }}
    >
      {item.icon}
    </button>
  );

  return (
    <Picker
      open={open}
      setOpen={setOpen}
      triggerTitle={t('geo.changeShape')}
      triggerChild={
        <span className="text-icon-primary flex size-5 items-center justify-center [&_svg]:size-5">
          {triggerOption.icon}
        </span>
      }
      popoverChild={
        <div
          className="flex w-70 max-w-[calc(100vw-3rem)] flex-col gap-2"
          role="group"
          aria-label={t('geo.changeShape')}
        >
          <div className="grid grid-cols-7 gap-1">{commonShapes.map(renderOption)}</div>
          <span className="text-text-secondary px-1 text-xs font-medium">
            {t('shapesPopup.flowchart.title')}
          </span>
          <div className="grid grid-cols-7 gap-1">{FLOWCHART_OPTIONS.map(renderOption)}</div>
        </div>
      }
    />
  );
});
