import { TAG_ASSIGN_MAX_COUNT } from 'common.api';
import { cloneDocument, createEmptyDocument, isDocumentEmpty } from './document';
import {
  CHOICE_ANSWER_KINDS,
  type PersonalAnswerKind,
  type PersonalCheckMode,
  type PersonalChoice,
  type PersonalTask,
  type PersonalTaskDraft,
} from './types';

export const PERSONAL_TASK_TITLE_MAX = 200;

const AUTO_CHECK_KINDS = new Set<PersonalAnswerKind>([
  'text',
  'choice',
  'multi_choice',
  'dropdown',
]);

export const supportsAutoCheck = (kind: PersonalAnswerKind): boolean => AUTO_CHECK_KINDS.has(kind);

export const isChoiceAnswer = (kind: PersonalAnswerKind): boolean =>
  (CHOICE_ANSWER_KINDS as readonly string[]).includes(kind);

export const normalizeCheckMode = (
  kind: PersonalAnswerKind,
  mode: PersonalCheckMode,
): PersonalCheckMode => {
  if (mode === 'auto' && !supportsAutoCheck(kind)) {
    return 'manual';
  }
  return mode;
};

export const normalizeChoices = (
  kind: PersonalAnswerKind,
  choices: PersonalChoice[],
): PersonalChoice[] => {
  if (kind === 'multi_choice' || !isChoiceAnswer(kind)) {
    return choices;
  }

  let seenCorrect = false;
  return choices.map((choice) => {
    if (!choice.correct) {
      return choice;
    }
    if (seenCorrect) {
      return { ...choice, correct: false };
    }
    seenCorrect = true;
    return choice;
  });
};

export const uniqueTagIds = (tagIds: number[]): number[] => {
  const unique: number[] = [];
  const seen = new Set<number>();
  for (const id of tagIds) {
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) {
      continue;
    }
    seen.add(id);
    unique.push(id);
    if (unique.length >= TAG_ASSIGN_MAX_COUNT) {
      break;
    }
  }
  return unique;
};

export const createEmptyDraft = (): PersonalTaskDraft => ({
  title: '',
  icon: null,
  cover: null,
  tagIds: [],
  statement: createEmptyDocument(),
  statementFiles: [],
  answerKind: 'unset',
  choices: [],
  shortAnswer: '',
  answer: createEmptyDocument(),
  answerFiles: [],
  solution: createEmptyDocument(),
  hints: createEmptyDocument(),
  checkMode: 'unset',
});

export const taskToDraft = (task: PersonalTask): PersonalTaskDraft => ({
  title: task.title,
  icon: task.icon ?? null,
  cover: task.cover ? { ...task.cover } : null,
  tagIds: [...task.tagIds],
  statement: cloneDocument(task.statement),
  statementFiles: structuredClone(task.statementFiles),
  answerKind: task.answerKind,
  choices: structuredClone(task.choices),
  shortAnswer: task.shortAnswer,
  answer: cloneDocument(task.answer),
  answerFiles: structuredClone(task.answerFiles),
  solution: cloneDocument(task.solution),
  hints: cloneDocument(task.hints),
  checkMode: task.checkMode,
});

export type TitleError = 'empty' | 'tooLong';

export const getTitleError = (title: string): TitleError | null => {
  const trimmed = title.trim();
  if (!trimmed) {
    return 'empty';
  }
  if (trimmed.length > PERSONAL_TASK_TITLE_MAX) {
    return 'tooLong';
  }
  return null;
};

export const hasStatementContent = (
  draft: Pick<PersonalTaskDraft, 'statement' | 'statementFiles'>,
): boolean => !isDocumentEmpty(draft.statement) || draft.statementFiles.length > 0;

export const isDraftValid = (
  draft: Pick<PersonalTaskDraft, 'title' | 'statement' | 'statementFiles'>,
): boolean => getTitleError(draft.title) === null && hasStatementContent(draft);

export const draftsEqual = (left: PersonalTaskDraft, right: PersonalTaskDraft): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

export const withCopySuffix = (
  title: string,
  suffix: string,
  max = PERSONAL_TASK_TITLE_MAX,
): string => {
  const addition = ` (${suffix})`;
  const room = Math.max(max - addition.length, 0);
  return `${title.trim().slice(0, room)}${addition}`.slice(0, max);
};

export const isAnswerSectionFilled = (
  draft: Pick<
    PersonalTaskDraft,
    'answerFiles' | 'shortAnswer' | 'answerKind' | 'choices' | 'answer'
  >,
): boolean => {
  if (draft.answerFiles.length > 0 || draft.shortAnswer.trim()) {
    return true;
  }
  if (isChoiceAnswer(draft.answerKind) && draft.choices.some((choice) => choice.text.trim())) {
    return true;
  }
  return !isDocumentEmpty(draft.answer);
};
