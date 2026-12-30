import { PERSONAL_ANSWER_KINDS, PERSONAL_CHECK_MODES, type PersonalTaskDraft } from './types';

const STORAGE_PREFIX = 'sovlium.personal-task.editor-draft.';

const storageKey = (taskId?: string) => `${STORAGE_PREFIX}${taskId ?? 'new'}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isDraft = (value: unknown): value is PersonalTaskDraft => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.title === 'string' &&
    (value.icon === null || typeof value.icon === 'string') &&
    (value.cover === null || isRecord(value.cover)) &&
    Array.isArray(value.tagIds) &&
    isRecord(value.statement) &&
    Array.isArray(value.statementFiles) &&
    typeof value.answerKind === 'string' &&
    (PERSONAL_ANSWER_KINDS as readonly string[]).includes(value.answerKind) &&
    Array.isArray(value.choices) &&
    typeof value.shortAnswer === 'string' &&
    isRecord(value.answer) &&
    Array.isArray(value.answerFiles) &&
    isRecord(value.solution) &&
    isRecord(value.hints) &&
    typeof value.checkMode === 'string' &&
    (PERSONAL_CHECK_MODES as readonly string[]).includes(value.checkMode)
  );
};

export const readEditorDraft = (taskId?: string): PersonalTaskDraft | null => {
  try {
    const raw = localStorage.getItem(storageKey(taskId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    return isDraft(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const writeEditorDraft = (draft: PersonalTaskDraft, taskId?: string) => {
  try {
    localStorage.setItem(storageKey(taskId), JSON.stringify(draft));
  } catch {
    // Квота или недоступное хранилище не должны ломать редактор.
  }
};

export const clearEditorDraft = (taskId?: string) => {
  try {
    localStorage.removeItem(storageKey(taskId));
  } catch {
    // ignore
  }
};
