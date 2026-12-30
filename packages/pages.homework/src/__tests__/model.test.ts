import { describe, it, expect } from 'vitest';
import { buildAssignmentView, buildReviewQueue, getMenuMode, getTargetPhase } from '../model';
import type { HomeworkItem, HomeworkAttempt } from '../types';

const start = '2026-03-01T10:00:00Z';
const end = '2026-03-01T11:00:00Z';
const attempt: HomeworkAttempt = {
  id: 'a',
  studentId: 's',
  classroomId: 'c',
  startedAt: start,
  submittedAt: end,
  answersFilled: 1,
  manualReviewCount: 1,
  reviewedAt: null,
  timerFinished: false,
  editingLocked: true,
};
const target = {
  id: 't',
  studentIds: ['s'],
  classroomId: 'c',
  opensAt: start,
  closesAt: null,
  dueAt: end,
};
const item: HomeworkItem = {
  id: 'hw',
  kind: 'assignment',
  title: 'Алгебра',
  description: '',
  archived: false,
  createdAt: start,
  updatedAt: start,
  content: {
    descriptionHtml: '',
    questions: [],
    estimatedMinutes: null,
    timeLimit: null,
    reveal: 'review',
    allowRetake: true,
    maxAttempts: null,
  },
  classrooms: [{ id: 'c', kind: 'group', name: 'Класс', memberIds: ['s', 'b'] }],
  students: [
    { id: 's', name: 'Анна' },
    { id: 'b', name: 'Борис' },
  ],
  targets: [target],
  attempts: [attempt],
};
describe('Homework overview', () => {
  it('keeps pending reviews after archiving', () =>
    expect(buildReviewQueue([{ ...item, archived: true }])).toHaveLength(1));
  it('retains the first submission while a retake is in progress', () => {
    const view = buildAssignmentView({
      ...item,
      attempts: [attempt, { ...attempt, id: 'b', startedAt: end, submittedAt: null }],
    });
    expect(view.single?.status).toBe('in_progress');
    expect(view.submittedCount).toBe(1);
    expect(view.reviewCount).toBe(1);
  });
  it('counts two submissions once per student but keeps both reviews', () => {
    const work = { ...item, attempts: [attempt, { ...attempt, id: 'b', startedAt: end }] };
    expect(buildAssignmentView(work).submittedCount).toBe(1);
    expect(buildReviewQueue([work])).toHaveLength(2);
  });
  it('locks on start and treats timer expiry as final', () => {
    expect(
      buildReviewQueue([
        { ...item, attempts: [{ ...attempt, submittedAt: null, timerFinished: true }] },
      ]),
    ).toHaveLength(1);
    expect(getMenuMode({ ...item, attempts: [{ ...attempt, submittedAt: null }] })).toBe('locked');
    expect(
      buildAssignmentView({
        ...item,
        attempts: [{ ...attempt, submittedAt: null, timerFinished: true }],
      }).single?.status,
    ).toBe('pending_review');
  });
  it('does not highlight a deadline already met by its recipient', () => {
    const view = buildAssignmentView(
      { ...item, targets: [target, { ...target, id: 't2', studentIds: ['b'], dueAt: null }] },
      Date.parse(end) + 1000,
    );
    expect(view.due).toEqual({ dueAt: null, hasMultiple: true, highlight: false });
  });
  it('marks a returned attempt as needing revision', () => {
    expect(
      buildAssignmentView({
        ...item,
        attempts: [
          {
            ...attempt,
            returnedAt: end,
            editingLocked: false,
          },
        ],
      }).single?.status,
    ).toBe('needs_revision');
    expect(
      buildReviewQueue([
        {
          ...item,
          attempts: [{ ...attempt, returnedAt: end, editingLocked: false }],
        },
      ]),
    ).toHaveLength(0);
  });
  it('opens inclusively and closes exclusively', () => {
    const room = { ...target, closesAt: end };
    expect(getTargetPhase(room, Date.parse(start))).toBe('open');
    expect(getTargetPhase(room, Date.parse(end))).toBe('closed');
  });
});
