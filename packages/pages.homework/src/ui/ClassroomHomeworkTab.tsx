import { useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { TooltipProvider } from '@xipkg/tooltip';
import { useCurrentUser } from 'common.services';
import { useHomeworkLibrary } from '../hooks/useHomeworkLibrary';
import {
  resolveHomeworkClassroomIds,
  resolveHomeworkStudentId,
  studentAssignments,
  type PlatformClassroomRef,
} from '../scope';
import type { HomeworkActions } from './actions';
import { Assign } from './Assign';
import { AssignmentsTable } from './AssignmentsTable';
import { HomeworkErrorState, HomeworkLoadingState } from './HomeworkStates';
import { Results } from './Results';

type ClassroomHomeworkTabProps = {
  classroom: PlatformClassroomRef;
};

export const ClassroomHomeworkTab = ({ classroom }: ClassroomHomeworkTabProps) => {
  const { t } = useTranslation('homework');
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const library = useHomeworkLibrary();
  const classroomIds = useMemo(
    () => resolveHomeworkClassroomIds(library.items, classroom),
    [classroom, library.items],
  );
  const studentId = user ? resolveHomeworkStudentId(library.items, user) : '';
  const items = useMemo(() => {
    if (isTutor) {
      return library.items.filter(
        (item) =>
          item.kind === 'assignment' &&
          !item.archived &&
          item.targets.some((target) => classroomIds.includes(target.classroomId)),
      );
    }
    return studentAssignments(library.items, studentId, classroomIds);
  }, [classroomIds, isTutor, library.items, studentId]);

  const students = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    items.forEach((item) => {
      item.students.forEach((student) => {
        if (
          item.targets.some(
            (target) =>
              classroomIds.includes(target.classroomId) && target.studentIds.includes(student.id),
          )
        ) {
          map.set(student.id, student);
        }
      });
    });
    return [...map.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
  }, [classroomIds, items]);

  const [dialog, setDialog] = useState<{
    id: string;
    type: 'assign' | 'results';
    attempt?: string;
  } | null>(null);
  const selected = library.items.find((item) => item.id === dialog?.id);

  const openEditor = (id: string) => {
    navigate({
      to: '/homework/$homeworkId',
      params: { homeworkId: id },
      search: {
        classroomId: String(classroom.id),
        classroomName: classroom.name,
        classroomKind: classroom.kind,
        fromClassroom: 'classroom',
      },
    });
  };

  const create = () => {
    try {
      openEditor(library.createAssignment('', ''));
    } catch {
      toast.error(t('flow.saveError'));
    }
  };

  const actions: HomeworkActions = {
    edit: isTutor ? openEditor : (id) => setDialog({ type: 'results', id }),
    duplicate: () => undefined,
    archive: () => undefined,
    restore: () => undefined,
    remove: () => undefined,
    saveAsTemplate: () => undefined,
    setTags: () => undefined,
    assign: (id) => setDialog({ type: 'assign', id }),
    results: (id, attempt) => {
      if (!isTutor) {
        setDialog({ type: 'results', id, attempt });
        return;
      }
      navigate({
        to: '/homework/$homeworkId',
        params: { homeworkId: id },
        search: {
          classroomId: String(classroom.id),
          classroomName: classroom.name,
          classroomKind: classroom.kind,
          fromClassroom: 'classroom',
          mode: 'review',
          ...(attempt ? { attempt } : {}),
        },
      });
    },
    createTemplate: () => undefined,
    useTemplate: () => undefined,
  };

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {library.isLoading ? (
          <HomeworkLoadingState />
        ) : library.isError ? (
          <HomeworkErrorState onRetry={library.reload} />
        ) : (
          <AssignmentsTable
            items={items}
            archived={false}
            actions={actions}
            onCreate={create}
            scope={{
              classroomIds,
              studentIds: isTutor ? undefined : [studentId],
            }}
            viewer={isTutor ? 'tutor' : 'student'}
            hideClassroomFilter
            students={isTutor && classroom.kind === 'group' ? students : undefined}
            emptyTitle={t('empty.classroomTitle')}
            emptyDescription={t(isTutor ? 'empty.classroomTutor' : 'empty.classroomStudent')}
          />
        )}
      </div>

      {selected && dialog?.type === 'assign' && isTutor ? (
        <Assign
          item={selected}
          change={library.change}
          close={() => setDialog(null)}
          edit={() => openEditor(selected.id)}
          initialClassroomId={String(classroom.id)}
          presetClassroom={{
            id: String(classroom.id),
            name: classroom.name,
            kind: classroom.kind,
            memberIds: classroom.memberIds ?? [],
          }}
        />
      ) : null}
      {selected && dialog?.type === 'results' ? (
        <Results
          item={selected}
          initial={dialog.attempt}
          change={library.change}
          close={() => setDialog(null)}
          studentMode={!isTutor}
          studentId={isTutor ? undefined : studentId}
        />
      ) : null}
    </TooltipProvider>
  );
};
