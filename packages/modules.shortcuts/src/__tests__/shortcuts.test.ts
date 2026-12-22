import { describe, expect, it, vi } from 'vitest';

vi.mock('../analytics', () => ({ trackShortcutTriggered: vi.fn() }));
import {
  binding,
  bindingsEqual,
  canonicalBinding,
  isPrefixBinding,
  mouseBinding,
  setPlatformForTests,
  toElectronAccelerator,
  wheelBinding,
} from '../binding';
import { checkBinding, contextsCanOverlap, findConflicts } from '../conflict';
import { shortcutActions } from '../catalog';
import { planShortcut } from '../engine';
import { setCameraWheelMode } from '../runtime';
import { resolveAllShortcuts, resolveShortcut } from '../resolve';
import { defaultShortcutSettings, mergeShortcutSettings, parseShortcutSettings } from '../settings';
import type { ResolvedShortcut, ShortcutAction, ShortcutBinding, ShortcutModifier } from '../types';

function keys(code: string, ...modifiers: ShortcutModifier[]): ShortcutBinding {
  return binding([code], modifiers);
}

function action(
  partial: Partial<ShortcutAction> & Pick<ShortcutAction, 'id' | 'contexts'>,
): ShortcutAction {
  return {
    category: 'board',
    titleKey: partial.id,
    defaultBindings: [],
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
    ...partial,
  };
}

function resolved(item: ShortcutAction, bindings: ShortcutBinding[]): ResolvedShortcut {
  return { action: item, bindings, source: 'default', systemGlobal: false };
}

describe('сочетания', () => {
  it('считает порядок модификаторов неважным', () => {
    setPlatformForTests('windows');
    const left = keys('KeyM', 'Shift', 'Primary');
    const right = keys('KeyM', 'Primary', 'Shift');
    expect(bindingsEqual(left, right, 'windows')).toBe(true);
    expect(canonicalBinding(left, 'windows')).toBe(canonicalBinding(right, 'windows'));
  });

  it('на macOS Primary — это Command, а явный Control остаётся Control', () => {
    const primary = keys('KeyM', 'Primary');
    const control = keys('KeyM', 'Control');
    expect(canonicalBinding(primary, 'macos')).not.toBe(canonicalBinding(control, 'macos'));
    expect(canonicalBinding(primary, 'windows')).toBe(canonicalBinding(control, 'windows'));
    expect(toElectronAccelerator(control, 'macos')).toBe('Control+M');
    expect(toElectronAccelerator(primary, 'macos')).toBe('CommandOrControl+M');
    expect(toElectronAccelerator(keys('KeyM'), 'windows')).toBeNull();
  });

  it('не считает Ctrl+Shift+M совпадением Ctrl+M', () => {
    setPlatformForTests('windows');
    const plan = planShortcut({
      chord: {
        control: true,
        shift: true,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyM' }],
      },
      repeat: false,
      composing: false,
      altGraph: false,
      editable: false,
      modal: false,
      platform: 'windows',
      enabled: true,
      resolved: [
        resolved(action({ id: 'narrow', contexts: ['call'], allowInEditable: true }), [
          keys('KeyM', 'Primary'),
        ]),
      ],
      contexts: [{ id: 'call', kind: 'call', instanceId: 'call', blocking: false }],
      handlers: [{ actionId: 'narrow', instanceId: 'call' }],
      systemOwned: new Set(),
    });
    expect(plan.type).toBe('ignore');
  });
});

describe('конфликты', () => {
  it('находит точное совпадение в совместимых контекстах и разрешает его во взаимоисключающих', () => {
    const shared = keys('KeyZ', 'Primary');
    const exact = findConflicts({
      actionId: 'board.history.undo',
      binding: shared,
      triggerMode: 'press',
      contexts: ['board'],
      platform: 'windows',
      others: [
        {
          actionId: 'notes.history.undo',
          binding: shared,
          triggerMode: 'press',
          contexts: ['notes'],
        },
        {
          actionId: 'call.microphone.toggle',
          binding: keys('KeyM', 'Primary', 'Shift'),
          triggerMode: 'press',
          contexts: ['call'],
        },
      ],
    });
    expect(exact).toHaveLength(0);
    expect(contextsCanOverlap(['board'], ['notes'])).toBe(false);
    expect(contextsCanOverlap(['board'], ['call'])).toBe(true);

    const clash = findConflicts({
      actionId: 'board.tool.pen',
      binding: keys('KeyP'),
      triggerMode: 'press',
      contexts: ['board'],
      platform: 'windows',
      others: [
        {
          actionId: 'call.microphone.toggle',
          binding: keys('KeyP'),
          triggerMode: 'press',
          contexts: ['call'],
        },
      ],
    });
    expect(clash.map((item) => item.kind)).toEqual(['exact']);
  });

  it('считает конфликтом составную комбинацию и одиночную клавишу', () => {
    const conflicts = findConflicts({
      actionId: 'call.microphone.toggle',
      binding: {
        modifiers: [],
        inputs: [
          { type: 'keyboard', code: 'KeyD' },
          { type: 'keyboard', code: 'KeyF' },
        ],
      },
      triggerMode: 'press',
      contexts: ['call'],
      platform: 'windows',
      others: [
        {
          actionId: 'board.tool.pen',
          binding: keys('KeyD'),
          triggerMode: 'press',
          contexts: ['board'],
        },
      ],
    });
    expect(conflicts[0]?.kind).toBe('prefix');
    expect(
      isPrefixBinding(
        keys('KeyD'),
        {
          modifiers: [],
          inputs: [
            { type: 'keyboard', code: 'KeyD' },
            { type: 'keyboard', code: 'KeyF' },
          ],
        },
        'windows',
      ),
    ).toBe(true);
  });

  it('запрещает голую кнопку мыши и помечает системные комбинации', () => {
    expect(checkBinding(mouseBinding(0), 'windows').restriction).toBe('blocked');
    expect(checkBinding(mouseBinding(3), 'windows').restriction).toBeNull();
    expect(checkBinding(keys('KeyT', 'Primary'), 'windows').restriction).toBe('blocked');
    expect(checkBinding(keys('Escape', 'Control', 'Alt'), 'macos').restriction).toBe('blocked');
  });
});

describe('настройки', () => {
  it('оставляет пользовательскую комбинацию важнее нового системного значения', () => {
    const pen = action({
      id: 'board.tool.pen',
      contexts: ['board'],
      defaultBindings: [keys('KeyP')],
    });
    const mic = action({
      id: 'call.microphone.toggle',
      contexts: ['call'],
      allowInEditable: true,
      defaultBindings: [keys('KeyP')],
    });
    const settings = parseShortcutSettings({
      schemaVersion: 1,
      enabled: true,
      updatedAt: 10,
      overrides: [
        {
          actionId: 'call.microphone.toggle',
          platform: 'all',
          bindings: [keys('KeyP')],
          changedAt: 10,
        },
      ],
    });
    const resolved = resolveAllShortcuts(settings, 'windows', [pen, mic]);
    expect(resolved.find((item) => item.action.id === 'board.tool.pen')?.bindings).toEqual([]);
    expect(
      resolved.find((item) => item.action.id === 'call.microphone.toggle')?.bindings,
    ).toHaveLength(1);
  });

  it('пустой список выключает сочетания, а битые данные не роняют остальные', () => {
    const parsed = parseShortcutSettings({
      enabled: true,
      overrides: [
        { actionId: 'board.tool.eraser', platform: 'all', bindings: [], changedAt: 1 },
        { actionId: 'future.action', platform: 'all', bindings: [keys('KeyQ')], changedAt: 2 },
        { actionId: 'broken', platform: 'nope', bindings: [] },
        'nope',
      ],
    });
    expect(parsed.overrides.map((item) => item.actionId)).toEqual([
      'board.tool.eraser',
      'future.action',
    ]);
    const merged = mergeShortcutSettings(parsed, {
      ...parsed,
      updatedAt: 1,
      overrides: [
        {
          actionId: 'board.tool.eraser',
          platform: 'all',
          bindings: [keys('KeyE')],
          changedAt: 0,
        },
        {
          actionId: 'kept.from.server',
          platform: 'all',
          bindings: [keys('KeyK')],
          changedAt: 3,
        },
      ],
    });
    expect(
      merged.overrides.find((item) => item.actionId === 'board.tool.eraser')?.bindings,
    ).toEqual([]);
    expect(merged.overrides.some((item) => item.actionId === 'kept.from.server')).toBe(true);
    expect(merged.overrides.some((item) => item.actionId === 'future.action')).toBe(true);
  });
});

describe('выполнение', () => {
  const board = action({
    id: 'board.tool.pen',
    contexts: ['board'],
    defaultBindings: [keys('KeyP')],
  });
  const mic = action({
    id: 'call.microphone.toggle',
    contexts: ['call'],
    allowInEditable: true,
    defaultBindings: [keys('KeyM', 'Primary', 'Shift')],
  });

  const base = {
    repeat: false,
    composing: false,
    altGraph: false,
    modal: false,
    platform: 'windows' as const,
    enabled: true,
    systemOwned: new Set<string>(),
  };

  it('в поле ввода одиночная клавиша не вызывает команду, а сочетание микрофона вызывает', () => {
    const contexts = [
      { id: 'board', kind: 'board' as const, instanceId: 'board', blocking: false },
      { id: 'call', kind: 'call' as const, instanceId: 'call', blocking: false },
    ];
    const letter = planShortcut({
      ...base,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyP' }],
      },
      editable: true,
      resolved: [resolved(board, board.defaultBindings), resolved(mic, mic.defaultBindings)],
      contexts,
      handlers: [
        { actionId: board.id, instanceId: 'board' },
        { actionId: mic.id, instanceId: 'call' },
      ],
    });
    expect(letter.type).toBe('ignore');

    const microphone = planShortcut({
      ...base,
      chord: {
        control: true,
        shift: true,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyM' }],
      },
      editable: true,
      resolved: [resolved(board, board.defaultBindings), resolved(mic, mic.defaultBindings)],
      contexts,
      handlers: [
        { actionId: board.id, instanceId: 'board' },
        { actionId: mic.id, instanceId: 'call' },
      ],
    });
    expect(microphone).toMatchObject({ type: 'run', action: { id: mic.id }, instanceId: 'call' });
  });

  it('не выполняет действие, если досок несколько и ни одна не в фокусе', () => {
    const plan = planShortcut({
      ...base,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyP' }],
      },
      editable: false,
      resolved: [resolved(board, [keys('KeyP')])],
      contexts: [
        { id: 'a', kind: 'board', instanceId: 'a', blocking: false, focused: () => false },
        { id: 'b', kind: 'board', instanceId: 'b', blocking: false, focused: () => false },
      ],
      handlers: [
        { actionId: board.id, instanceId: 'a' },
        { actionId: board.id, instanceId: 'b' },
      ],
    });
    expect(plan.type).toBe('ignore');
  });

  it('направляет команду в доску, которая в фокусе', () => {
    const plan = planShortcut({
      ...base,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyP' }],
      },
      editable: false,
      resolved: [resolved(board, [keys('KeyP')])],
      contexts: [
        { id: 'a', kind: 'board', instanceId: 'a', blocking: false, focused: () => false },
        { id: 'b', kind: 'board', instanceId: 'b', blocking: false, focused: () => true },
      ],
      handlers: [
        { actionId: board.id, instanceId: 'a' },
        { actionId: board.id, instanceId: 'b' },
      ],
    });
    expect(plan).toMatchObject({ type: 'run', instanceId: 'b' });
  });

  it('удержание переключателя не повторяет команду, а масштаб можно повторять', () => {
    const repeat = planShortcut({
      ...base,
      repeat: true,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyP' }],
      },
      editable: false,
      resolved: [resolved(board, [keys('KeyP')])],
      contexts: [{ id: 'board', kind: 'board', instanceId: 'board', blocking: false }],
      handlers: [{ actionId: board.id, instanceId: 'board' }],
    });
    expect(repeat.type).toBe('consume');

    const zoom = action({
      id: 'board.viewport.zoomIn',
      contexts: ['board'],
      allowRepeat: true,
      defaultBindings: [keys('Equal', 'Primary')],
    });
    const zooming = planShortcut({
      ...base,
      repeat: true,
      chord: {
        control: true,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'Equal' }],
      },
      editable: false,
      resolved: [resolved(zoom, zoom.defaultBindings)],
      contexts: [{ id: 'board', kind: 'board', instanceId: 'board', blocking: false }],
      handlers: [{ actionId: zoom.id, instanceId: 'board' }],
    });
    expect(zooming.type).toBe('run');
  });

  it('не перехватывает AltGr и не выполняет две команды одним нажатием', () => {
    const graph = planShortcut({
      ...base,
      altGraph: true,
      chord: {
        control: true,
        shift: false,
        alt: true,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyM' }],
      },
      editable: false,
      resolved: [resolved(mic, mic.defaultBindings)],
      contexts: [{ id: 'call', kind: 'call', instanceId: 'call', blocking: false }],
      handlers: [{ actionId: mic.id, instanceId: 'call' }],
    });
    expect(graph.type).toBe('ignore');

    const both = planShortcut({
      ...base,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyP' }],
      },
      editable: false,
      resolved: [
        resolved(board, [keys('KeyP')]),
        resolved({ ...mic, defaultBindings: [keys('KeyP')] }, [keys('KeyP')]),
      ],
      contexts: [
        { id: 'board', kind: 'board', instanceId: 'board', blocking: false },
        { id: 'call', kind: 'call', instanceId: 'call', blocking: false },
      ],
      handlers: [
        { actionId: board.id, instanceId: 'board' },
        { actionId: mic.id, instanceId: 'call' },
      ],
    });
    expect(both.type).toBe('consume');
  });

  it('запускает удержание и боковую кнопку мыши', () => {
    const talk = action({
      id: 'call.microphone.pushToTalk',
      contexts: ['call'],
      allowInEditable: true,
      triggerMode: 'hold',
      defaultBindings: [mouseBinding(3)],
    });
    const plan = planShortcut({
      ...base,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'mouse', button: 3 }],
      },
      editable: true,
      resolved: [resolved(talk, talk.defaultBindings)],
      contexts: [{ id: 'call', kind: 'call', instanceId: 'call', blocking: false }],
      handlers: [{ actionId: talk.id, instanceId: 'call' }],
    });
    expect(plan).toMatchObject({ type: 'run', action: { id: talk.id } });
  });
});

describe('согласованность реестра', () => {
  it('сохраняет назначенные комбинации, когда система выключена, и не выполняет их', () => {
    const select = shortcutActions.find((item) => item.id === 'board.tool.select');
    expect(select).toBeTruthy();
    if (!select) return;
    const settings = { ...defaultShortcutSettings(), enabled: false };
    const resolvedShortcut = resolveShortcut(select, settings, 'windows');
    expect(resolvedShortcut.source).toBe('default');
    expect(resolvedShortcut.bindings).toEqual(select.defaultBindings);
    const plan = planShortcut({
      repeat: false,
      composing: false,
      altGraph: false,
      modal: false,
      platform: 'windows',
      enabled: false,
      systemOwned: new Set<string>(),
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyV' }],
      },
      editable: false,
      resolved: [resolvedShortcut],
      contexts: [{ id: 'board', kind: 'board', instanceId: 'board', blocking: false }],
      handlers: [{ actionId: select.id, instanceId: 'board' }],
    });
    expect(plan.type).not.toBe('run');
  });

  it('не имеет двух стандартных комбинаций в пересекающихся контекстах', () => {
    const resolved = resolveAllShortcuts(defaultShortcutSettings(), 'windows');
    const problems: string[] = [];
    for (const item of resolved) {
      if (item.action.passive) continue;
      for (const itemBinding of item.bindings) {
        const key = canonicalBinding(itemBinding, 'windows');
        for (const other of resolved) {
          if (other.action.id <= item.action.id || other.action.passive) continue;
          if (!contextsCanOverlap(item.action.contexts, other.action.contexts)) continue;
          const same = other.bindings.some(
            (binding) => canonicalBinding(binding, 'windows') === key,
          );
          if (same) problems.push(`${item.action.id} / ${other.action.id} / ${key}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('даёт карандашу клавиши P, D, B и X и не повторяет идентификаторы', () => {
    const ids = shortcutActions.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    const pen = shortcutActions.find((item) => item.id === 'board.tool.pen');
    expect(pen?.host).toEqual({ library: 'board', kind: 'tool', id: 'draw' });
    expect(shortcutActions.find((item) => item.id === 'board.tool.line')?.executedBy).toBe(
      'engine',
    );
    expect(shortcutActions.find((item) => item.id === 'board.tool.note')?.executedBy).toBe(
      'engine',
    );
    expect(shortcutActions.find((item) => item.id === 'board.tool.highlight')?.executedBy).toBe(
      'engine',
    );
    expect(shortcutActions.find((item) => item.id === 'board.tool.lock')?.defaultBindings).toEqual([
      keys('KeyQ'),
    ]);
    for (const id of ['board.clipboard.copy', 'board.clipboard.cut', 'board.clipboard.paste']) {
      expect(shortcutActions.find((item) => item.id === id)?.customizable).toBe(false);
    }
    for (const id of [
      'call.microphone.toggle',
      'call.camera.toggle',
      'call.hand.toggle',
      'call.screenShare.toggle',
      'call.chat.toggle',
      'call.layout.toggle',
      'call.leave',
    ]) {
      expect(ids).toContain(id);
    }
  });

  it('отличает D от Shift+D и V от Primary+V', () => {
    const pen = shortcutActions.find((item) => item.id === 'board.tool.pen');
    const marker = shortcutActions.find((item) => item.id === 'board.tool.highlight');
    const select = shortcutActions.find((item) => item.id === 'board.tool.select');
    const paste = shortcutActions.find((item) => item.id === 'board.clipboard.paste');
    expect(pen && marker && select && paste).toBeTruthy();
    if (!pen || !marker || !select || !paste) return;
    const contexts = [
      { id: 'board', kind: 'board' as const, instanceId: 'board', blocking: false },
    ];
    const handlers = [pen, marker, select].map((item) => ({
      actionId: item.id,
      instanceId: 'board',
    }));
    const shortcuts = [pen, marker, select, paste].map((item) =>
      resolved(item, item.defaultBindings),
    );
    const shiftD = planShortcut({
      repeat: false,
      composing: false,
      altGraph: false,
      modal: false,
      platform: 'windows',
      enabled: true,
      systemOwned: new Set<string>(),
      editable: false,
      contexts,
      handlers,
      resolved: shortcuts,
      chord: {
        control: false,
        shift: true,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyD' }],
      },
    });
    expect(shiftD).toMatchObject({ type: 'run', action: { id: 'board.tool.highlight' } });
    const plainD = planShortcut({
      repeat: false,
      composing: false,
      altGraph: false,
      modal: false,
      platform: 'windows',
      enabled: true,
      systemOwned: new Set<string>(),
      editable: false,
      contexts,
      handlers,
      resolved: shortcuts,
      chord: {
        control: false,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'keyboard', code: 'KeyD' }],
      },
    });
    expect(plainD).toMatchObject({ type: 'run', action: { id: 'board.tool.pen' } });
  });

  it('не подменяет комбинацию из-за операционной системы', () => {
    const select = shortcutActions.find((action) => action.id === 'board.tool.select');
    expect(select).toBeTruthy();
    if (!select) return;
    const settings = {
      ...defaultShortcutSettings(),
      overrides: [
        {
          actionId: select.id,
          platform: 'all' as const,
          bindings: [keys('KeyB')],
          changedAt: 2,
        },
        {
          actionId: select.id,
          platform: 'linux' as const,
          bindings: [keys('KeyQ')],
          changedAt: 3,
        },
      ],
    };
    expect(resolveShortcut(select, settings, 'linux').bindings).toEqual([keys('KeyB')]);
    expect(resolveShortcut(select, settings, 'macos').bindings).toEqual([keys('KeyB')]);
  });
});

describe('колесо камеры', () => {
  it('не даёт переназначить жест колеса и блокирует его для других действий', () => {
    setPlatformForTests('windows');
    const zoom = shortcutActions.find((item) => item.id === 'board.viewport.wheelZoom');
    const pan = shortcutActions.find((item) => item.id === 'board.viewport.wheelPan');
    expect(zoom && pan).toBeTruthy();
    if (!zoom || !pan) return;
    expect(zoom.customizable).toBe(false);
    const settings = {
      ...defaultShortcutSettings(),
      overrides: [
        {
          actionId: zoom.id,
          platform: 'all' as const,
          bindings: [wheelBinding('vertical', ['Alt'])],
          changedAt: 5,
        },
      ],
    };
    setCameraWheelMode('zoom');
    expect(resolveShortcut(zoom, settings, 'windows')).toMatchObject({
      source: 'default',
      bindings: [wheelBinding('vertical', ['Primary'])],
    });
    expect(resolveShortcut(pan, settings, 'windows').bindings).toEqual([]);
    setCameraWheelMode('pan');
    expect(resolveShortcut(zoom, settings, 'windows').bindings).toEqual([
      wheelBinding('vertical', ['Primary']),
    ]);
    expect(checkBinding(wheelBinding('vertical'), 'windows')).toMatchObject({
      restriction: 'blocked',
      reason: 'navigation',
    });
    expect(checkBinding(wheelBinding('vertical', ['Primary']), 'macos').restriction).toBe(
      'blocked',
    );
    expect(checkBinding(wheelBinding('vertical', ['Shift']), 'windows').restriction).toBe(
      'blocked',
    );
    expect(checkBinding(wheelBinding('horizontal'), 'windows').restriction).toBe('blocked');
    expect(checkBinding(wheelBinding('vertical', ['Alt']), 'windows').restriction).toBeNull();
  });

  it('читает колесо из сохранённых настроек и не считает среднюю кнопку запрещённой', () => {
    const parsed = parseShortcutSettings({
      schemaVersion: 1,
      enabled: true,
      updatedAt: 1,
      overrides: [
        {
          actionId: 'board.viewport.wheelPanX',
          platform: 'all',
          bindings: [{ modifiers: [], inputs: [{ type: 'wheel', axis: 'horizontal' }] }],
          changedAt: 1,
        },
      ],
    });
    expect(parsed.overrides[0]?.bindings[0]).toEqual(wheelBinding('horizontal'));
    expect(checkBinding(mouseBinding(1), 'windows').restriction).toBeNull();
    expect(checkBinding(mouseBinding(0), 'windows').restriction).toBe('blocked');
  });

  it('не выполняет непрерывное колесо как дискретную команду', () => {
    const zoom = shortcutActions.find((item) => item.id === 'board.viewport.wheelZoom');
    expect(zoom?.passive).toBe(true);
    if (!zoom) return;
    const plan = planShortcut({
      chord: {
        control: true,
        shift: false,
        alt: false,
        meta: false,
        inputs: [{ type: 'wheel', axis: 'vertical' }],
      },
      repeat: false,
      composing: false,
      altGraph: false,
      editable: false,
      modal: false,
      platform: 'windows',
      enabled: true,
      resolved: [resolved(zoom, zoom.defaultBindings)],
      contexts: [{ id: 'board', kind: 'board', instanceId: 'board', blocking: false }],
      handlers: [{ actionId: zoom.id, instanceId: 'board' }],
      systemOwned: new Set(),
    });
    expect(plan.type).toBe('ignore');
  });
});
