import { buildAssignmentView, getTargetPhase } from './model';
import type { HomeworkItem, StudentWorkFlags, StudentWorkStatus } from './types';

export type HomeworkDashboardItem = {
  assignmentId: string;
  attemptId?: string;
  title: string;
  studentId?: string;
  studentName?: string;
  classroomId: string;
  classroomName: string;
  status: StudentWorkStatus;
  flags: StudentWorkFlags;
  dueAt: string | null;
  submittedAt: string | null;
  answersFilled: number;
  answerCount: number;
  rank: number;
};

const latestAttempt = (item: HomeworkItem, studentId: string, classroomId: string) =>
  item.attempts
    .filter((attempt) => attempt.studentId === studentId && attempt.classroomId === classroomId)
    .sort((left, right) => left.startedAt.localeCompare(right.startedAt))
    .at(-1);

export const tutorAttentionItems = (
  items: HomeworkItem[],
  now = Date.now(),
): HomeworkDashboardItem[] => {
  const rows: HomeworkDashboardItem[] = [];

  items.forEach((item) => {
    if (item.kind !== 'assignment' || item.archived) return;
    const view = buildAssignmentView(item, now);
    view.groups.forEach((group) => {
      group.students.forEach((student) => {
        const attempt = latestAttempt(item, student.studentId, group.classroom.id);
        const pending = student.status === 'pending_review';
        const overdueOpen = student.flags.overdue && student.status !== 'reviewed';
        if (!pending && !overdueOpen) return;

        rows.push({
          assignmentId: item.id,
          attemptId: pending ? attempt?.id : undefined,
          title: item.title,
          studentId: student.studentId,
          studentName: student.studentName,
          classroomId: group.classroom.id,
          classroomName: group.classroom.name,
          status: student.status,
          flags: student.flags,
          dueAt: student.dueAt,
          submittedAt: student.submittedAt,
          answersFilled: student.answersFilled,
          answerCount: student.answerCount,
          rank: pending ? 0 : 1,
        });
      });
    });
  });

  return rows.sort((left, right) => {
    if (left.rank !== right.rank) return left.rank - right.rank;
    return (left.submittedAt ?? left.dueAt ?? '').localeCompare(
      right.submittedAt ?? right.dueAt ?? '',
    );
  });
};

export const studentTodoItems = (
  items: HomeworkItem[],
  studentId: string,
  now = Date.now(),
): HomeworkDashboardItem[] => {
  const rows: HomeworkDashboardItem[] = [];

  items.forEach((item) => {
    if (item.kind !== 'assignment' || item.archived) return;
    const view = buildAssignmentView(item, now, { studentIds: [studentId] });
    view.groups.forEach((group) => {
      group.students.forEach((student) => {
        if (student.status === 'reviewed' || student.status === 'pending_review') return;
        const target = item.targets.find(
          (entry) =>
            entry.classroomId === group.classroom.id &&
            entry.studentIds.includes(student.studentId),
        );
        if (!target) return;
        const phase = getTargetPhase(target, now);
        if (phase === 'scheduled') return;
        if (phase === 'closed' && student.status === 'not_started') return;

        const dueTime = student.dueAt ? Date.parse(student.dueAt) : Number.POSITIVE_INFINITY;
        const rank =
          student.flags.overdue || student.status === 'needs_revision'
            ? 0
            : student.status === 'in_progress'
              ? 1
              : 2;

        rows.push({
          assignmentId: item.id,
          title: item.title,
          studentId: student.studentId,
          classroomId: group.classroom.id,
          classroomName: group.classroom.name,
          status: student.status,
          flags: student.flags,
          dueAt: student.dueAt,
          submittedAt: student.submittedAt,
          answersFilled: student.answersFilled,
          answerCount: student.answerCount,
          rank: rank * 1_000_000_000_000 + (Number.isNaN(dueTime) ? 0 : dueTime),
        });
      });
    });
  });

  return rows.sort((left, right) => left.rank - right.rank);
};
