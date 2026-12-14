import { useMemo } from 'react';
import {
  normalizeEventInstanceDetailsResponse,
  useCurrentUser,
  useStudentEventInstanceDetails,
  useStudentRepeatedEventInstanceDetails,
  useTutorEventInstanceDetails,
  useTutorRepeatedEventInstanceDetails,
} from 'common.services';
import { buildLessonCopy, type LessonCopyView } from '../utils/buildLessonCopy';

type UseLessonTextDetailsParams = {
  classroomId?: number;
  instanceKind?: 'sole' | 'repeated_virtual' | 'repeated_persisted';
  eventInstanceId?: string;
  repetitionModeId?: string;
  instanceIndex?: number | null;
  fallbackTitle: string;
  fallbackDescription?: string | null;
  enabled?: boolean;
};

export function useLessonTextDetails({
  classroomId,
  instanceKind,
  eventInstanceId,
  repetitionModeId,
  instanceIndex,
  fallbackTitle,
  fallbackDescription,
  enabled = true,
}: UseLessonTextDetailsParams): LessonCopyView {
  const { data: user, isLoading: isUserLoading } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const knownUser = !isUserLoading && user != null;
  const classroom = classroomId ?? 0;
  const instanceId = eventInstanceId ?? '';
  const modeId = repetitionModeId ?? '';
  const index = instanceIndex ?? -1;

  const isRepeatedVirtual = instanceKind === 'repeated_virtual';
  const isRepeatedPersisted = instanceKind === 'repeated_persisted';
  const canFetchInstance = classroom > 0 && instanceId.length > 0;
  const canFetchRepeated =
    classroom > 0 && modeId.length > 0 && Number.isInteger(index) && index >= 0;
  // Как в модалке занятия: виртуальный повтор и persisted без id — по индексу серии.
  const fetchRepeated =
    canFetchRepeated && (isRepeatedVirtual || (isRepeatedPersisted && instanceId.length === 0));
  const fetchInstance = canFetchInstance && !fetchRepeated;
  const allow = enabled && knownUser;

  const tutorInstance = useTutorEventInstanceDetails({
    classroomId: classroom,
    eventInstanceId: instanceId,
    enabled: allow && isTutor === true && fetchInstance,
  });
  const studentInstance = useStudentEventInstanceDetails({
    classroomId: classroom,
    eventInstanceId: instanceId,
    enabled: allow && isTutor === false && fetchInstance,
  });
  const tutorRepeated = useTutorRepeatedEventInstanceDetails({
    classroomId: classroom,
    repetitionModeId: modeId,
    instanceIndex: index,
    enabled: allow && isTutor === true && fetchRepeated,
  });
  const studentRepeated = useStudentRepeatedEventInstanceDetails({
    classroomId: classroom,
    repetitionModeId: modeId,
    instanceIndex: index,
    enabled: allow && isTutor === false && fetchRepeated,
  });

  const raw = isTutor
    ? fetchRepeated
      ? tutorRepeated.data
      : tutorInstance.data
    : fetchRepeated
      ? studentRepeated.data
      : studentInstance.data;

  const details = normalizeEventInstanceDetailsResponse(raw);

  return useMemo(
    () =>
      buildLessonCopy(details, {
        title: fallbackTitle,
        description: fallbackDescription,
      }),
    [details, fallbackTitle, fallbackDescription],
  );
}
