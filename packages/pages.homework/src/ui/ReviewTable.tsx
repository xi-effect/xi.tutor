import { useMemo, useState } from 'react';
import { getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { useAppTimeZone } from 'common.ui';
import { buildReviewQueue, type ReviewQueueItem } from '../model';
import type { HomeworkClassroom, HomeworkItem } from '../types';
import { formatSubmittedAt } from '../utils/formatDate';
import type { HomeworkActions } from './actions';
import { ClampText } from './ClampText';
import { HomeworkFilterBar } from './HomeworkFilterBar';
import { HomeworkDataTable } from './HomeworkDataTable';
import { HomeworkFilteredEmpty, HomeworkSectionEmpty } from './HomeworkStates';
import { homeworkMobileCardClass } from './homeworkTable';
import { StudentAvatar } from './StudentAvatar';

const SubmittedDetails = ({ item }: { item: ReviewQueueItem }) => {
  const { t } = useTranslation('homework');
  useAppTimeZone();

  return (
    <div className="min-w-0">
      <p className="text-text-primary text-m-base m-0 leading-5">
        {item.submittedAt ? formatSubmittedAt(item.submittedAt) : '—'}
      </p>
      {item.submittedLate ? (
        <p className="text-text-secondary m-0 text-xs leading-4">{t('flags.submittedLate')}</p>
      ) : null}
      {item.timerFinished ? (
        <p className="text-text-secondary m-0 text-xs leading-4">{t('flags.timerFinished')}</p>
      ) : null}
    </div>
  );
};

const CheckButton = ({ onCheck }: { onCheck: () => void }) => {
  const { t } = useTranslation('homework');

  return (
    <Button
      type="button"
      variant="primary"
      size="s"
      className="h-8 shrink-0 px-3"
      onClick={onCheck}
      data-umami-event="homework-review-open"
    >
      {t('actions.check')}
    </Button>
  );
};

export const ReviewTable = ({
  items,
  actions,
}: {
  items: HomeworkItem[];
  actions: HomeworkActions;
}) => {
  const { t } = useTranslation('homework');
  const [query, setQuery] = useState('');
  const [classroomIds, setClassroomIds] = useState<string[]>([]);
  const queue = useMemo(() => buildReviewQueue(items), [items]);
  const classrooms = useMemo(() => {
    const unique = new Map<string, HomeworkClassroom>();
    queue.forEach((item) => {
      if (!unique.has(item.classroom.id)) unique.set(item.classroom.id, item.classroom);
    });
    return [...unique.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
  }, [queue]);
  const normalizedQuery = query.trim().toLocaleLowerCase('ru');
  const filtered = useMemo(
    () =>
      queue.filter((item) => {
        const haystack = `${item.studentName} ${item.assignmentTitle}`.toLocaleLowerCase('ru');
        if (normalizedQuery && !haystack.includes(normalizedQuery)) return false;
        if (classroomIds.length > 0 && !classroomIds.includes(item.classroom.id)) return false;
        return true;
      }),
    [classroomIds, normalizedQuery, queue],
  );

  const columns = useMemo<ColumnDef<ReviewQueueItem>[]>(
    () => [
      {
        id: 'student',
        accessorFn: (row) => row.studentName,
        header: t('columns.student'),
        cell: ({ row }) => (
          <div className="flex min-w-0 items-center gap-2">
            <StudentAvatar name={row.original.studentName} />
            <p className="text-text-primary text-m-base m-0 truncate leading-5 font-medium">
              {row.original.studentName}
            </p>
          </div>
        ),
        size: 220,
        enableSorting: false,
      },
      {
        id: 'assignment',
        accessorFn: (row) => row.assignmentTitle,
        header: t('columns.assignment'),
        cell: ({ row }) => (
          <ClampText
            text={row.original.assignmentTitle}
            className="text-text-primary text-m-base leading-5"
          />
        ),
        size: 280,
        enableSorting: false,
      },
      {
        id: 'classroom',
        header: t('columns.classroom'),
        cell: ({ row }) => (
          <ClampText
            text={row.original.classroom.name}
            className="text-text-secondary text-m-base leading-5"
          />
        ),
        size: 180,
        enableSorting: false,
      },
      {
        id: 'submittedAt',
        header: t('columns.submittedAt'),
        cell: ({ row }) => <SubmittedDetails item={row.original} />,
        size: 176,
        enableSorting: false,
      },
      {
        id: 'manual',
        header: t('columns.manual'),
        cell: ({ row }) => (
          <span className="text-tag-orange-accent text-m-base font-medium">
            {row.original.manualReviewCount}
          </span>
        ),
        size: 140,
        enableSorting: false,
      },
      {
        id: 'action',
        header: () => <span className="sr-only">{t('columns.action')}</span>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <CheckButton
              onCheck={() => actions.results(row.original.assignmentId, row.original.id)}
            />
          </div>
        ),
        size: 132,
        enableSorting: false,
      },
    ],
    [actions, t],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  });

  const resetFilters = () => {
    setQuery('');
    setClassroomIds([]);
  };

  if (queue.length === 0) {
    return (
      <HomeworkSectionEmpty
        title={t('empty.reviewTitle')}
        description={t('empty.reviewDescription')}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <HomeworkFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder={t('filters.searchReview')}
        classrooms={classrooms}
        classroomIds={classroomIds}
        onClassroomsChange={setClassroomIds}
      />
      {filtered.length === 0 ? (
        <HomeworkFilteredEmpty onReset={resetFilters} />
      ) : (
        <HomeworkDataTable
          table={table}
          flexColumnId="assignment"
          renderMobile={(row) => (
            <div className={homeworkMobileCardClass}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <StudentAvatar name={row.original.studentName} />
                  <div className="min-w-0">
                    <p className="text-text-primary text-m-base m-0 truncate leading-5 font-medium">
                      {row.original.studentName}
                    </p>
                    <p className="text-text-secondary m-0 truncate text-xs leading-4">
                      {row.original.classroom.name}
                    </p>
                  </div>
                </div>
                <CheckButton
                  onCheck={() => actions.results(row.original.assignmentId, row.original.id)}
                />
              </div>
              <ClampText
                text={row.original.assignmentTitle}
                className="text-text-primary text-m-base leading-5"
              />
              <div className="flex items-end justify-between gap-3">
                <SubmittedDetails item={row.original} />
                <span className="text-tag-orange-accent text-m-base font-medium">
                  {row.original.manualReviewCount}
                </span>
              </div>
            </div>
          )}
        />
      )}
    </div>
  );
};
