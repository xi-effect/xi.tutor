import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { ChevronSmallBottom, ChevronSmallRight, ChevronSmallTop, Locked } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import {
  assignmentMatches,
  buildAssignmentView,
  collectClassrooms,
  type AssignmentScope,
  type AssignmentSubtitle,
  type AssignmentView,
} from '../model';
import type { AssignmentStatus, HomeworkItem, HomeworkStudent } from '../types';
import type { HomeworkActions } from './actions';
import { AssignmentStudents } from './AssignmentStudents';
import { ClampText, Hint } from './ClampText';
import { HomeworkFilterBar } from './HomeworkFilterBar';
import { HomeworkActionsMenu } from './HomeworkActionsMenu';
import { HomeworkDataTable } from './HomeworkDataTable';
import { HomeworkFilteredEmpty, HomeworkSectionEmpty } from './HomeworkStates';
import { homeworkMobileCardClass } from './homeworkTable';
import { DueLabel, EmptyMark, FlagList, RatioLabel, StatusLabel, WorkStatusBadge } from './labels';

const useSubtitle = (subtitle: AssignmentSubtitle) => {
  const { t } = useTranslation('homework');
  if (subtitle.type === 'unassigned') return t('meta.unassigned');
  if (subtitle.type === 'student' || subtitle.type === 'classroom') return subtitle.name;
  return t('meta.spread', {
    classrooms: t('meta.classrooms', { count: subtitle.classrooms }),
    students: t('meta.students', { count: subtitle.students }),
  });
};

const isInteractiveTarget = (target: EventTarget | null) =>
  target instanceof Element &&
  Boolean(target.closest('button, a, input, textarea, select, [role="button"], [role="menuitem"]'));

const AssignmentTitle = ({
  view,
  actions,
  viewer = 'tutor',
}: {
  view: AssignmentView;
  actions: HomeworkActions;
  viewer?: 'tutor' | 'student';
}) => {
  const { t } = useTranslation('homework');
  const subtitle = useSubtitle(view.subtitle);

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          type="button"
          className="text-text-primary min-w-0 border-0 bg-transparent p-0 text-left shadow-none hover:underline focus-visible:underline"
          onClick={(event) => {
            event.stopPropagation();
            if (viewer === 'student') actions.results(view.item.id);
            else actions.edit(view.item.id);
          }}
        >
          <ClampText
            text={view.item.title.trim() || t('draftTitle')}
            className="text-text-primary text-m-base leading-5 font-medium"
          />
        </button>
        {view.hasAttempts ? (
          <Hint label={t('lock.tooltip')}>
            <Locked className="fill-icon-secondary size-3.5" />
          </Hint>
        ) : null}
      </div>
      <p className="text-text-secondary m-0 truncate text-xs leading-4">{subtitle}</p>
    </div>
  );
};

const ResultsAction = ({ count, onOpen }: { count: number; onOpen: () => void }) => {
  const { t } = useTranslation('homework');

  return (
    <Button
      type="button"
      variant={count > 0 ? 'primary' : 'secondary'}
      size="s"
      className="h-8 px-3 whitespace-nowrap"
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
    >
      {count > 0 ? t('flow.toCheck', { count }) : t('flow.open')}
    </Button>
  );
};

const SortableHeader = ({
  column,
  label,
}: {
  column: Column<AssignmentView, unknown>;
  label: string;
}) => {
  const sorted = column.getIsSorted();

  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 bg-transparent text-inherit"
      onClick={column.getToggleSortingHandler()}
    >
      {label}
      {sorted === 'asc' ? <ChevronSmallTop className="size-4 fill-current" /> : null}
      {sorted === 'desc' ? <ChevronSmallBottom className="size-4 fill-current" /> : null}
    </button>
  );
};

const AssignmentStatusCell = ({ view }: { view: AssignmentView }) =>
  view.single && (view.status === 'open' || view.status === 'closed') ? (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <WorkStatusBadge status={view.single.status} flags={view.single.flags} />
      <FlagList flags={view.single.flags} hidePrimary />
    </div>
  ) : (
    <StatusLabel kind="assignment" status={view.status} />
  );

const SubmittedCell = ({ view }: { view: AssignmentView }) =>
  view.status === 'draft' ? (
    <EmptyMark />
  ) : (
    <RatioLabel done={view.submittedCount} total={view.assignedCount} withBar />
  );

export const AssignmentsTable = ({
  items,
  archived,
  actions,
  onCreate,
  scope,
  viewer = 'tutor',
  hideClassroomFilter = false,
  students,
  emptyTitle,
  emptyDescription,
}: {
  items: HomeworkItem[];
  archived: boolean;
  actions: HomeworkActions;
  onCreate: () => void;
  scope?: AssignmentScope;
  viewer?: 'tutor' | 'student';
  hideClassroomFilter?: boolean;
  students?: HomeworkStudent[];
  emptyTitle?: string;
  emptyDescription?: string;
}) => {
  const { t } = useTranslation('homework');
  const [now, setNow] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const [classroomIds, setClassroomIds] = useState<string[]>([]);
  const [studentIds, setStudentIds] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<AssignmentStatus[]>([]);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'due', desc: false }]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const toggle = useCallback((id: string) => {
    setExpanded((current) => ({ ...current, [id]: !current[id] }));
  }, []);

  const sectionItems = useMemo(
    () => items.filter((item) => item.kind === 'assignment' && item.archived === archived),
    [archived, items],
  );
  const views = useMemo(
    () =>
      sectionItems
        .map((item) => buildAssignmentView(item, now, scope))
        .filter((view) => view.assignedCount > 0 || (!scope && view.status === 'draft')),
    [now, scope, sectionItems],
  );
  const classrooms = useMemo(() => collectClassrooms(sectionItems), [sectionItems]);
  const normalizedQuery = query.trim().toLocaleLowerCase('ru');
  const filtered = useMemo(
    () =>
      views.filter((view) =>
        assignmentMatches(
          view,
          normalizedQuery,
          classroomIds,
          statuses,
          t('draftTitle'),
          studentIds,
        ),
      ),
    [classroomIds, normalizedQuery, statuses, studentIds, t, views],
  );

  const columns = useMemo<ColumnDef<AssignmentView>[]>(
    () => [
      {
        id: 'expand',
        header: () => <span className="sr-only">{t('columns.expand')}</span>,
        cell: ({ row }) => {
          const view = row.original;
          if (!view.canExpand) return <span className="inline-block size-8" />;
          const open = Boolean(expanded[view.item.id]);
          return (
            <Button
              type="button"
              variant="ghost"
              size="s"
              className="text-text-secondary hover:text-text-link h-8 w-8 rounded-full border-none bg-transparent p-0 shadow-none hover:border-transparent hover:bg-transparent"
              aria-expanded={open}
              aria-label={t(open ? 'rows.collapse' : 'rows.expand')}
              onClick={(event) => {
                event.stopPropagation();
                toggle(view.item.id);
              }}
            >
              <ChevronSmallRight
                className={cn(
                  'fill-icon-secondary size-4 transition-transform',
                  open && 'rotate-90',
                )}
              />
            </Button>
          );
        },
        size: 48,
        enableSorting: false,
      },
      {
        id: 'title',
        accessorFn: (row) => row.item.title,
        header: ({ column }) => <SortableHeader column={column} label={t('columns.title')} />,
        cell: ({ row }) => (
          <AssignmentTitle actions={actions} view={row.original} viewer={viewer} />
        ),
        sortingFn: (left, right) =>
          left.original.item.title.localeCompare(right.original.item.title, 'ru'),
        size: 320,
      },
      {
        id: 'status',
        header: t('columns.status'),
        cell: ({ row }) =>
          viewer === 'student' && row.original.single ? (
            <div className="flex min-w-0 flex-col items-start gap-1">
              <WorkStatusBadge
                status={row.original.single.status}
                flags={row.original.single.flags}
              />
              <FlagList flags={row.original.single.flags} hidePrimary />
            </div>
          ) : (
            <AssignmentStatusCell view={row.original} />
          ),
        size: 196,
        enableSorting: false,
      },
      {
        id: 'due',
        accessorFn: (row) => {
          if (!row.due.dueAt) return undefined;
          const time = Date.parse(row.due.dueAt);
          return Number.isNaN(time) ? undefined : time;
        },
        header: ({ column }) => <SortableHeader column={column} label={t('columns.due')} />,
        cell: ({ row }) => <DueLabel due={row.original.due} />,
        sortUndefined: 'last',
        size: 156,
      },
      {
        id: 'submitted',
        header: t('columns.submitted'),
        cell: ({ row }) => <SubmittedCell view={row.original} />,
        size: 148,
        enableSorting: false,
      },
      {
        id: 'review',
        accessorFn: (row) => row.reviewCount,
        header: ({ column }) => <SortableHeader column={column} label={t('flow.results')} />,
        cell: ({ row }) =>
          viewer === 'student' ? (
            <ResultsAction count={0} onOpen={() => actions.results(row.original.item.id)} />
          ) : row.original.assignedCount ? (
            <ResultsAction
              count={row.original.reviewCount}
              onOpen={() => actions.results(row.original.item.id)}
            />
          ) : (
            <EmptyMark />
          ),
        sortDescFirst: true,
        size: 176,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">{t('columns.actions')}</span>,
        cell: ({ row }) =>
          viewer === 'student' ? null : (
            <div className="flex justify-end">
              <HomeworkActionsMenu item={row.original.item} actions={actions} />
            </div>
          ),
        size: 56,
        enableSorting: false,
      },
    ],
    [actions, expanded, t, toggle, viewer],
  ).filter((column) => viewer !== 'student' || (column.id !== 'expand' && column.id !== 'actions'));

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => row.item.id,
  });

  const resetFilters = () => {
    setQuery('');
    setClassroomIds([]);
    setStudentIds([]);
    setStatuses([]);
  };

  if (views.length === 0) {
    return (
      <HomeworkSectionEmpty
        title={emptyTitle ?? t(archived ? 'empty.archiveTitle' : 'empty.allTitle')}
        description={
          emptyDescription ?? t(archived ? 'empty.archiveDescription' : 'empty.allDescription')
        }
        actionLabel={archived || viewer === 'student' ? undefined : t('create')}
        onAction={archived || viewer === 'student' ? undefined : onCreate}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <HomeworkFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder={t('filters.searchAssignments')}
        classrooms={hideClassroomFilter ? undefined : classrooms}
        classroomIds={classroomIds}
        onClassroomsChange={hideClassroomFilter ? undefined : setClassroomIds}
        statuses={viewer === 'student' ? undefined : statuses}
        onStatusesChange={viewer === 'student' ? undefined : setStatuses}
        students={students}
        studentIds={studentIds}
        onStudentsChange={students ? setStudentIds : undefined}
      />

      {filtered.length === 0 ? (
        <HomeworkFilteredEmpty onReset={resetFilters} />
      ) : (
        <HomeworkDataTable
          table={table}
          flexColumnId="title"
          onRowClick={(row, event) => {
            if (isInteractiveTarget(event.target)) return;
            if (viewer === 'student' || !row.original.canExpand) {
              actions.results(row.original.item.id);
              return;
            }
            toggle(row.original.item.id);
          }}
          renderBelow={(row) =>
            expanded[row.original.item.id] && row.original.canExpand ? (
              <AssignmentStudents
                view={row.original}
                isMobile={false}
                onCheck={(student) =>
                  actions.results(
                    row.original.item.id,
                    row.original.item.attempts.find(
                      (a) =>
                        a.studentId === student.studentId &&
                        a.classroomId === student.classroom.id &&
                        a.submittedAt &&
                        !a.reviewedAt &&
                        a.manualReviewCount,
                    )?.id,
                  )
                }
              />
            ) : null
          }
          renderMobile={(row) => {
            const view = row.original;
            const open = Boolean(expanded[view.item.id]);
            return (
              <div
                className={cn(homeworkMobileCardClass, view.canExpand && 'cursor-pointer')}
                onClick={(event: MouseEvent<HTMLDivElement>) => {
                  if (isInteractiveTarget(event.target)) return;
                  if (viewer === 'student' || !view.canExpand) {
                    actions.results(view.item.id);
                    return;
                  }
                  toggle(view.item.id);
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <AssignmentTitle actions={actions} view={view} viewer={viewer} />
                  <div className="flex shrink-0 items-center">
                    {view.canExpand ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="s"
                        className="text-text-secondary hover:text-text-link h-8 w-8 rounded-full border-none bg-transparent p-0 shadow-none hover:border-transparent hover:bg-transparent"
                        aria-expanded={open}
                        aria-label={t(open ? 'rows.collapse' : 'rows.expand')}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggle(view.item.id);
                        }}
                      >
                        <ChevronSmallRight
                          className={cn(
                            'fill-icon-secondary size-4 transition-transform',
                            open && 'rotate-90',
                          )}
                        />
                      </Button>
                    ) : null}
                    {viewer === 'student' ? null : (
                      <HomeworkActionsMenu item={view.item} actions={actions} />
                    )}
                  </div>
                </div>
                {viewer === 'student' && view.single ? (
                  <WorkStatusBadge status={view.single.status} flags={view.single.flags} />
                ) : (
                  <AssignmentStatusCell view={view} />
                )}
                <DueLabel due={view.due} />
                <div className="text-text-secondary flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1">
                    {t('columns.submitted')} <SubmittedCell view={view} />
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {view.assignedCount > 0 ? (
                      <ResultsAction
                        count={viewer === 'student' ? 0 : view.reviewCount}
                        onOpen={() => actions.results(view.item.id)}
                      />
                    ) : null}
                  </span>
                </div>
                {open && view.canExpand ? (
                  <AssignmentStudents
                    view={view}
                    isMobile
                    onCheck={(student) =>
                      actions.results(
                        row.original.item.id,
                        row.original.item.attempts.find(
                          (a) =>
                            a.studentId === student.studentId &&
                            a.classroomId === student.classroom.id &&
                            a.submittedAt &&
                            !a.reviewedAt &&
                            a.manualReviewCount,
                        )?.id,
                      )
                    }
                  />
                ) : null}
              </div>
            );
          }}
        />
      )}
    </div>
  );
};
