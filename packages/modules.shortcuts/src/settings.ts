import { normalizeBinding, normalizeModifiers } from './binding';
import {
  SHORTCUT_SCHEMA_VERSION,
  type ShortcutBinding,
  type ShortcutInput,
  type ShortcutModifier,
  type ShortcutOverride,
  type ShortcutPlatform,
  type ShortcutSettingsDocument,
} from './types';

const MODIFIERS = new Set<ShortcutModifier>(['Primary', 'Control', 'Shift', 'Alt', 'Meta']);
const PLATFORMS = new Set<ShortcutPlatform>(['all', 'macos', 'windows', 'linux']);

export function defaultShortcutSettings(now = 0): ShortcutSettingsDocument {
  return {
    schemaVersion: SHORTCUT_SCHEMA_VERSION,
    enabled: true,
    updatedAt: now,
    overrides: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseInput(value: unknown): ShortcutInput | null {
  if (!isRecord(value)) return null;
  if (value.type === 'keyboard' && typeof value.code === 'string' && value.code.length > 0) {
    if (value.code.length > 32) return null;
    return { type: 'keyboard', code: value.code };
  }
  if (
    value.type === 'mouse' &&
    typeof value.button === 'number' &&
    value.button >= 0 &&
    value.button <= 7
  ) {
    return { type: 'mouse', button: value.button };
  }
  if (value.type === 'wheel' && (value.axis === 'vertical' || value.axis === 'horizontal')) {
    return { type: 'wheel', axis: value.axis };
  }
  return null;
}

function parseBinding(value: unknown): ShortcutBinding | null {
  if (!isRecord(value) || !Array.isArray(value.inputs)) return null;
  const modifiers = Array.isArray(value.modifiers)
    ? value.modifiers.filter((item): item is ShortcutModifier =>
        MODIFIERS.has(item as ShortcutModifier),
      )
    : [];
  const inputs = value.inputs
    .map(parseInput)
    .filter((item): item is ShortcutInput => item !== null);
  if (inputs.length === 0 || inputs.length > 4) return null;
  return normalizeBinding({ modifiers: normalizeModifiers(modifiers), inputs });
}

function parseOverride(value: unknown): ShortcutOverride | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.actionId !== 'string' ||
    value.actionId.length < 1 ||
    value.actionId.length > 80
  ) {
    return null;
  }
  if (!PLATFORMS.has(value.platform as ShortcutPlatform)) return null;
  if (!Array.isArray(value.bindings)) return null;
  const bindings = value.bindings
    .map(parseBinding)
    .filter((item): item is ShortcutBinding => item !== null);
  if (
    bindings.length !== value.bindings.length &&
    value.bindings.length > 0 &&
    bindings.length === 0
  ) {
    return null;
  }
  return {
    actionId: value.actionId,
    platform: value.platform as ShortcutPlatform,
    bindings,
    systemGlobal: value.systemGlobal === true,
    changedAt:
      typeof value.changedAt === 'number' && Number.isFinite(value.changedAt) ? value.changedAt : 0,
  };
}

/** Не бросает: битые записи отбрасываются, неизвестные действия сохраняются. */
export function parseShortcutSettings(value: unknown): ShortcutSettingsDocument {
  if (!isRecord(value)) return defaultShortcutSettings();
  const overrides = Array.isArray(value.overrides)
    ? value.overrides.map(parseOverride).filter((item): item is ShortcutOverride => item !== null)
    : [];
  return {
    schemaVersion: SHORTCUT_SCHEMA_VERSION,
    enabled: value.enabled !== false,
    updatedAt:
      typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
    overrides,
  };
}

function overrideKey(override: ShortcutOverride): string {
  return `${override.actionId}:${override.platform}`;
}

/** Более позднее changedAt побеждает по каждому действию. Неизвестные id не теряются. */
export function mergeShortcutSettings(
  local: ShortcutSettingsDocument,
  server: ShortcutSettingsDocument,
): ShortcutSettingsDocument {
  const merged = new Map<string, ShortcutOverride>();
  for (const override of server.overrides) merged.set(overrideKey(override), override);
  for (const override of local.overrides) {
    const current = merged.get(overrideKey(override));
    if (!current || override.changedAt >= current.changedAt) {
      merged.set(overrideKey(override), override);
    }
  }
  const newer = local.updatedAt >= server.updatedAt ? local : server;
  return {
    schemaVersion: SHORTCUT_SCHEMA_VERSION,
    enabled: newer.enabled,
    updatedAt: Math.max(local.updatedAt, server.updatedAt),
    overrides: [...merged.values()],
  };
}

export function upsertOverride(
  document: ShortcutSettingsDocument,
  override: ShortcutOverride,
  now: number,
): ShortcutSettingsDocument {
  const key = overrideKey(override);
  const overrides = document.overrides.filter((item) => overrideKey(item) !== key);
  overrides.push({ ...override, changedAt: now });
  return {
    ...document,
    updatedAt: now,
    overrides,
  };
}

export function removeActionOverrides(
  document: ShortcutSettingsDocument,
  actionId: string,
  now: number,
): ShortcutSettingsDocument {
  return {
    ...document,
    updatedAt: now,
    overrides: document.overrides.filter((item) => item.actionId !== actionId),
  };
}
