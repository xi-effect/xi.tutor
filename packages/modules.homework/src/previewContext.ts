import { createContext, type ReactNode } from 'react';
import type { HomeworkQuestion } from './types';

export type HomeworkReviewVerdict = 'correct' | 'partial' | 'incorrect';

export type HomeworkReviewCommentMessage = {
  id: string;
  text: string;
  authorName: string;
  createdAt: string;
};

export type HomeworkReviewCommentThread = {
  id: string;
  questionId: string;
  quote?: string;
  start?: number;
  end?: number;
  messages: HomeworkReviewCommentMessage[];
};

export type HomeworkReviewQuestion = {
  auto: boolean | null;
  verdict?: HomeworkReviewVerdict;
  score?: number;
  maxScore?: number;
  threads: HomeworkReviewCommentThread[];
};

export type HomeworkReviewContext = {
  canGrade: boolean;
  scoring: boolean;
  authorName: string;
  questions: Record<string, HomeworkReviewQuestion>;
  onVerdict: (questionId: string, verdict: HomeworkReviewVerdict, score?: number) => void;
  onAddComment: (input: {
    questionId: string;
    text: string;
    quote?: string;
    start?: number;
    end?: number;
    threadId?: string;
  }) => void;
};

export const PreviewContext = createContext<null | {
  report: (id: string, filled: boolean) => void;
  reset: number;
  values?: Record<string, string | string[]>;
  readOnly?: boolean;
  render?: (q: HomeworkQuestion) => ReactNode;
  review?: HomeworkReviewContext;
}>(null);
