import { normalizeHomeworkContent } from 'modules.homework';
import { createMockHomework } from './mocks';
import type {
  ClassroomKind,
  HomeworkAttempt,
  HomeworkClassroom,
  HomeworkItem,
  HomeworkKind,
  HomeworkStudent,
  HomeworkTarget,
} from './types';

export const STORAGE_KEY = 'sovlium.homework.prototype.v2';

export class HomeworkLibraryReadError extends Error {
  constructor() {
    super('Homework library is unavailable');
    this.name = 'HomeworkLibraryReadError';
  }
}

const isKind = (value: unknown): value is HomeworkKind =>
  value === 'assignment' || value === 'template';

const isClassroomKind = (value: unknown): value is ClassroomKind =>
  value === 'group' || value === 'individual';

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === 'string';

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string' && item.length > 0);

const isStudent = (value: unknown): value is HomeworkStudent => {
  if (!value || typeof value !== 'object') return false;
  const student = value as Record<string, unknown>;
  return (
    typeof student.id === 'string' && student.id.length > 0 && typeof student.name === 'string'
  );
};

const isClassroom = (value: unknown): value is HomeworkClassroom => {
  if (!value || typeof value !== 'object') return false;
  const classroom = value as Record<string, unknown>;
  return (
    typeof classroom.id === 'string' &&
    classroom.id.length > 0 &&
    typeof classroom.name === 'string' &&
    isClassroomKind(classroom.kind) &&
    isStringList(classroom.memberIds)
  );
};

const isTarget = (value: unknown): value is HomeworkTarget => {
  if (!value || typeof value !== 'object') return false;
  const target = value as Record<string, unknown>;
  return (
    typeof target.id === 'string' &&
    typeof target.classroomId === 'string' &&
    isStringList(target.studentIds) &&
    isNullableString(target.opensAt) &&
    isNullableString(target.closesAt) &&
    isNullableString(target.dueAt)
  );
};

const isAttempt = (value: unknown): value is HomeworkAttempt => {
  if (!value || typeof value !== 'object') return false;
  const attempt = value as Record<string, unknown>;
  return (
    typeof attempt.id === 'string' &&
    typeof attempt.studentId === 'string' &&
    typeof attempt.classroomId === 'string' &&
    typeof attempt.startedAt === 'string' &&
    isNullableString(attempt.submittedAt) &&
    typeof attempt.answersFilled === 'number' &&
    typeof attempt.manualReviewCount === 'number' &&
    isNullableString(attempt.reviewedAt) &&
    typeof attempt.timerFinished === 'boolean' &&
    typeof attempt.editingLocked === 'boolean'
  );
};

const isHomeworkItem = (value: unknown): value is HomeworkItem => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    isKind(item.kind) &&
    typeof item.archived === 'boolean' &&
    typeof item.title === 'string' &&
    typeof item.description === 'string' &&
    typeof item.createdAt === 'string' &&
    typeof item.updatedAt === 'string' &&
    Array.isArray(item.classrooms) &&
    item.classrooms.every(isClassroom) &&
    Array.isArray(item.students) &&
    item.students.every(isStudent) &&
    Array.isArray(item.targets) &&
    item.targets.every(isTarget) &&
    Array.isArray(item.attempts) &&
    item.attempts.every(isAttempt)
  );
};

export const readHomeworkLibrary = (strict = true): HomeworkItem[] => {
  if (typeof window === 'undefined') return createMockHomework();

  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    throw new HomeworkLibraryReadError();
  }

  if (!raw) {
    const seed = createMockHomework();
    writeHomeworkLibrary(seed);
    return seed;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid homework storage');

    const library = parsed as { version?: unknown; items?: unknown };
    if (library.version !== 2 || !Array.isArray(library.items))
      throw new Error('Invalid homework storage');
    if (!library.items.every(isHomeworkItem)) throw new Error('Invalid homework item');

    return library.items.map((item) => ({
      ...item,
      tagIds: Array.isArray(item.tagIds)
        ? item.tagIds.filter((id) => Number.isInteger(id) && id > 0).slice(0, 5)
        : [],
      content: normalizeHomeworkContent(item.content),
    }));
  } catch (error) {
    if (strict || error instanceof HomeworkLibraryReadError) throw error;
    return createMockHomework();
  }
};

export const writeHomeworkLibrary = (items: HomeworkItem[], strict = true) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, items }));
  } catch (error) {
    if (strict) throw error;
    // Библиотека остаётся в памяти вкладки, если хранилище недоступно.
  }
};
