import { useLessonTextDetails } from '../../../hooks/useLessonTextDetails';
import { cn } from '@xipkg/utils';

type LessonCopyProps = {
  classroomId?: number;
  instanceKind?: 'sole' | 'repeated_virtual' | 'repeated_persisted';
  eventInstanceId?: string;
  repetitionModeId?: string;
  instanceIndex?: number | null;
  fallbackTitle: string;
  fallbackDescription?: string | null;
  enabled?: boolean;
};

function CopyBlock({
  name,
  description,
  tone,
}: {
  name: string | null;
  description: string | null;
  /** Серия крупнее, конкретное занятие — спокойнее и мельче. */
  tone: 'primary' | 'secondary';
}) {
  if (name == null && description == null) return null;

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      {name != null ? (
        <p
          className={cn(
            'text-text-primary line-clamp-2 leading-snug',
            tone === 'primary' ? 'text-[15px] font-semibold' : 'text-[13px] font-medium',
          )}
        >
          {name}
        </p>
      ) : null}
      {description != null ? (
        <p
          className={cn(
            'text-text-secondary line-clamp-2 leading-snug wrap-break-word',
            tone === 'primary' ? 'text-[13px]' : 'text-[12px]',
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

/** Название и описание серии и, если они свои, этого занятия. */
export const LessonCopy = ({
  classroomId,
  instanceKind,
  eventInstanceId,
  repetitionModeId,
  instanceIndex,
  fallbackTitle,
  fallbackDescription,
  enabled = true,
}: LessonCopyProps) => {
  const copy = useLessonTextDetails({
    classroomId,
    instanceKind,
    eventInstanceId,
    repetitionModeId,
    instanceIndex,
    fallbackTitle,
    fallbackDescription,
    enabled,
  });
  const hasSeries = copy.seriesName != null || copy.seriesDescription != null;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {hasSeries ? (
        <CopyBlock name={copy.seriesName} description={copy.seriesDescription} tone="primary" />
      ) : (
        <CopyBlock name={copy.instanceName} description={copy.instanceDescription} tone="primary" />
      )}
      {hasSeries ? (
        <CopyBlock
          name={copy.instanceName}
          description={copy.instanceDescription}
          tone="secondary"
        />
      ) : null}
    </div>
  );
};
