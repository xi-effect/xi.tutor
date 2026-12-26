import {
  checkAnswer,
  hasHomeworkBody,
  promptPlainText,
  type HomeworkDraft,
  type HomeworkQuestion,
} from 'modules.homework';
import type { HomeworkItem, HomeworkTarget, HomeworkAttempt } from './types';
import { directoryClassrooms, directoryStudents } from './mocks';

export function validation(draft: HomeworkDraft) {
  const { document, questions, descriptionHtml } = draft.content;
  if (
    !hasHomeworkBody(draft.content) &&
    !questions.length &&
    !draft.description.trim() &&
    !promptPlainText(descriptionHtml) &&
    !document?.content?.some(
      (node) =>
        node.type !== 'paragraph' ||
        node.content?.some((n) => n.type === 'inlineMath' || n.text?.trim()),
    )
  )
    return { reason: 'empty', index: 0 };
  for (const [i, q] of questions.entries()) {
    if (!['single_choice', 'multiple_choice', 'dropdown'].includes(q.type)) continue;
    const options = q.options.map((o) => o.text.trim().toLowerCase());
    if (options.length < 2 || options.includes('')) return { reason: 'options', index: i + 1 };
    if (new Set(options).size !== options.length) return { reason: 'duplicates', index: i + 1 };
  }
}
export const automatic = (q: HomeworkQuestion) => checkAnswer(q, '') !== null;
export const filled = (value?: string | string[]) =>
  Array.isArray(value) ? value.length > 0 : Boolean(value?.trim());
export function recipients(item: HomeworkItem, targets: HomeworkTarget[]) {
  const rooms = new Map([...item.classrooms, ...directoryClassrooms].map((c) => [c.id, c]));
  const people = new Map([...item.students, ...directoryStudents].map((s) => [s.id, s]));
  return {
    targets,
    classrooms: [...rooms.values()].filter((c) => targets.some((t) => t.classroomId === c.id)),
    students: [...people.values()].filter((s) => targets.some((t) => t.studentIds.includes(s.id))),
  };
}
export function finish(
  item: HomeworkItem,
  attempt: HomeworkAttempt,
  timed = false,
): HomeworkAttempt {
  const manual = item.content.questions.filter(
    (q) => !automatic(q) && filled(attempt.values?.[q.id]),
  ).length;
  const now = new Date().toISOString();
  return {
    ...attempt,
    submittedAt: now,
    manualReviewCount: manual,
    reviewedAt: manual ? null : now,
    returnedAt: null,
    supersededAt: null,
    timerFinished: timed,
    editingLocked: true,
  };
}
export type Change = (id: string, fn: (item: HomeworkItem) => Partial<HomeworkItem>) => void;
