import type { PlatformId, ShortcutBinding, ShortcutInput, ShortcutModifier } from './types';

const MODIFIERS: ShortcutModifier[] = ['Alt', 'Control', 'Meta', 'Primary', 'Shift'];

let platformOverride: PlatformId | null = null;

export function detectPlatform(): PlatformId {
  if (platformOverride) return platformOverride;
  if (typeof navigator === 'undefined') return 'unknown';
  const platform = navigator.platform || '';
  const agent = navigator.userAgent || '';
  if (/Mac|iPhone|iPad/i.test(platform) || /Mac OS/i.test(agent)) return 'macos';
  if (/Win/i.test(platform)) return 'windows';
  if (/Linux/i.test(platform) || /Linux/i.test(agent)) return 'linux';
  return 'unknown';
}

export function setPlatformForTests(platform: PlatformId | null): void {
  platformOverride = platform;
}

export function primaryIsMeta(platform: PlatformId = detectPlatform()): boolean {
  return platform === 'macos';
}

export function binding(codes: string[], modifiers: ShortcutModifier[] = []): ShortcutBinding {
  return {
    modifiers: normalizeModifiers(modifiers),
    inputs: codes.map((code) => ({ type: 'keyboard' as const, code })),
  };
}

export function mouseBinding(button: number, modifiers: ShortcutModifier[] = []): ShortcutBinding {
  return {
    modifiers: normalizeModifiers(modifiers),
    inputs: [{ type: 'mouse', button }],
  };
}

export function wheelBinding(
  axis: 'vertical' | 'horizontal',
  modifiers: ShortcutModifier[] = [],
): ShortcutBinding {
  return {
    modifiers: normalizeModifiers(modifiers),
    inputs: [{ type: 'wheel', axis }],
  };
}

export function normalizeModifiers(modifiers: readonly ShortcutModifier[]): ShortcutModifier[] {
  return MODIFIERS.filter((modifier) => modifiers.includes(modifier));
}

export function normalizeBinding(value: ShortcutBinding): ShortcutBinding {
  const inputs = [...value.inputs].sort(compareInputs);
  return {
    modifiers: normalizeModifiers(value.modifiers),
    inputs,
  };
}

function inputRank(input: ShortcutInput): number {
  if (input.type === 'keyboard') return 0;
  if (input.type === 'mouse') return 1;
  return 2;
}

function compareInputs(left: ShortcutInput, right: ShortcutInput): number {
  const rank = inputRank(left) - inputRank(right);
  if (rank !== 0) return rank;
  if (left.type === 'keyboard' && right.type === 'keyboard') {
    return left.code.localeCompare(right.code);
  }
  if (left.type === 'mouse' && right.type === 'mouse') return left.button - right.button;
  if (left.type === 'wheel' && right.type === 'wheel') return left.axis.localeCompare(right.axis);
  return 0;
}

export interface ExpandedModifiers {
  control: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
}

export function expandModifiers(
  modifiers: readonly ShortcutModifier[],
  platform: PlatformId = detectPlatform(),
): ExpandedModifiers {
  const primary = modifiers.includes('Primary');
  return {
    control: modifiers.includes('Control') || (primary && !primaryIsMeta(platform)),
    meta: modifiers.includes('Meta') || (primary && primaryIsMeta(platform)),
    shift: modifiers.includes('Shift'),
    alt: modifiers.includes('Alt'),
  };
}

/** Канонический ключ с учётом платформы: порядок модификаторов не важен. */
export function canonicalBinding(
  value: ShortcutBinding,
  platform: PlatformId = detectPlatform(),
): string {
  const bindingValue = normalizeBinding(value);
  const mods = expandModifiers(bindingValue.modifiers, platform);
  const inputs = bindingValue.inputs.map(inputToken).join(',');
  return `c${mods.control ? 1 : 0}a${mods.alt ? 1 : 0}s${mods.shift ? 1 : 0}m${mods.meta ? 1 : 0}|${inputs}`;
}

export function bindingsEqual(
  left: ShortcutBinding,
  right: ShortcutBinding,
  platform: PlatformId = detectPlatform(),
): boolean {
  return canonicalBinding(left, platform) === canonicalBinding(right, platform);
}

export function isPrefixBinding(
  shorter: ShortcutBinding,
  longer: ShortcutBinding,
  platform: PlatformId = detectPlatform(),
): boolean {
  if (bindingsEqual(shorter, longer, platform)) return false;
  const left = expandModifiers(shorter.modifiers, platform);
  const right = expandModifiers(longer.modifiers, platform);
  if (
    left.control !== right.control ||
    left.alt !== right.alt ||
    left.shift !== right.shift ||
    left.meta !== right.meta
  ) {
    return false;
  }
  const longerInputs = new Set(normalizeBinding(longer).inputs.map(inputToken));
  const shorterInputs = normalizeBinding(shorter).inputs.map(inputToken);
  if (shorterInputs.length === 0 || shorterInputs.length >= longerInputs.size) return false;
  return shorterInputs.every((token) => longerInputs.has(token));
}

function inputToken(input: ShortcutInput): string {
  if (input.type === 'keyboard') return `k:${input.code}`;
  if (input.type === 'mouse') return `m:${input.button}`;
  return `w:${input.axis}`;
}

export function bindingInputType(value: ShortcutBinding): 'keyboard' | 'mouse' | 'wheel' | 'mixed' {
  const kinds = new Set(value.inputs.map((input) => input.type));
  if (kinds.size > 1) return 'mixed';
  if (kinds.has('mouse')) return 'mouse';
  if (kinds.has('wheel')) return 'wheel';
  return 'keyboard';
}

/** Одиночная клавиша без модификаторов или только с Shift — это набор текста. */
export function isTypingBinding(value: ShortcutBinding): boolean {
  if (value.inputs.length !== 1 || value.inputs[0]?.type !== 'keyboard') return false;
  const modifiers = value.modifiers.filter((modifier) => modifier !== 'Shift');
  return modifiers.length === 0;
}

/** Левая и правая кнопки без модификаторов заняты рисованием и меню. Средняя кнопка назначается. */
export function isBarePrimaryMouse(value: ShortcutBinding): boolean {
  if (value.modifiers.length > 0 || value.inputs.length !== 1) return false;
  const input = value.inputs[0];
  return input?.type === 'mouse' && (input.button === 0 || input.button === 2);
}

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
]);

export function isModifierCode(code: string): boolean {
  return MODIFIER_CODES.has(code);
}

export function codeToAcceleratorKey(code: string): string | null {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code;
  const named: Record<string, string> = {
    Space: 'Space',
    Escape: 'Escape',
    Enter: 'Return',
    Tab: 'Tab',
    Backspace: 'Backspace',
    Delete: 'Delete',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    Home: 'Home',
    End: 'End',
    PageUp: 'PageUp',
    PageDown: 'PageDown',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backquote: '`',
  };
  return named[code] ?? null;
}

/** Системный accelerator Electron. Одиночные буквы и мышь не регистрируются. */
export function toElectronAccelerator(
  value: ShortcutBinding,
  platform: PlatformId = detectPlatform(),
): string | null {
  if (value.inputs.length !== 1 || value.inputs[0]?.type !== 'keyboard') return null;
  const key = codeToAcceleratorKey(value.inputs[0].code);
  if (!key) return null;
  const mods = expandModifiers(value.modifiers, platform);
  const parts: string[] = [];
  const explicitControl = value.modifiers.includes('Control');
  const explicitMeta = value.modifiers.includes('Meta');
  const primary = value.modifiers.includes('Primary');
  if (primary && !explicitControl && !explicitMeta) parts.push('CommandOrControl');
  else if (primary && explicitControl) parts.push('CommandOrControl', 'Control');
  else if (explicitMeta && explicitControl) parts.push('Command', 'Control');
  else if (explicitMeta || (primary && primaryIsMeta(platform))) parts.push('Command');
  else if (explicitControl || mods.control) parts.push('Control');
  if (mods.alt) parts.push('Alt');
  if (mods.shift) parts.push('Shift');
  if (parts.length === 0) return null;
  parts.push(key);
  return parts.join('+');
}
