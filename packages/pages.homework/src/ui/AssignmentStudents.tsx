import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { useAppTimeZone } from 'common.ui';
import type { AssignmentView, StudentRowModel } from '../model';
import { formatDueDate, formatSubmittedAt } from '../utils/formatDate';
import { StudentAvatar } from './StudentAvatar';
import { EmptyMark, FlagList, RatioLabel, StatusLabel } from './labels';

const PREVIEW = 8;

const StudentDue = ({ row }: { row: StudentRowModel }) => {
  const { t } = useTranslation('homework');
  useAppTimeZone();
  if (!row.dueDiffers) return null;

  return (
    <span className="text-text-secondary block truncate text-xs leading-4">
      {row.dueAt ? t('due.student', { date: formatDueDate(row.dueAt) }) : t('due.none')}
    </span>
  );
};

const CheckButton = ({ onCheck }: { onCheck: () => void }) => {
  const { t } = useTranslation('homework');

  return (
    <Button
      type="button"
      variant="none"
      className="text-s-base text-text-link h-8 shrink-0 px-2 font-medium"
      onClick={(event) => {
        event.stopPropagation();
        onCheck();
      }}
    >
      {t('actions.check')}
    </Button>
  );
};

const StudentLine = ({
  row,
  onCheck,
  isMobile,
}: {
  row: StudentRowModel;
  onCheck: () => void;
  isMobile: boolean;
}) => {
  const { t } = useTranslation('homework');
  useAppTimeZone();
  const check = row.status === 'pending_review' ? <CheckButton onCheck={onCheck} /> : null;

  if (isMobile) {
    return (
      <div className="border-border-default flex flex-col gap-1.5 border-b py-2.5 last:border-b-0">
        <div className="flex items-start gap-2">
          <StudentAvatar name={row.studentName} />
          <div className="min-w-0 flex-1">
            <p className="text-text-primary m-0 truncate text-sm leading-5 font-medium">
              {row.studentName}
            </p>
            <StudentDue row={row} />
          </div>
          {check}
        </div>
        <StatusLabel kind="student" status={row.status} />
        <FlagList flags={row.flags} />
        {row.answerCount > 0 ? (
          <RatioLabel done={row.answersFilled} total={row.answerCount} withBar />
        ) : (
          <span>—</span>
        )}
        <span className="text-text-secondary text-xs leading-4">
          {row.submittedAt ? formatSubmittedAt(row.submittedAt) : t('symbols.empty')}
        </span>
      </div>
    );
  }

  return (
    <div className="border-border-default grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(9rem,auto)_8.5rem_auto] items-center gap-3 border-b py-2 last:border-b-0">
      <div className="flex min-w-0 items-center gap-2">
        <StudentAvatar name={row.studentName} />
        <div className="min-w-0">
          <p className="text-text-primary m-0 truncate text-sm leading-5 font-medium">
            {row.studentName}
          </p>
          <StudentDue row={row} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col items-start gap-0.5">
        <StatusLabel kind="student" status={row.status} />
        <FlagList flags={row.flags} />
      </div>
      {row.answerCount > 0 ? (
        <RatioLabel done={row.answersFilled} total={row.answerCount} withBar />
      ) : (
        <span>—</span>
      )}
      {row.submittedAt ? (
        <span className="text-text-primary text-s-base">{formatSubmittedAt(row.submittedAt)}</span>
      ) : (
        <EmptyMark />
      )}
      <div className="flex justify-end">{check}</div>
    </div>
  );
};

export const AssignmentStudents = ({
  view,
  onCheck,
  isMobile,
}: {
  view: AssignmentView;
  onCheck: (row: StudentRowModel) => void;
  isMobile: boolean;
}) => {
  const { t } = useTranslation('homework');
  const [limits, setLimits] = useState<Record<string, number>>({});

  return (
    <div className="border-border-default mt-1 ml-6 border-l py-1 pl-4 sm:ml-8">
      {!isMobile ? (
        <div className="text-text-secondary grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(9rem,auto)_8.5rem_auto] gap-3 pb-1 text-xs font-medium">
          <span>{t('columns.student')}</span>
          <span>{t('columns.status')}</span>
          <span>{t('columns.answers')}</span>
          <span>{t('columns.submittedAt')}</span>
          <span className="sr-only">{t('columns.action')}</span>
        </div>
      ) : null}

      {view.groups.map((group) => {
        const key = `${view.item.id}:${group.classroom.id}`;
        const limit = limits[key] ?? PREVIEW;
        const visible = group.students.slice(0, limit);
        const remaining = group.students.length - visible.length;

        return (
          <div key={group.classroom.id} className="min-w-0">
            {group.hideHeader ? null : (
              <div className="flex items-baseline gap-3 py-2">
                <p className="text-text-primary m-0 min-w-0 truncate text-sm font-medium">
                  {group.classroom.name}
                </p>
                <p className="text-text-secondary m-0 shrink-0 text-xs">
                  {t('counts.ratio', { done: group.submittedCount, total: group.studentCount })}
                </p>
              </div>
            )}
            {visible.map((row) => (
              <StudentLine
                key={row.studentId}
                row={row}
                onCheck={() => onCheck(row)}
                isMobile={isMobile}
              />
            ))}
            {remaining > 0 ? (
              <button
                type="button"
                className="text-s-base text-text-link py-2 font-medium"
                onClick={(event) => {
                  event.stopPropagation();
                  setLimits((current) => ({ ...current, [key]: limit + PREVIEW }));
                }}
              >
                {t('students.showMore', { count: Math.min(PREVIEW, remaining) })}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
