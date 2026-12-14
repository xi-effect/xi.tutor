import { useState } from 'react';
import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { cn } from '@xipkg/utils';
import { boardMenuSurfaceClass, boardMenuItemClass } from '../../ui/boardTheme';
import { BOARD_FONT, BOARD_FONT_OPTION, BOARD_FONTS } from './boardFonts';

type SelectionFontFamilyMenuProps = {
  /** Текущий шрифт выделения; null — в выделении смешанные гарнитуры. */
  fontId: string | null;
  /** Применяет шрифт ко всему выделенному элементу. */
  onChange: (fontId: string) => void;
};

/** Селект гарнитуры в панели выделения — как FontFamilyMenu, но на весь элемент. */
export const SelectionFontFamilyMenu = ({ fontId, onChange }: SelectionFontFamilyMenuProps) => {
  const [open, setOpen] = useState(false);
  const current =
    fontId == null
      ? null
      : fontId === BOARD_FONT
        ? BOARD_FONT_OPTION
        : BOARD_FONTS.find((font) => font.id === fontId);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="none"
          size="s"
          className="hover:bg-status-info-background data-[state=open]:bg-status-info-background h-8 max-w-36 shrink-0 rounded-lg px-2"
          title="Шрифт"
          style={current?.family ? { fontFamily: current.family } : undefined}
        >
          <span className="truncate">{current?.label ?? 'Шрифт'}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        sideOffset={8}
        className={cn(boardMenuSurfaceClass, 'z-[60] max-h-64 w-52 overflow-y-auto rounded-xl p-1')}
      >
        {[BOARD_FONT_OPTION, ...BOARD_FONTS].map((font) => (
          <DropdownMenuItem
            key={font.id}
            className={cn(boardMenuItemClass, 'rounded-lg')}
            style={font.family ? { fontFamily: font.family } : undefined}
            onClick={() => {
              onChange(font.id);
              setOpen(false);
            }}
          >
            <span className="truncate">{font.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
