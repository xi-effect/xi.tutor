import type {
  AssignmentStatus,
  HomeworkAttempt,
  HomeworkClassroom,
  HomeworkItem,
  HomeworkTarget,
  StudentWorkFlags,
  StudentWorkStatus,
} from './types';

export type HomeworkMenuMode = 'draft' | 'editable' | 'locked' | 'archived' | 'template';

export type AssignmentSortKey = 'title' | 'due' | 'review';

export type SortDirection = 'asc' | 'desc';

export type AssignmentSort = {
  key: AssignmentSortKey;
  dir: SortDirection;
};

export type AssignmentSubtitle =
  | { type: 'unassigned' }
  | { type: 'student'; name: string }
  | { type: 'classroom'; name: string }
  | { type: 'spread'; classrooms: number; students: number };

export type DueSummary = {
  dueAt: string | null;
  hasMultiple: boolean;
  highlight: boolean;
};

export type StudentRowModel = {
  studentId: string;
  studentName: string;
  classroom: HomeworkClassroom;
  status: StudentWorkStatus;
  flags: StudentWorkFlags;
  answersFilled: number;
  answerCount: number;
  dueAt: string | null;
  dueDiffers: boolean;
  submittedAt: string | null;
};

export type ClassroomGroupModel = {
  classroom: HomeworkClassroom;
  hideHeader: boolean;
  submittedCount: number;
  studentCount: number;
  students: StudentRowModel[];
};

export type AssignmentView = {
  item: HomeworkItem;
  status: AssignmentStatus;
  subtitle: AssignmentSubtitle;
  due: DueSummary;
  submittedCount: number;
  assignedCount: number;
  reviewCount: number;
  hasAttempts: boolean;
  canExpand: boolean;
  single: StudentRowModel | null;
  groups: ClassroomGroupModel[];
};

export type ReviewQueueItem = {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  studentId: string;
  studentName: string;
  classroom: HomeworkClassroom;
  submittedAt: string | null;
  manualReviewCount: number;
  submittedLate: boolean;
  timerFinished: boolean;
};

export const defaultAssignmentSort: AssignmentSort = { key: 'due', dir: 'asc' };

const parseTime = (value: string | null | undefined) => {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
};

const isSubmittedStatus = (status: StudentWorkStatus) =>
  status === 'pending_review' || status === 'reviewed';

const hasVisibleSubmission = (status: StudentWorkStatus) =>
  isSubmittedStatus(status) || status === 'needs_revision';

export const isReturnedAttempt = (attempt: HomeworkAttempt) =>
  Boolean(attempt.returnedAt) && !attempt.reviewedAt && !attempt.supersededAt;

export const isReviewableAttempt = (attempt: HomeworkAttempt) =>
  Boolean(attempt.submittedAt || attempt.timerFinished) &&
  !attempt.reviewedAt &&
  !attempt.supersededAt &&
  !isReturnedAttempt(attempt) &&
  attempt.manualReviewCount > 0;

export const getTargetPhase = (target: HomeworkTarget, now: number) => {
  const opensAt = parseTime(target.opensAt);
  if (opensAt != null && opensAt > now) return 'scheduled' as const;
  const closesAt = parseTime(target.closesAt);
  if (closesAt != null && closesAt <= now) return 'closed' as const;
  return 'open' as const;
};

const assignedTargets = (item: HomeworkItem) =>
  item.targets.filter((target) => target.studentIds.length > 0);

export const getAssignmentStatus = (item: HomeworkItem, now = Date.now()): AssignmentStatus => {
  const targets = assignedTargets(item);
  if (item.kind !== 'assignment' || targets.length === 0) return 'draft';

  const phases = targets.map((target) => getTargetPhase(target, now));
  if (phases.includes('open')) return 'open';
  if (phases.includes('scheduled')) return 'scheduled';
  return 'closed';
};

export const getMenuMode = (item: HomeworkItem, now = Date.now()): HomeworkMenuMode => {
  if (item.kind === 'template') return 'template';
  if (item.archived) return 'archived';
  if (getAssignmentStatus(item, now) === 'draft') return 'draft';
  if (item.attempts.length === 0) return 'editable';
  return 'locked';
};

const latestAttempt = (attempts: HomeworkAttempt[]) =>
  attempts.reduce<HomeworkAttempt | null>((latest, attempt) => {
    if (!latest) return attempt;
    const attemptTime = parseTime(attempt.startedAt) ?? 0;
    const latestTime = parseTime(latest.startedAt) ?? 0;
    return attemptTime >= latestTime ? attempt : latest;
  }, null);

export const studentWorkStatus = (attempt: HomeworkAttempt | null): StudentWorkStatus => {
  if (!attempt) return 'not_started';
  if (isReturnedAttempt(attempt) && !attempt.editingLocked) return 'needs_revision';
  if (!attempt.submittedAt && !attempt.timerFinished) return 'in_progress';
  if (attempt.reviewedAt || attempt.manualReviewCount <= 0) return 'reviewed';
  return 'pending_review';
};

const workFlags = (
  target: HomeworkTarget,
  attempt: HomeworkAttempt | null,
  now: number,
): StudentWorkFlags => {
  const dueTime = parseTime(target.dueAt);
  const submittedTime = parseTime(attempt?.submittedAt);
  const phase = getTargetPhase(target, now);
  const submitted = submittedTime != null || Boolean(attempt?.timerFinished);

  return {
    overdue: !submitted && phase === 'open' && dueTime != null && dueTime < now,
    missed: !submitted && phase === 'closed',
    submittedLate: submittedTime != null && dueTime != null && submittedTime > dueTime,
    timerFinished: Boolean(attempt?.timerFinished),
    editingLocked: Boolean(attempt?.editingLocked),
  };
};

const namesMatch = (left: string, right: string) =>
  left.trim().toLocaleLowerCase('ru') === right.trim().toLocaleLowerCase('ru');

const pickDue = (dates: string[], now: number) => {
  const parsed = dates
    .map((iso) => ({ iso, time: parseTime(iso) }))
    .filter((item): item is { iso: string; time: number } => item.time != null);
  if (parsed.length === 0) return null;

  const future = parsed
    .filter((item) => item.time >= now)
    .sort((left, right) => left.time - right.time);
  if (future[0]) return future[0].iso;
  return parsed.sort((left, right) => right.time - left.time)[0]?.iso ?? null;
};

export type AssignmentScope = {
  classroomIds?: string[];
  studentIds?: string[];
};

const inScope = (scope: AssignmentScope | undefined, classroomId: string, studentId: string) => {
  if (scope?.classroomIds?.length && !scope.classroomIds.includes(classroomId)) return false;
  if (scope?.studentIds?.length && !scope.studentIds.includes(studentId)) return false;
  return true;
};

export const countReviewWorks = (item: HomeworkItem, scope?: AssignmentScope) =>
  item.attempts.filter(
    (attempt) =>
      inScope(scope, attempt.classroomId, attempt.studentId) && isReviewableAttempt(attempt),
  ).length;

export const buildAssignmentView = (
  item: HomeworkItem,
  now = Date.now(),
  scope?: AssignmentScope,
): AssignmentView => {
  const answerCount = item.content.questions.length;
  const students: StudentRowModel[] = [];
  const submitted = new Set<StudentRowModel>();

  assignedTargets(item).forEach((target) => {
    const classroom = item.classrooms.find((entry) => entry.id === target.classroomId);
    if (!classroom) return;

    target.studentIds.forEach((studentId) => {
      if (!inScope(scope, classroom.id, studentId)) return;
      const student = item.students.find((entry) => entry.id === studentId);
      if (!student) return;
      if (
        students.some((row) => row.studentId === studentId && row.classroom.id === classroom.id)
      ) {
        return;
      }

      const attempt = latestAttempt(
        item.attempts.filter(
          (entry) => entry.studentId === studentId && entry.classroomId === classroom.id,
        ),
      );

      const row: StudentRowModel = {
        studentId,
        studentName: student.name,
        classroom,
        status: studentWorkStatus(attempt),
        flags: workFlags(target, attempt, now),
        answersFilled: Math.min(answerCount, attempt?.answersFilled ?? 0),
        answerCount,
        dueAt: target.dueAt,
        dueDiffers: false,
        submittedAt:
          attempt?.submittedAt && hasVisibleSubmission(studentWorkStatus(attempt))
            ? attempt.submittedAt
            : null,
      };
      students.push(row);
      if (
        item.attempts.some(
          (a) =>
            a.studentId === studentId &&
            a.classroomId === classroom.id &&
            (a.submittedAt || a.timerFinished),
        )
      )
        submitted.add(row);
    });
  });

  const dueValues = students.map((student) => student.dueAt);
  const nonNullDues = dueValues.filter((due): due is string => due != null);
  const uniqueDueTimes = new Set(nonNullDues.map((due) => parseTime(due)));
  const hasMissingDue = dueValues.some((due) => due == null);
  const hasMultiple = uniqueDueTimes.size > 1 || (hasMissingDue && uniqueDueTimes.size > 0);
  const pendingStudents = students.filter((student) => !isSubmittedStatus(student.status));
  const pendingDues = pendingStudents
    .map((student) => student.dueAt)
    .filter((due): due is string => due != null);
  const dueAt = pickDue(pendingStudents.length > 0 ? pendingDues : nonNullDues, now);

  const due: DueSummary = {
    dueAt,
    hasMultiple,
    highlight: students.some((student) => student.flags.overdue),
  };

  const displayDueTime = parseTime(due.dueAt);
  const rows = students.map((student) => {
    const studentDueTime = parseTime(student.dueAt);
    const dueDiffers = displayDueTime !== studentDueTime;
    return { ...student, dueDiffers, hasSubmitted: submitted.has(student) };
  });

  const classroomOrder: HomeworkClassroom[] = [];
  rows.forEach((row) => {
    if (!classroomOrder.some((classroom) => classroom.id === row.classroom.id)) {
      classroomOrder.push(row.classroom);
    }
  });

  const multipleClassrooms = classroomOrder.length > 1;
  const groups: ClassroomGroupModel[] = classroomOrder.map((classroom) => {
    const groupStudents = rows.filter((row) => row.classroom.id === classroom.id);
    const hideBecauseNameMatches =
      classroom.kind === 'individual' &&
      groupStudents.length === 1 &&
      namesMatch(groupStudents[0]?.studentName ?? '', classroom.name);

    return {
      classroom,
      hideHeader: !multipleClassrooms || hideBecauseNameMatches,
      submittedCount: groupStudents.filter((student) => student.hasSubmitted).length,
      studentCount: groupStudents.length,
      students: groupStudents,
    };
  });

  const subtitle: AssignmentSubtitle =
    rows.length === 0
      ? { type: 'unassigned' }
      : rows.length === 1
        ? { type: 'student', name: rows[0].studentName }
        : classroomOrder.length === 1
          ? { type: 'classroom', name: classroomOrder[0].name }
          : { type: 'spread', classrooms: classroomOrder.length, students: rows.length };

  return {
    item,
    status: getAssignmentStatus(item, now),
    subtitle,
    due,
    submittedCount: submitted.size,
    assignedCount: rows.length,
    reviewCount: countReviewWorks(item, scope),
    hasAttempts: item.attempts.some((attempt) =>
      inScope(scope, attempt.classroomId, attempt.studentId),
    ),
    canExpand: rows.length > 1,
    single: rows.length === 1 ? rows[0] : null,
    groups,
  };
};

export const buildReviewQueue = (items: HomeworkItem[]): ReviewQueueItem[] => {
  const queue: ReviewQueueItem[] = [];

  items.forEach((item) => {
    if (item.kind !== 'assignment') return;

    item.attempts.forEach((attempt) => {
      if (!isReviewableAttempt(attempt)) return;

      const student = item.students.find((entry) => entry.id === attempt.studentId);
      const classroom = item.classrooms.find((entry) => entry.id === attempt.classroomId);
      if (!student || !classroom) return;

      const target = item.targets.find(
        (entry) => entry.classroomId === classroom.id && entry.studentIds.includes(student.id),
      );
      const dueTime = parseTime(target?.dueAt);
      const submittedTime = parseTime(attempt.submittedAt);

      queue.push({
        id: attempt.id,
        assignmentId: item.id,
        assignmentTitle: item.title,
        studentId: student.id,
        studentName: student.name,
        classroom,
        submittedAt: attempt.submittedAt,
        manualReviewCount: attempt.manualReviewCount,
        submittedLate: dueTime != null && submittedTime != null && submittedTime > dueTime,
        timerFinished: attempt.timerFinished,
      });
    });
  });

  return queue.sort(
    (left, right) =>
      (left.submittedAt ?? '').localeCompare(right.submittedAt ?? '') ||
      left.studentName.localeCompare(right.studentName, 'ru'),
  );
};

export const collectClassrooms = (items: HomeworkItem[]) => {
  const classrooms = new Map<string, HomeworkClassroom>();

  items.forEach((item) => {
    assignedTargets(item).forEach((target) => {
      const classroom = item.classrooms.find((entry) => entry.id === target.classroomId);
      if (classroom && !classrooms.has(classroom.id)) classrooms.set(classroom.id, classroom);
    });
  });

  return [...classrooms.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
};

export const compareAssignments = (
  left: AssignmentView,
  right: AssignmentView,
  sort: AssignmentSort,
) => {
  const direction = sort.dir === 'asc' ? 1 : -1;
  const byTitle = left.item.title.localeCompare(right.item.title, 'ru');

  if (sort.key === 'title') return byTitle * direction;

  if (sort.key === 'review' && left.reviewCount !== right.reviewCount) {
    return (left.reviewCount - right.reviewCount) * direction;
  }

  if (sort.key === 'due') {
    const leftTime = parseTime(left.due.dueAt);
    const rightTime = parseTime(right.due.dueAt);
    if (leftTime == null && rightTime == null) return byTitle;
    if (leftTime == null) return 1;
    if (rightTime == null) return -1;
    if (leftTime !== rightTime) return (leftTime - rightTime) * direction;
  }

  return byTitle;
};

export const assignmentMatches = (
  view: AssignmentView,
  query: string,
  classroomIds: string[],
  statuses: AssignmentStatus[],
  fallbackTitle = '',
  studentIds: string[] = [],
) => {
  const title = view.item.title.trim() || fallbackTitle;
  const studentHit = view.groups.some((group) =>
    group.students.some((student) => student.studentName.toLocaleLowerCase('ru').includes(query)),
  );
  if (query && !title.toLocaleLowerCase('ru').includes(query) && !studentHit) return false;
  if (statuses.length > 0 && !statuses.includes(view.status)) return false;
  if (studentIds.length > 0) {
    const ids = new Set(
      view.groups.flatMap((group) => group.students.map((student) => student.studentId)),
    );
    if (!studentIds.some((id) => ids.has(id))) return false;
  }
  if (classroomIds.length === 0) return true;

  const ids = new Set(view.groups.map((group) => group.classroom.id));
  return classroomIds.some((id) => ids.has(id));
};

export const hasStudentFlags = (flags: StudentWorkFlags) =>
  flags.overdue ||
  flags.submittedLate ||
  flags.missed ||
  flags.timerFinished ||
  flags.editingLocked;
