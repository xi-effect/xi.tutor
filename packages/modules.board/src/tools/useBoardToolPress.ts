import { useRef, type MouseEvent, type PointerEvent } from 'react';

const DOUBLE_PRESS_MS = 400;

type PressHandlerOptions = {
  id: string;
  onSingle: () => void;
  onDouble?: () => void;
};

/**
 * Одинарное нажатие срабатывает сразу. Второе нажатие по той же цели
 * в пределах интервала один раз вызывает onDouble. Разные цели не считаются
 * двойным нажатием. onDoubleClick не используется, чтобы не повторять операцию.
 */
export function useBoardToolPress() {
  const lastPressRef = useRef<{ id: string; at: number } | null>(null);

  return ({ id, onSingle, onDouble }: PressHandlerOptions) => ({
    onPointerDown: (event: PointerEvent) => {
      event.stopPropagation();
    },
    onClick: (event: MouseEvent) => {
      event.stopPropagation();
      const now = Date.now();
      const last = lastPressRef.current;
      const isDouble = Boolean(
        onDouble && last && last.id === id && now - last.at <= DOUBLE_PRESS_MS,
      );
      lastPressRef.current = { id, at: now };
      if (isDouble) {
        lastPressRef.current = null;
        onDouble?.();
        return;
      }
      onSingle();
    },
  });
}
