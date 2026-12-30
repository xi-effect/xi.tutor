import { Sticker } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useEditor, useValue } from '@ibodr/draw';
import { useDrawStyles } from '../../../../hooks';
import { useDrawStore } from '../../../../store';
import { BOARD_COLORS } from '../../../../utils/boardColors';
import { isBoardToolRepeating, selectBoardTool, useBoardToolPress } from '../../../../tools';

const stickerColors = [
  ...BOARD_COLORS.filter((color) => color.name === 'grey'),
  ...BOARD_COLORS.filter(
    (color) => color.name !== 'black' && color.name !== 'white' && color.name !== 'grey',
  ),
];

export const ColorSet = ({
  className,
  vertical = false,
}: {
  className?: string;
  vertical?: boolean;
}) => {
  const editor = useEditor();
  const { setStickerColor, stickerColor } = useDrawStore();
  const { setColor } = useDrawStyles();
  const bindPress = useBoardToolPress();
  const repeating = useValue('sticker-tool-repeat', () => isBoardToolRepeating(editor), [editor]);

  const handleColorClick = (colorName: string, repeat: boolean) => {
    setColor(colorName);
    setStickerColor(colorName);
    if (editor.getEditingShapeId() && editor.getCurrentToolId() === 'select') {
      return;
    }
    const keepRepeat = isBoardToolRepeating(editor) && editor.getCurrentToolId() === 'note';
    selectBoardTool(editor, 'note', { repeat: repeat || keepRepeat });
  };

  return (
    <div
      className={cn(
        'border-border-default bg-background-surface flex gap-2 rounded-xl border p-1',
        vertical ? 'flex-col' : 'flex-wrap',
        className,
      )}
    >
      {stickerColors.map(({ name, fillClass }) => {
        const isActive = name === stickerColor;
        return (
          <div
            key={name}
            className={`flex rounded-lg p-1 ${isActive ? 'border-border-focus border' : 'border border-transparent'} ${
              isActive && repeating ? 'ring-border-focus ring-2 ring-inset' : ''
            }`}
          >
            <button
              type="button"
              className="touch-manipulation bg-transparent text-left"
              aria-label={name}
              {...bindPress({
                id: name,
                onSingle: () => handleColorClick(name, false),
                onDouble: () => handleColorClick(name, true),
              })}
            >
              <Sticker className={fillClass} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
