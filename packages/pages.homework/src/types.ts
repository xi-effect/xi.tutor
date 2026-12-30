import type { HomeworkContent } from 'modules.homework';

export type HomeworkTab = 'all' | 'review' | 'templates' | 'archive';

export type HomeworkKind = 'assignment' | 'template';

export type AssignmentStatus = 'draft' | 'scheduled' | 'open' | 'closed';

export type StudentWorkStatus =
  'not_started' | 'in_progress' | 'pending_review' | 'reviewed' | 'needs_revision';

export type HomeworkVerdict = 'correct' | 'partial' | 'incorrect';

export type HomeworkCommentMessage = {
  id: string;
  text: string;
  authorName: string;
  createdAt: string;
};

export type HomeworkCommentThread = {
  id: string;
  questionId: string;
  quote?: string;
  start?: number;
  end?: number;
  messages: HomeworkCommentMessage[];
};

export type StudentWorkFlags = {
  overdue: boolean;
  submittedLate: boolean;
  missed: boolean;
  timerFinished: boolean;
  editingLocked: boolean;
};

export type ClassroomKind = 'group' | 'individual';

export type HomeworkClassroom = {
  id: string;
  name: string;
  kind: ClassroomKind;
  memberIds: string[];
};

export type HomeworkStudent = {
  id: string;
  name: string;
};

export type HomeworkTarget = {
  id: string;
  classroomId: string;
  studentIds: string[];
  opensAt: string | null;
  closesAt: string | null;
  dueAt: string | null;
};

export type HomeworkAttempt = {
  id: string;
  studentId: string;
  classroomId: string;
  values?: Record<string, string | string[]>;
  decisions?: Record<string, boolean>;
  grades?: Record<string, HomeworkVerdict>;
  scores?: Record<string, number>;
  questionComments?: Record<string, string>;
  commentThreads?: HomeworkCommentThread[];
  comment?: string;
  startedAt: string;
  submittedAt: string | null;
  answersFilled: number;
  manualReviewCount: number;
  reviewedAt: string | null;
  returnedAt?: string | null;
  supersededAt?: string | null;
  timerFinished: boolean;
  editingLocked: boolean;
};

export type HomeworkItem = {
  id: string;
  kind: HomeworkKind;
  archived: boolean;
  title: string;
  description: string;
  content: HomeworkContent;
  classrooms: HomeworkClassroom[];
  students: HomeworkStudent[];
  targets: HomeworkTarget[];
  attempts: HomeworkAttempt[];
  tagIds?: number[];
  createdAt: string;
  updatedAt: string;
};

export const HOMEWORK_TABS: HomeworkTab[] = ['all', 'review', 'templates', 'archive'];

export const isHomeworkTab = (value: string): value is HomeworkTab =>
  value === 'all' || value === 'review' || value === 'templates' || value === 'archive';

export const MAX_HOMEWORK_TITLE_LENGTH = 200;
export const MAX_HOMEWORK_DESCRIPTION_LENGTH = 300;
