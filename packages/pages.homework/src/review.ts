import { checkAnswer, type HomeworkQuestion } from 'modules.homework';
import { filled } from './workflow';
import type { HomeworkAttempt, HomeworkItem, HomeworkVerdict } from './types';
import { isReturnedAttempt, isReviewableAttempt } from './model';

export const verdictOf = (
  attempt: HomeworkAttempt,
  questionId: string,
): HomeworkVerdict | undefined => {
  const grade = attempt.grades?.[questionId];
  if (grade) return grade;
  if (attempt.decisions?.[questionId] === true) return 'correct';
  if (attempt.decisions?.[questionId] === false) return 'incorrect';
  return undefined;
};

export const autoResult = (question: HomeworkQuestion, value?: string | string[]) =>
  filled(value) ? checkAnswer(question, value as string | string[]) : null;

export const needsManualGrade = (question: HomeworkQuestion, attempt: HomeworkAttempt) => {
  const value = attempt.values?.[question.id];
  if (!filled(value)) return false;
  return autoResult(question, value) === null;
};

export const pendingManualQuestions = (item: HomeworkItem, attempt: HomeworkAttempt) =>
  item.content.questions.filter(
    (question) => needsManualGrade(question, attempt) && !verdictOf(attempt, question.id),
  );

export const reviewProgress = (item: HomeworkItem, attempt: HomeworkAttempt) => {
  const manual = item.content.questions.filter((question) => needsManualGrade(question, attempt));
  const checked = manual.filter((question) => verdictOf(attempt, question.id)).length;
  return { checked, total: manual.length };
};

export const canViewAttempt = (attempt: HomeworkAttempt | null) =>
  Boolean(
    attempt &&
    !attempt.supersededAt &&
    (attempt.submittedAt || attempt.timerFinished || isReturnedAttempt(attempt)),
  );

export const canGradeAttempt = (attempt: HomeworkAttempt | null) =>
  Boolean(attempt && isReviewableAttempt(attempt));

export const assignedStudentCount = (item: HomeworkItem) =>
  new Set(item.targets.flatMap((target) => target.studentIds)).size;

export const threadsFromAttempt = (attempt: HomeworkAttempt) => {
  const threads = [...(attempt.commentThreads ?? [])];
  Object.entries(attempt.questionComments ?? {}).forEach(([questionId, text]) => {
    if (!text.trim()) return;
    if (threads.some((thread) => thread.questionId === questionId && thread.start == null)) return;
    threads.push({
      id: `legacy-${questionId}`,
      questionId,
      messages: [
        {
          id: `legacy-${questionId}-msg`,
          text,
          authorName: '',
          createdAt: attempt.reviewedAt ?? attempt.submittedAt ?? attempt.startedAt,
        },
      ],
    });
  });
  return threads;
};

export const latestStudentAttempt = (item: HomeworkItem, studentId: string, classroomId?: string) =>
  item.attempts
    .filter(
      (attempt) =>
        attempt.studentId === studentId &&
        (!classroomId || attempt.classroomId === classroomId) &&
        !attempt.supersededAt,
    )
    .sort((left, right) => left.startedAt.localeCompare(right.startedAt))
    .at(-1) ?? null;
