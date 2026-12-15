import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { useAppTimeZone } from 'common.ui';
import { TableCell, TableRow } from 'features.table';
import type { AssignmentView, StudentRowModel } from '../model';
import { formatDueDate, formatSubmittedAt } from '../utils/formatDate';
import { homeworkRowHoverClass } from './homeworkTable';
import { StudentAvatar } from './StudentAvatar';
import { FlagList, RatioLabel, WorkStatusBadge } from './labels';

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
      variant="primary"
      size="s"
      className="h-8 px-3 whitespace-nowrap"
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
        <WorkStatusBadge status={row.status} flags={row.flags} />
        <FlagList flags={row.flags} hidePrimary />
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
    <TableRow className={homeworkRowHoverClass}>
      <TableCell />
      <TableCell className="overflow-hidden">
        <div className="flex min-w-0 items-center gap-2">
          <StudentAvatar name={row.studentName} />
          <div className="min-w-0">
            <p className="text-text-primary text-s-base m-0 truncate leading-5 font-medium">
              {row.studentName}
            </p>
            <StudentDue row={row} />
            {row.answerCount > 0 ? (
              <span className="text-text-secondary inline-flex items-center gap-1 text-xs leading-4">
                {t('columns.answers')}
                <RatioLabel done={row.answersFilled} total={row.answerCount} />
              </span>
            ) : null}
          </div>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <WorkStatusBadge status={row.status} flags={row.flags} />
          <FlagList flags={row.flags} hidePrimary />
        </div>
      </TableCell>
      <TableCell>
        {row.dueDiffers && row.dueAt ? (
          <span className="text-text-primary text-s-base">{formatDueDate(row.dueAt)}</span>
        ) : null}
      </TableCell>
      <TableCell>
        {row.submittedAt ? (
          <span className="text-text-primary text-s-base whitespace-nowrap">
            {formatSubmittedAt(row.submittedAt)}
          </span>
        ) : null}
      </TableCell>
      <TableCell>{check}</TableCell>
      <TableCell />
    </TableRow>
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

  if (isMobile) {
    return (
      <div>
        {view.groups.map((group) => {
          const key = `${view.item.id}:${group.classroom.id}`;
          const limit = limits[key] ?? PREVIEW;
          const visible = group.students.slice(0, limit);
          const remaining = group.students.length - visible.length;

          return (
            <div key={group.classroom.id}>
              {group.hideHeader ? null : (
                <div className="flex items-baseline gap-3 py-2">
                  <p className="text-text-primary text-s-base m-0 min-w-0 truncate font-medium">
                    {group.classroom.name}
                  </p>
                  <p className="text-text-secondary m-0 shrink-0 text-xs">
                    {t('counts.ratio', { done: group.submittedCount, total: group.studentCount })}
                  </p>
                </div>
              )}
              {visible.map((row) => (
                <StudentLine key={row.studentId} row={row} onCheck={() => onCheck(row)} isMobile />
              ))}
              {remaining > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="s"
                  className="text-text-link h-8 px-2 font-medium"
                  onClick={(event) => {
                    event.stopPropagation();
                    setLimits((current) => ({ ...current, [key]: limit + PREVIEW }));
                  }}
                >
                  {t('students.showMore', { count: Math.min(PREVIEW, remaining) })}
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {view.groups.map((group) => {
        const key = `${view.item.id}:${group.classroom.id}`;
        const limit = limits[key] ?? PREVIEW;
        const visible = group.students.slice(0, limit);
        const remaining = group.students.length - visible.length;

        return (
          <Fragment key={group.classroom.id}>
            {group.hideHeader ? null : (
              <TableRow>
                <TableCell />
                <TableCell colSpan={6}>
                  <div className="flex items-baseline gap-3">
                    <p className="text-text-primary text-s-base m-0 min-w-0 truncate font-medium">
                      {group.classroom.name}
                    </p>
                    <p className="text-text-secondary m-0 shrink-0 text-xs">
                      {t('counts.ratio', { done: group.submittedCount, total: group.studentCount })}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
            {visible.map((row) => (
              <StudentLine
                key={row.studentId}
                row={row}
                onCheck={() => onCheck(row)}
                isMobile={false}
              />
            ))}
            {remaining > 0 ? (
              <TableRow>
                <TableCell />
                <TableCell colSpan={6}>
                  <Button
                    type="button"
                    variant="none"
                    className="text-text-link text-s-base h-8 bg-transparent px-0 font-medium hover:underline"
                    onClick={(event) => {
                      event.stopPropagation();
                      setLimits((current) => ({ ...current, [key]: limit + PREVIEW }));
                    }}
                  >
                    {t('students.showMore', { count: Math.min(PREVIEW, remaining) })}
                  </Button>
                </TableCell>
              </TableRow>
            ) : null}
          </Fragment>
        );
      })}
    </>
  );
};
