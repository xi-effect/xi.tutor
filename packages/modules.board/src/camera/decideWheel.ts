import type { ResolvedShortcut } from 'modules.shortcuts';

export type { WheelDevice } from './navigation';

export function panButtonFromResolved(resolved: readonly ResolvedShortcut[]): number | null {
  const pan = resolved.find((item) => item.action.id === 'board.viewport.pan');
  if (!pan || pan.source === 'disabled' || pan.bindings.length === 0) return null;
  for (const binding of pan.bindings) {
    const mouse = binding.inputs.find((input) => input.type === 'mouse');
    if (!mouse || mouse.type !== 'mouse') continue;
    if (mouse.button === 0 || mouse.button === 2 || mouse.button === 5) continue;
    return mouse.button;
  }
  return null;
}
