import { useCallback } from 'react';
import type { ChangeLessonFormData } from 'features.lesson.change';
import { useUpdateClassroomEvent, useUpdateRepeatedEventInstanceMetadata } from 'common.services';

export type LessonMetadataSaveTarget = {
  classroomId: number;
  eventId: number;
  repetitionModeId?: string;
  instanceIndex?: number | null;
};

/**
 * Разовое занятие и серия обновляются PATCH события.
 * Override одного вхождения — PUT `.../instances/{index}/meta/`.
 */
export function useSaveLessonMetadata() {
  const updateEvent = useUpdateClassroomEvent();
  const updateInstanceMetadata = useUpdateRepeatedEventInstanceMetadata();

  return useCallback(
    (target: LessonMetadataSaveTarget, data: ChangeLessonFormData) => {
      if (data.updateSeries !== false) {
        const description = data.description.trim();
        updateEvent.mutate({
          classroomId: target.classroomId,
          eventId: target.eventId,
          body: {
            name: data.title.trim(),
            description: description === '' ? null : description,
          },
        });
      }

      const metadata = data.instanceMetadata;
      const repetitionModeId = target.repetitionModeId;
      const instanceIndex = target.instanceIndex;
      if (
        metadata == null ||
        (metadata.name_override === undefined && metadata.description_override === undefined) ||
        repetitionModeId == null ||
        repetitionModeId.length === 0 ||
        typeof instanceIndex !== 'number' ||
        !Number.isInteger(instanceIndex) ||
        instanceIndex < 0
      ) {
        return;
      }

      updateInstanceMetadata.mutate({
        classroomId: target.classroomId,
        repetitionModeId,
        instanceIndex,
        body: metadata,
      });
    },
    [updateEvent, updateInstanceMetadata],
  );
}
