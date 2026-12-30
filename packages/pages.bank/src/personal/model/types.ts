import type { JSONContent } from '@tiptap/core';
import type { TagColor, TagSchema } from 'common.api';

/**
 * Виды ответа личного задания.
 * `text`, `choice`, `multi_choice` и `rubric` совпадают с ответами банка русского языка.
 * `unset`, `dropdown` и `file` — варианты прототипа, которых в системном банке нет.
 */
export const PERSONAL_ANSWER_KINDS = [
  'unset',
  'text',
  'rubric',
  'choice',
  'multi_choice',
  'dropdown',
  'file',
] as const;

export type PersonalAnswerKind = (typeof PERSONAL_ANSWER_KINDS)[number];

export const PERSONAL_CHECK_MODES = ['unset', 'manual', 'auto'] as const;

export type PersonalCheckMode = (typeof PERSONAL_CHECK_MODES)[number];

export const CHOICE_ANSWER_KINDS = ['choice', 'multi_choice', 'dropdown'] as const;

export type PersonalChoice = {
  id: string;
  text: string;
  correct: boolean;
};

export type PersonalAttachment = {
  id: string;
  name: string;
  mime: string;
  size: number;
  dataUrl: string;
};

export type PersonalDocument = JSONContent;

export const PERSONAL_COVER_KINDS = ['gradient', 'gallery', 'texture', 'upload', 'link'] as const;

export type PersonalCoverKind = (typeof PERSONAL_COVER_KINDS)[number];

export type PersonalCover = {
  kind: PersonalCoverKind;
  id?: string;
  url?: string;
  position: number;
};

export type PersonalTask = {
  id: string;
  title: string;
  icon?: string | null;
  cover?: PersonalCover | null;
  tagIds: number[];
  statement: PersonalDocument;
  statementFiles: PersonalAttachment[];
  answerKind: PersonalAnswerKind;
  choices: PersonalChoice[];
  shortAnswer: string;
  answer: PersonalDocument;
  answerFiles: PersonalAttachment[];
  solution: PersonalDocument;
  hints: PersonalDocument;
  checkMode: PersonalCheckMode;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PersonalTaskDraft = {
  title: string;
  icon: string | null;
  cover: PersonalCover | null;
  tagIds: number[];
  statement: PersonalDocument;
  statementFiles: PersonalAttachment[];
  answerKind: PersonalAnswerKind;
  choices: PersonalChoice[];
  shortAnswer: string;
  answer: PersonalDocument;
  answerFiles: PersonalAttachment[];
  solution: PersonalDocument;
  hints: PersonalDocument;
  checkMode: PersonalCheckMode;
};

export type PersonalTaskFilters = {
  search: string;
  tagIds: number[];
  favoritesOnly: boolean;
};

export type PersonalBankPersisted = {
  tasks: PersonalTask[];
  tags: TagSchema[];
};

export type PersonalBankStatus = 'loading' | 'ready' | 'error';

export type PersonalBankSnapshot = {
  status: PersonalBankStatus;
  tasks: PersonalTask[];
  tags: TagSchema[];
};

export type PersonalTagDraft = {
  name: string;
  color: TagColor;
};

export type PersonalSaveResult =
  { ok: true; task: PersonalTask } | { ok: false; reason: 'invalid' | 'quota' | 'unavailable' };

export type PersonalTagResult =
  | { ok: true; tag: TagSchema }
  | { ok: false; reason: 'empty' | 'tooLong' | 'duplicate' | 'limit' | 'quota' | 'unavailable' };

export type PersonalTagCreateResult =
  | { ok: true; id: number }
  | { ok: false; reason: 'empty' | 'tooLong' | 'duplicate' | 'limit' | 'failed' };

export type PersonalMutationResult =
  { ok: true } | { ok: false; reason: 'missing' | 'quota' | 'unavailable' };
