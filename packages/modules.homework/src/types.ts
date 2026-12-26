import type { JSONContent } from '@tiptap/core';
export const MAX_ANSWERS = 200;
export const MAX_OPTIONS = 50;
export const QUESTION_TYPES = [
  'short_text',
  'long_text',
  'single_choice',
  'multiple_choice',
  'dropdown',
  'file',
] as const;

export type HomeworkQuestionType = (typeof QUESTION_TYPES)[number];

export type HomeworkOption = {
  id: string;
  text: string;
  isCorrect: boolean;
};

export type HomeworkQuestion = {
  id: string;
  type: HomeworkQuestionType;
  promptHtml: string;
  prompt?: JSONContent;
  required: boolean;
  options: HomeworkOption[];
  correctAnswer: string;
  alternatives?: string[];
  maxScore?: number;
};

export const HOMEWORK_COVER_KINDS = ['gradient', 'gallery', 'texture', 'upload', 'link'] as const;

export type HomeworkCoverKind = (typeof HOMEWORK_COVER_KINDS)[number];

export type HomeworkCover = {
  kind: HomeworkCoverKind;
  id?: string;
  url?: string;
  position: number;
};

export const HOMEWORK_ATTEMPTS_MIN = 2;
export const HOMEWORK_ATTEMPTS_MAX = 20;
export const HOMEWORK_TIME_LIMIT_MAX_HOURS = 12;
export const HOMEWORK_TIME_LIMIT_MAX_MINUTES = HOMEWORK_TIME_LIMIT_MAX_HOURS * 60;

export type HomeworkContent = {
  estimatedMinutes: number | null;
  allowRetake: boolean;
  maxAttempts: number | null;
  reveal: 'completion' | 'review' | 'never';
  timeLimit: number | null;
  document?: JSONContent;
  instruction?: JSONContent;
  descriptionHtml: string;
  questions: HomeworkQuestion[];
  scoring?: boolean;
  icon?: string | null;
  cover?: HomeworkCover | null;
};

export type HomeworkDraft = {
  title: string;
  description: string;
  content: HomeworkContent;
};

export const HOMEWORK_TITLE_MAX = 200;
export const HOMEWORK_DESCRIPTION_MAX = 300;

export const isHomeworkQuestionType = (value: string): value is HomeworkQuestionType =>
  (QUESTION_TYPES as readonly string[]).includes(value);

export const isChoiceQuestionType = (type: HomeworkQuestionType) =>
  type === 'single_choice' || type === 'multiple_choice' || type === 'dropdown';

export const isHomeworkCoverKind = (value: unknown): value is HomeworkCoverKind =>
  typeof value === 'string' && (HOMEWORK_COVER_KINDS as readonly string[]).includes(value);
