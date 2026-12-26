import { directoryClassrooms, directoryStudents } from './mocks';
import type { HomeworkClassroom, HomeworkItem, HomeworkStudent } from './types';

const STUDENT_KEY = 'sovlium.homework.prototype.student';

const namesMatch = (left: string, right: string) =>
  left.trim().toLocaleLowerCase('ru') === right.trim().toLocaleLowerCase('ru');

export type PlatformClassroomRef = {
  id: number | string;
  name: string;
  kind: HomeworkClassroom['kind'];
  memberIds?: string[];
};

export const homeworkClassroomId = (platformId: number | string) => String(platformId);

export const collectHomeworkClassrooms = (items: HomeworkItem[]) => {
  const rooms = new Map<string, HomeworkClassroom>();
  [...directoryClassrooms, ...items.flatMap((item) => item.classrooms)].forEach((room) => {
    rooms.set(room.id, room);
  });
  return [...rooms.values()];
};

export const resolveHomeworkClassroomIds = (
  items: HomeworkItem[],
  classroom: PlatformClassroomRef,
) => {
  const platformId = homeworkClassroomId(classroom.id);
  const rooms = collectHomeworkClassrooms(items);
  const ids = new Set<string>([platformId]);

  rooms.forEach((room) => {
    if (room.id === platformId || namesMatch(room.name, classroom.name)) ids.add(room.id);
  });

  return [...ids];
};

export const toHomeworkClassroom = (
  classroom: PlatformClassroomRef,
  students: HomeworkStudent[],
): HomeworkClassroom => ({
  id: homeworkClassroomId(classroom.id),
  name: classroom.name,
  kind: classroom.kind,
  memberIds: classroom.memberIds?.length
    ? classroom.memberIds
    : students.map((student) => student.id),
});

export const resolveHomeworkStudentId = (
  items: HomeworkItem[],
  user: { id: number; display_name: string | null },
) => {
  const userId = String(user.id);
  const people = new Map<string, HomeworkStudent>();
  [...directoryStudents, ...items.flatMap((item) => item.students)].forEach((student) => {
    people.set(student.id, student);
  });

  if (people.has(userId)) return userId;

  const displayName = user.display_name?.trim();
  if (displayName) {
    const matched = [...people.values()].find((student) => namesMatch(student.name, displayName));
    if (matched) return matched.id;
  }

  try {
    const stored = localStorage.getItem(STUDENT_KEY);
    if (stored && people.has(stored)) return stored;
  } catch {
    // localStorage может быть недоступен в тестах
  }

  const assigned = items
    .filter((item) => item.kind === 'assignment' && !item.archived)
    .flatMap((item) => item.targets.flatMap((target) => target.studentIds));
  const fallback = assigned[0] ?? directoryStudents[0]?.id ?? userId;

  try {
    localStorage.setItem(STUDENT_KEY, fallback);
  } catch {
    // ignore
  }

  return fallback;
};

export const studentAssignments = (
  items: HomeworkItem[],
  studentId: string,
  classroomIds?: string[],
) =>
  items.filter((item) => {
    if (item.kind !== 'assignment' || item.archived) return false;
    return item.targets.some((target) => {
      if (!target.studentIds.includes(studentId)) return false;
      if (classroomIds?.length && !classroomIds.includes(target.classroomId)) return false;
      return true;
    });
  });
