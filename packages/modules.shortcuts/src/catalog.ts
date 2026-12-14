import { binding, mouseBinding, wheelBinding } from './binding';
import type { ShortcutAction, ShortcutModifier } from './types';

const key = (code: string, ...modifiers: ShortcutModifier[]) => binding([code], modifiers);

function define(action: ShortcutAction): ShortcutAction {
  return action;
}

const board = (
  id: string,
  titleKey: string,
  bindings: ShortcutAction['defaultBindings'],
  extra: Partial<ShortcutAction> = {},
): ShortcutAction =>
  define({
    id,
    category: 'board',
    titleKey,
    contexts: ['board'],
    defaultBindings: bindings,
    customizable: true,
    allowInEditable: false,
    allowInModal: false,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: false,
    executedBy: 'engine',
    ...extra,
  });

const call = (
  id: string,
  titleKey: string,
  bindings: ShortcutAction['defaultBindings'],
  extra: Partial<ShortcutAction> = {},
): ShortcutAction =>
  define({
    id,
    category: 'call',
    titleKey,
    contexts: ['call'],
    defaultBindings: bindings,
    customizable: true,
    allowInEditable: true,
    allowInModal: false,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: false,
    executedBy: 'engine',
    ...extra,
  });

/**
 * Камера и демонстрация не используют Ctrl/Cmd+Shift+V и Ctrl/Cmd+Shift+S:
 * это вставка без форматирования и зачёркивание текста на доске.
 * Рука не использует Ctrl/Cmd+Shift+H: это выделение текста в редакторе.
 * Микрофон оставлен на Ctrl/Cmd+Shift+M — так он уже привычен и с доской не спорит.
 */
export const shortcutActions: ShortcutAction[] = [
  board('board.tool.select', 'actions.board.tool.select', [key('KeyV')], {
    host: { library: 'board', kind: 'tool', id: 'select' },
  }),
  board('board.tool.hand', 'actions.board.tool.hand', [key('KeyH')], {
    host: { library: 'board', kind: 'tool', id: 'hand' },
  }),
  board(
    'board.tool.pen',
    'actions.board.tool.pen',
    [key('KeyP'), key('KeyD'), key('KeyB'), key('KeyX')],
    {
      host: { library: 'board', kind: 'tool', id: 'draw' },
    },
  ),
  board('board.tool.text', 'actions.board.tool.text', [key('KeyT')], {
    host: { library: 'board', kind: 'tool', id: 'text' },
  }),
  board('board.tool.shapes', 'actions.board.tool.shapes', [key('KeyG')]),
  board('board.tool.arrow', 'actions.board.tool.arrow', [key('KeyA')], {
    host: { library: 'board', kind: 'tool', id: 'arrow' },
  }),
  board('board.tool.eraser', 'actions.board.tool.eraser', [key('KeyE')], {
    host: { library: 'board', kind: 'tool', id: 'eraser' },
  }),
  board('board.tool.laser', 'actions.board.tool.laser', [key('KeyK')], {
    host: { library: 'board', kind: 'tool', id: 'laser' },
  }),
  board('board.tool.frame', 'actions.board.tool.frame', [key('KeyF')], {
    host: { library: 'board', kind: 'tool', id: 'frame' },
  }),
  board('board.tool.lock', 'actions.board.tool.lock', [key('KeyQ')], {
    host: { library: 'board', kind: 'action', id: 'toggle-tool-lock' },
  }),
  board('board.tool.line', 'actions.board.tool.line', [key('KeyL')], {
    host: { library: 'board', kind: 'tool', id: 'line' },
  }),
  board('board.tool.note', 'actions.board.tool.note', [key('KeyN')], {
    host: { library: 'board', kind: 'tool', id: 'note' },
  }),
  board('board.tool.highlight', 'actions.board.tool.highlight', [key('KeyD', 'Shift')], {
    host: { library: 'board', kind: 'tool', id: 'highlight' },
  }),
  board('board.history.undo', 'actions.board.history.undo', [key('KeyZ', 'Primary')], {
    host: { library: 'board', kind: 'action', id: 'undo' },
  }),
  board(
    'board.history.redo',
    'actions.board.history.redo',
    [key('KeyZ', 'Primary', 'Shift'), key('KeyY', 'Primary')],
    { host: { library: 'board', kind: 'action', id: 'redo' } },
  ),
  board(
    'board.selection.selectAll',
    'actions.board.selection.selectAll',
    [key('KeyA', 'Primary')],
    {
      host: { library: 'board', kind: 'action', id: 'select-all' },
    },
  ),
  board('board.selection.deselect', 'actions.board.selection.deselect', [key('Escape')]),
  board(
    'board.selection.delete',
    'actions.board.selection.delete',
    [key('Delete'), key('Backspace')],
    { host: { library: 'board', kind: 'action', id: 'delete' } },
  ),
  board(
    'board.selection.duplicate',
    'actions.board.selection.duplicate',
    [key('KeyD', 'Primary')],
    {
      host: { library: 'board', kind: 'action', id: 'duplicate' },
    },
  ),
  board('board.selection.group', 'actions.board.selection.group', [key('KeyG', 'Primary')], {
    host: { library: 'board', kind: 'action', id: 'group' },
  }),
  board(
    'board.selection.ungroup',
    'actions.board.selection.ungroup',
    [key('KeyG', 'Primary', 'Shift')],
    { host: { library: 'board', kind: 'action', id: 'ungroup' } },
  ),
  board(
    'board.selection.lock',
    'actions.board.selection.lock',
    [key('KeyL', 'Primary'), key('KeyL', 'Shift')],
    { host: { library: 'board', kind: 'action', id: 'toggle-lock' } },
  ),
  board('board.clipboard.copy', 'actions.board.clipboard.copy', [key('KeyC', 'Primary')], {
    customizable: false,
    executedBy: 'host',
    host: { library: 'board', kind: 'action', id: 'copy' },
  }),
  board('board.clipboard.cut', 'actions.board.clipboard.cut', [key('KeyX', 'Primary')], {
    customizable: false,
    executedBy: 'host',
    host: { library: 'board', kind: 'action', id: 'cut' },
  }),
  board('board.clipboard.paste', 'actions.board.clipboard.paste', [key('KeyV', 'Primary')], {
    customizable: false,
    executedBy: 'host',
    host: { library: 'board', kind: 'action', id: 'paste' },
  }),
  board('board.viewport.zoomIn', 'actions.board.viewport.zoomIn', [key('Equal', 'Primary')], {
    allowRepeat: true,
    host: { library: 'board', kind: 'action', id: 'zoom-in' },
  }),
  board('board.viewport.zoomOut', 'actions.board.viewport.zoomOut', [key('Minus', 'Primary')], {
    allowRepeat: true,
    host: { library: 'board', kind: 'action', id: 'zoom-out' },
  }),
  board(
    'board.viewport.zoomReset',
    'actions.board.viewport.zoomReset',
    [key('Digit0', 'Primary'), key('Digit0', 'Shift')],
    { host: { library: 'board', kind: 'action', id: 'zoom-to-100' } },
  ),
  board(
    'board.viewport.zoomFit',
    'actions.board.viewport.zoomFit',
    [key('Digit1', 'Primary'), key('Digit1', 'Shift')],
    { host: { library: 'board', kind: 'action', id: 'zoom-to-fit' } },
  ),
  board('board.viewport.wheelZoom', 'actions.board.viewport.wheelZoom', [], {
    passive: true,
    customizable: false,
    executedBy: 'host',
    triggerMode: 'wheel',
    descriptionKey: 'actions.board.viewport.wheelZoomHint',
  }),
  board(
    'board.viewport.wheelPan',
    'actions.board.viewport.wheelPan',
    [wheelBinding('vertical', ['Primary'])],
    {
      passive: true,
      customizable: false,
      executedBy: 'host',
      triggerMode: 'wheel',
      descriptionKey: 'actions.board.viewport.wheelPanHint',
    },
  ),
  board(
    'board.viewport.wheelPanX',
    'actions.board.viewport.wheelPanX',
    [wheelBinding('vertical', ['Shift']), wheelBinding('horizontal')],
    {
      passive: true,
      customizable: false,
      executedBy: 'host',
      triggerMode: 'wheel',
      descriptionKey: 'actions.board.viewport.wheelPanXHint',
    },
  ),
  board('board.viewport.pan', 'actions.board.viewport.pan', [mouseBinding(1)], {
    passive: true,
    executedBy: 'host',
    triggerMode: 'hold',
    descriptionKey: 'actions.board.viewport.panHint',
  }),
  board('board.help.open', 'actions.board.help.open', [key('F1')]),

  call(
    'call.microphone.toggle',
    'actions.call.microphone.toggle',
    [key('KeyM', 'Primary', 'Shift')],
    {
      allowSystemGlobal: true,
    },
  ),
  call('call.camera.toggle', 'actions.call.camera.toggle', [key('KeyV', 'Primary', 'Alt')], {
    allowSystemGlobal: true,
  }),
  call('call.hand.toggle', 'actions.call.hand.toggle', [key('KeyH', 'Primary', 'Alt')], {
    allowSystemGlobal: true,
  }),
  call('call.screenShare.toggle', 'actions.call.screenShare.toggle', [
    key('KeyS', 'Primary', 'Alt'),
  ]),
  call('call.chat.toggle', 'actions.call.chat.toggle', []),
  call('call.layout.toggle', 'actions.call.layout.toggle', []),
  call('call.window.float', 'actions.call.window.float', [], { allowSystemGlobal: true }),
  call('call.fullscreen.toggle', 'actions.call.fullscreen.toggle', []),
  call('call.microphone.pushToTalk', 'actions.call.microphone.pushToTalk', [], {
    triggerMode: 'hold',
    descriptionKey: 'actions.call.pushToTalk.hint',
  }),
  call('call.leave', 'actions.call.leave', [], { sensitive: true, allowInEditable: false }),

  define({
    id: 'annotation.tool.pointer',
    category: 'annotation',
    titleKey: 'actions.annotation.pointer',
    contexts: ['annotation'],
    defaultBindings: [key('KeyV')],
    customizable: false,
    allowInEditable: false,
    allowInModal: false,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: true,
    executedBy: 'host',
  }),
  define({
    id: 'annotation.tool.pen',
    category: 'annotation',
    titleKey: 'actions.annotation.pen',
    contexts: ['annotation'],
    defaultBindings: [key('KeyP')],
    customizable: false,
    allowInEditable: false,
    allowInModal: false,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: true,
    executedBy: 'host',
  }),
  define({
    id: 'annotation.tool.highlighter',
    category: 'annotation',
    titleKey: 'actions.annotation.highlighter',
    contexts: ['annotation'],
    defaultBindings: [key('KeyH')],
    customizable: false,
    allowInEditable: false,
    allowInModal: false,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: true,
    executedBy: 'host',
  }),
  define({
    id: 'annotation.tool.eraser',
    category: 'annotation',
    titleKey: 'actions.annotation.eraser',
    contexts: ['annotation'],
    defaultBindings: [key('KeyE')],
    customizable: false,
    allowInEditable: false,
    allowInModal: false,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: true,
    executedBy: 'host',
  }),
  define({
    id: 'call.remoteControl.stop',
    category: 'remoteControl',
    titleKey: 'actions.remoteControl.stop',
    descriptionKey: 'actions.remoteControl.stopHint',
    contexts: ['remote-control'],
    defaultBindings: [key('Escape', 'Control', 'Alt')],
    customizable: false,
    allowInEditable: true,
    allowInModal: true,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: true,
    allowSystemGlobal: false,
    sensitive: false,
    passive: true,
    executedBy: 'host',
  }),
  define({
    id: 'app.shortcuts.open',
    category: 'app',
    titleKey: 'actions.app.shortcuts',
    contexts: ['app'],
    defaultBindings: [],
    customizable: true,
    allowInEditable: true,
    allowInModal: true,
    allowRepeat: false,
    triggerMode: 'press',
    bypassBlock: false,
    allowSystemGlobal: false,
    sensitive: false,
    passive: false,
    executedBy: 'engine',
  }),
];

export function getShortcutAction(actionId: string): ShortcutAction | undefined {
  return shortcutActions.find((action) => action.id === actionId);
}

export { mouseBinding };
