import { useState } from 'react';
import { useEditor } from '@ibodr/draw';
import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { cn } from '@xipkg/utils';
import { boardMenuSurfaceClass, boardSelectionToolbarButtonClass } from '../../boardTheme';

type IconOption<Id extends string> = {
  id: Id;
  label: string;
  Icon: () => React.ReactNode;
};

/** Кнопка панели, которая открывает список вариантов с иконками. */
export const IconOptionPicker = <Id extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: IconOption<Id>[];
  /** null — у выделенных объектов разные значения. */
  value: Id | null;
  onChange: (id: Id) => void;
  className?: string;
}) => {
  const editor = useEditor();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value);
  const TriggerIcon = (selected ?? options[0]).Icon;

  const stopBoardPointer = (event: React.PointerEvent) => {
    editor.markEventAsHandled(event);
    event.stopPropagation();
    // Нативный stop нужен отдельно: React-делегирование не всегда
    // останавливает всплытие до document, где поповер инструмента
    // считает клик «снаружи» и закрывается.
    event.nativeEvent.stopPropagation();
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="none"
          size="s"
          className={cn(boardSelectionToolbarButtonClass, className)}
          aria-label={label}
          title={selected ? `${label}: ${selected.label}` : label}
          onPointerDown={stopBoardPointer}
        >
          <span className="flex size-6 items-center justify-center [&_svg]:size-6">
            <TriggerIcon />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        sideOffset={8}
        className={cn(boardMenuSurfaceClass, 'z-60 flex min-w-44 flex-col gap-0.5 rounded-xl p-1')}
        onPointerDown={stopBoardPointer}
      >
        {options.map(({ id, label: optionLabel, Icon }) => {
          const isActive = id === value;
          return (
            <DropdownMenuItem
              key={id}
              className={cn(
                'text-text-primary flex items-center gap-2 rounded-lg px-2',
                '[&_svg]:fill-none [&_svg]:stroke-current',
                isActive &&
                  'bg-status-info-background text-text-link hover:bg-status-info-background hover:text-text-link font-medium',
              )}
              onPointerDown={(event) => {
                if (event.button !== 0) return;
                // Поповер инструмента закрывается на pointerdown снаружи и
                // снимает это меню раньше click, поэтому onSelect не успевает.
                onChange(id);
              }}
              onSelect={() => onChange(id)}
            >
              <span className="flex size-6 shrink-0 items-center justify-center [&_svg]:size-6">
                <Icon />
              </span>
              <span className="min-w-0 flex-1">{optionLabel}</span>
              {isActive ? (
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0">
                  <path
                    d="M3.5 8.2 L6.4 11.1 L12.5 4.8"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <span className="size-4 shrink-0" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
