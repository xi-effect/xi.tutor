import { useTranslation } from 'react-i18next';
import { Locked } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useAppTimeZone } from 'common.ui';
import type { AssignmentStatus, StudentWorkFlags, StudentWorkStatus } from '../types';
import type { DueSummary } from '../model';
import { assignmentStatusClass, studentStatusClass } from '../status';
import { formatDueDate } from '../utils/formatDate';
import { Hint } from './ClampText';

type StatusLabelProps = {
  kind: 'assignment' | 'student';
  status: AssignmentStatus | StudentWorkStatus;
};

export const StatusLabel = ({ kind, status }: StatusLabelProps) => {
  const { t } = useTranslation('homework');
  const className =
    kind === 'assignment'
      ? assignmentStatusClass[status as AssignmentStatus]
      : studentStatusClass[status as StudentWorkStatus];
  const label =
    kind === 'assignment'
      ? t(`status.${status as AssignmentStatus}`)
      : t(`studentStatus.${status as StudentWorkStatus}`);

  return (
    <span
      className={cn('text-s-base inline-flex min-w-0 items-center gap-1.5 leading-5', className)}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
};

export const FlagList = ({ flags }: { flags: StudentWorkFlags }) => {
  const { t } = useTranslation('homework');
  const notes = [
    flags.overdue ? { key: 'overdue', className: 'text-text-danger' } : null,
    flags.missed ? { key: 'missed', className: 'text-text-secondary' } : null,
    flags.submittedLate ? { key: 'submittedLate', className: 'text-text-secondary' } : null,
    flags.timerFinished ? { key: 'timerFinished', className: 'text-text-secondary' } : null,
  ].filter((note): note is { key: string; className: string } => note != null);

  if (notes.length === 0 && !flags.editingLocked) return null;

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {notes.map((note) => (
        <span key={note.key} className={cn('text-xs leading-4', note.className)}>
          {t(`flags.${note.key}`)}
        </span>
      ))}
      {flags.editingLocked ? (
        <Hint label={t('flags.editingLocked')}>
          <Locked className="fill-icon-secondary size-3.5" />
        </Hint>
      ) : null}
    </span>
  );
};

export const RatioLabel = ({
  done,
  total,
  withBar = false,
}: {
  done: number;
  total: number;
  withBar?: boolean;
}) => {
  const { t } = useTranslation('homework');
  const percent = total <= 0 ? 0 : Math.max(0, Math.min(100, (done / total) * 100));

  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      {withBar ? (
        <span
          className="bg-border-default h-1 w-10 shrink-0 overflow-hidden rounded-full"
          aria-hidden
        >
          <span
            className="bg-brand-80 block h-full rounded-full"
            style={{ width: `${percent}%` }}
          />
        </span>
      ) : null}
      <span className="text-text-primary text-s-base whitespace-nowrap">
        {t('counts.ratio', { done, total })}
      </span>
    </span>
  );
};

export const DueLabel = ({ due }: { due: DueSummary }) => {
  const { t } = useTranslation('homework');
  useAppTimeZone();

  if (!due.dueAt) {
    return <span className="text-text-secondary text-s-base">{t('due.none')}</span>;
  }

  return (
    <span className="flex min-w-0 flex-col">
      <span
        className={cn(
          'text-s-base leading-5',
          due.highlight ? 'text-text-danger' : 'text-text-primary',
        )}
      >
        {formatDueDate(due.dueAt)}
      </span>
      {due.hasMultiple ? (
        <span className="text-text-secondary text-xs leading-4">{t('due.multiple')}</span>
      ) : null}
    </span>
  );
};

export const ReviewCount = ({ count }: { count: number }) => {
  if (count <= 0) return <EmptyMark />;
  return <span className="text-tag-orange-accent text-s-base font-medium">{count}</span>;
};

export const EmptyMark = () => {
  const { t } = useTranslation('homework');
  return <span className="text-text-secondary text-s-base">{t('symbols.empty')}</span>;
};
