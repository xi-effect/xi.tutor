import {
  DrGeoShape,
  DrRichText,
  HTMLContainer,
  RichTextArea,
  RichTextLabel,
  SVGContainer,
  flowchartGeoTypeDefinitions,
  getColorValue,
  getFontFamily,
  getGeoShapePath,
  toRichText,
  useEditor,
  useValue,
} from '@ibodr/draw';
import { runWithoutHistory } from '../../utils/runWithoutHistory';
import { getHighlightInkVars } from '../text/highlightStyle';
import { getGeoLabelArea } from './geoLabelArea';
import { getFillColor, getGeoTextColor, getSizeInPixels } from './geoUtils';
import type { XiGeoShape, XiGeoShapeProps } from './type';

type XiGeoComponentT = {
  shape: XiGeoShape;
};

type RichTextChangeDataT = {
  richText: DrRichText;
};

export const XiGeoComponent: React.FC<XiGeoComponentT> = ({ shape }) => {
  const editor = useEditor();
  const { borderColor, color, fill, size, text, w, labelColor, font, richText } =
    shape.props as XiGeoShapeProps;

  // Логика для обратной совместимости со старыми фигурами
  // Проверяем есть ли контент в text, если он есть, значит фигуру ранее не использовали с richText,
  // если контент в text есть, то ставим text в richText, а text удаляем.
  if (text) {
    runWithoutHistory(editor, () => {
      editor.updateShape({
        id: shape.id,
        type: shape.type,
        props: {
          ...shape.props,
          richText: toRichText(text),
          text: '',
        },
      });
    });
  }

  const theme = useValue('theme', () => editor.getCurrentTheme(), [editor]);
  const colorMode = useValue('colorMode', () => editor.getColorMode(), [editor]);
  const colors = theme.colors[colorMode];
  const isSelected = useValue('isSelected', () => editor.getOnlySelectedShapeId() === shape.id, [
    editor,
    shape.id,
  ]);
  const isEditing = useValue('isEditing', () => editor.getEditingShapeId() === shape.id, [
    editor,
    shape.id,
  ]);

  // Высота вместе с приростом под длинный текст: по ней же считаются контур и привязки стрелок
  const h = shape.props.h + shape.props.growY;
  const path = getGeoShapePath(shape as unknown as DrGeoShape, 0, flowchartGeoTypeDefinitions);
  const labelArea = getGeoLabelArea(shape.props.geo, w, h);
  const fillColor = getFillColor(colors, fill, color);
  const hasBorder = borderColor !== 'none';
  const strokeWidth = hasBorder ? getSizeInPixels(size) : 0;
  const strokeColor = hasBorder ? getColorValue(colors, borderColor, 'fill') : 'none';
  const textColor = getGeoTextColor(colors, { labelColor, fill, color });

  const fontFamily = getFontFamily(theme, font ?? 'draw');

  // Устанавливаем текст в фигуру;
  const changeRichTextHandle = ({ richText }: RichTextChangeDataT) => {
    editor.updateShape({
      id: shape.id,
      type: shape.type,
      props: {
        ...shape.props,
        richText,
      },
    });
  };

  return (
    <HTMLContainer
      className="relative flex items-center justify-center"
      style={{
        width: w,
        height: h,
      }}
    >
      <SVGContainer>
        <path d={path.toD({ onlyFilled: true })} fill={fillColor} />
        <path
          d={path.toD()}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      </SVGContainer>
      <div
        className="absolute z-10"
        style={{
          left: labelArea.x,
          top: labelArea.y,
          width: labelArea.w,
          height: labelArea.h,
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          // Поле ввода наследует шрифт: иначе текст при вводе мельче, чем после него
          fontSize: theme.fontSize,
          fontFamily,
          lineHeight: theme.lineHeight,
          color: textColor,
          ...getHighlightInkVars(labelColor),
        }}
      >
        {isEditing ? (
          <RichTextArea
            shapeId={shape.id}
            handleChange={changeRichTextHandle}
            handleBlur={() => {}}
            handlePaste={() => {}}
            handleDoubleClick={() => {}}
            handleFocus={() => {}}
            handleInputPointerDown={() => {}}
            handleKeyDown={() => {}}
            isEditing
            richText={richText}
          />
        ) : (
          <RichTextLabel
            richText={richText}
            type="xi-geo"
            shapeId={shape.id}
            fontSize={theme.fontSize}
            fontFamily={fontFamily}
            lineHeight={theme.lineHeight}
            textAlign="center"
            verticalAlign="middle"
            isSelected={isSelected}
            labelColor={textColor}
            // Обводка цвета доски нужна тексту без заливки, на заливке она выглядит ореолом
            showTextOutline={fill === 'none'}
            hasCustomTabBehavior
          />
        )}
      </div>
    </HTMLContainer>
  );
};
