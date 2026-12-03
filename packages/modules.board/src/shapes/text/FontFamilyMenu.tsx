import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Editor as TipTapEditor } from '@tiptap/core';
import { cn } from '@xipkg/utils';
import { boardMenuSurfaceClass } from '../../ui/boardTheme';
import { BOARD_FONT, BOARD_FONT_OPTION, BOARD_FONTS, type BoardFont } from './boardFonts';
import { chooseTypingFont, getTypingFont, subscribeTypingFont } from './boardTextFont';

const keepTextSelection = (event: React.MouseEvent) => {
  event.preventDefault();
};

export const FontFamilyMenu = ({ textEditor }: { textEditor: TipTapEditor | null }) => {
  const fontId = useSyncExternalStore(subscribeTypingFont, getTypingFont, getTypingFont);
  const [open, setOpen] = useState(false);
  const current =
    fontId === BOARD_FONT ? BOARD_FONT_OPTION : BOARD_FONTS.find((font) => font.id === fontId);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-board-font-menu]')) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const choose = (font: BoardFont) => {
    chooseTypingFont(textEditor, font.id);
    setOpen(false);
  };

  return (
    <div className="relative" data-board-font-menu="">
      <button
        type="button"
        className="hover:bg-status-info-background data-[state=open]:bg-status-info-background h-8 max-w-36 truncate rounded-lg border-0 bg-transparent px-2 text-left text-sm font-normal shadow-none"
        data-state={open ? 'open' : 'closed'}
        title="Шрифт"
        style={current?.family ? { fontFamily: current.family } : undefined}
        onMouseDown={keepTextSelection}
        onClick={() => setOpen((value) => !value)}
      >
        {current?.label ?? BOARD_FONT_OPTION.label}
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Шрифт"
          className={cn(
            boardMenuSurfaceClass,
            'absolute bottom-full left-0 z-10 mb-2 max-h-64 w-52 overflow-y-auto rounded-xl p-1',
          )}
          onMouseDown={keepTextSelection}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {[BOARD_FONT_OPTION, ...BOARD_FONTS].map((font) => {
            const selected = font.id === fontId;
            return (
              <button
                key={font.id}
                type="button"
                role="option"
                aria-selected={selected}
                className={cn(
                  'block w-full truncate rounded-lg border-0 bg-transparent px-2 py-1.5 text-left text-sm font-normal shadow-none',
                  selected ? 'bg-status-info-background' : 'hover:bg-status-info-background',
                )}
                style={font.family ? { fontFamily: font.family } : undefined}
                onMouseDown={keepTextSelection}
                onClick={() => choose(font)}
              >
                {font.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
