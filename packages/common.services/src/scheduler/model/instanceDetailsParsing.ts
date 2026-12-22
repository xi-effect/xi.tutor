import type { GetEventInstanceDetailsResponseDto } from 'common.api';

type SlotRecord = {
  id?: unknown;
  cancelled_at?: unknown;
  starts_at?: unknown;
  ends_at?: unknown;
  starts_at_override?: unknown;
  ends_at_override?: unknown;
  name_override?: unknown;
  description_override?: unknown;
};

type TextSource = {
  name?: unknown;
  description?: unknown;
};

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function readNullableText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function readCancelledAt(...values: unknown[]): string | null {
  for (const value of values) {
    const text = readString(value);
    if (text != null) return text;
  }
  return null;
}

/** Плоские поля времени/слота из ответа GET инстанса (вложенный или legacy-плоский). */
export function extractInstanceSlot(
  details: GetEventInstanceDetailsResponseDto | Record<string, unknown>,
): {
  startsAt: string;
  endsAt: string;
  instanceId?: string;
  cancelledAt: string | null;
} | null {
  const raw = details as Record<string, unknown>;
  const persisted = raw.persisted_event_instance as SlotRecord | undefined;
  const virtualInstance = raw.virtual_event_instance as SlotRecord | undefined;

  const startsAt =
    readString(persisted?.starts_at_override) ??
    readString(persisted?.starts_at) ??
    readString(virtualInstance?.starts_at) ??
    readString(raw.starts_at);
  const endsAt =
    readString(persisted?.ends_at_override) ??
    readString(persisted?.ends_at) ??
    readString(virtualInstance?.ends_at) ??
    readString(raw.ends_at);

  if (startsAt == null || endsAt == null) return null;

  const instanceId =
    readString(persisted?.id) ?? readString(virtualInstance?.id) ?? readString(raw.id);

  return {
    startsAt,
    endsAt,
    instanceId,
    cancelledAt: readCancelledAt(
      persisted?.cancelled_at,
      virtualInstance?.cancelled_at,
      raw.cancelled_at,
    ),
  };
}

export type NormalizedEventInstanceDetails = {
  /** Имя для карточки: name_override, если задан, иначе имя события. */
  name: string;
  /** Описание для карточки: description_override, если задан, иначе описание события. */
  description: string | null;
  seriesName: string;
  seriesDescription: string | null;
  nameOverride: string | null;
  descriptionOverride: string | null;
  repeating: boolean;
  repetitionKind: 'daily' | 'weekly' | null;
  /** `weekly_starting_bitmask` в UTC. Дни для UI считаются отдельно, с учётом пояса. */
  weeklyBitmaskUtc: number | null;
  repetitionStartsAt: string | null;
  repetitionDurationSeconds: number | null;
  /** `null` — серия без даты окончания. */
  repetitionActivePeriodDays: number | null;
  starts_at: string;
  ends_at: string;
};

const emptyRepetition = {
  repetitionKind: null,
  weeklyBitmaskUtc: null,
  repetitionStartsAt: null,
  repetitionDurationSeconds: null,
  repetitionActivePeriodDays: null,
} as const;

function readRepetition(raw: Record<string, unknown>): {
  repetitionKind: 'daily' | 'weekly' | null;
  weeklyBitmaskUtc: number | null;
  repetitionStartsAt: string | null;
  repetitionDurationSeconds: number | null;
  repetitionActivePeriodDays: number | null;
} {
  const mode = raw.repetition_mode;
  if (mode == null || typeof mode !== 'object') return { ...emptyRepetition };
  const record = mode as Record<string, unknown>;
  const kind = record.kind === 'daily' || record.kind === 'weekly' ? record.kind : null;
  return {
    repetitionKind: kind,
    weeklyBitmaskUtc:
      typeof record.weekly_starting_bitmask === 'number' ? record.weekly_starting_bitmask : null,
    repetitionStartsAt: typeof record.starts_at === 'string' ? record.starts_at : null,
    repetitionDurationSeconds:
      typeof record.duration_seconds === 'number' && record.duration_seconds > 0
        ? record.duration_seconds
        : null,
    repetitionActivePeriodDays:
      typeof record.active_period_days === 'number' && record.active_period_days > 0
        ? record.active_period_days
        : null,
  };
}

export function normalizeEventInstanceDetailsResponse(
  details: GetEventInstanceDetailsResponseDto | undefined,
): NormalizedEventInstanceDetails | undefined {
  if (details == null) return undefined;

  const slot = extractInstanceSlot(details);
  if (slot == null) return undefined;

  const raw = details as Record<string, unknown>;
  const event = raw.event as TextSource | undefined;
  const source: TextSource = event != null ? event : raw;
  const persisted = raw.persisted_event_instance as SlotRecord | undefined;
  const seriesName = readNullableText(source.name) ?? '';
  const seriesDescription = readNullableText(source.description);
  const nameOverride = readNullableText(persisted?.name_override);
  const descriptionOverride = readNullableText(persisted?.description_override);
  const kind = raw.kind;
  const repetition = readRepetition(raw);

  return {
    name: nameOverride ?? seriesName,
    description: descriptionOverride ?? seriesDescription,
    seriesName,
    seriesDescription,
    nameOverride,
    descriptionOverride,
    repeating:
      kind === 'repeated_virtual' ||
      kind === 'repeated_persisted' ||
      raw.repetition_mode != null ||
      typeof raw.instance_index === 'number',
    ...repetition,
    starts_at: slot.startsAt,
    ends_at: slot.endsAt,
  };
}

export function readInstanceStartsAt(
  details: GetEventInstanceDetailsResponseDto,
): Date | undefined {
  const slot = extractInstanceSlot(details);
  if (slot == null) return undefined;
  const d = new Date(slot.startsAt);
  return Number.isFinite(d.getTime()) ? d : undefined;
}

export function readInstanceIsCancelled(
  details: GetEventInstanceDetailsResponseDto | Record<string, unknown>,
): boolean {
  const slot = extractInstanceSlot(details);
  if (slot?.cancelledAt != null) return true;

  const raw = details as Record<string, unknown>;
  if (raw.is_cancelled === true) return true;

  const topCancelled = raw.cancelled_at;
  if (typeof topCancelled === 'string' && topCancelled.trim().length > 0) return true;

  const status = raw.status;
  if (typeof status === 'string' && /cancel/i.test(status)) return true;

  return false;
}
