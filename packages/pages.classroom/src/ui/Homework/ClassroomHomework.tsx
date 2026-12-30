import { useParams } from '@tanstack/react-router';
import { getClassroomDisplayName } from 'common.api';
import {
  useCurrentUser,
  useGetClassroom,
  useGetClassroomStudent,
  useGroupStudentsList,
} from 'common.services';
import { ClassroomHomeworkTab } from 'pages.homework';

export const ClassroomHomework = () => {
  const { classroomId } = useParams({ strict: false });
  const classroomIdNum = Number(classroomId);
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const tutorQuery = useGetClassroom(classroomIdNum, !isTutor);
  const studentQuery = useGetClassroomStudent(classroomIdNum, Boolean(isTutor));
  const classroom = isTutor ? tutorQuery.data : studentQuery.data;
  const groupStudents = useGroupStudentsList(String(classroomIdNum), {
    disabled: classroom?.kind !== 'group',
  });

  if (!classroom) return null;

  const memberIds =
    classroom.kind === 'group'
      ? (groupStudents.data ?? []).map((student: { user_id: string | number }) =>
          String(student.user_id),
        )
      : classroom.student_id
        ? [String(classroom.student_id)]
        : [];

  return (
    <ClassroomHomeworkTab
      classroom={{
        id: classroom.id,
        name:
          classroom.kind === 'group'
            ? classroom.title || classroom.name || ''
            : getClassroomDisplayName(classroom),
        kind: classroom.kind === 'group' ? 'group' : 'individual',
        memberIds,
      }}
    />
  );
};
