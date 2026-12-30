import { useMemo } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { ArrowRight } from '@xipkg/icons';
import { cn, useMediaQuery } from '@xipkg/utils';
import { useCurrentUser } from 'common.services';
import { studentTodoItems, tutorAttentionItems, type HomeworkDashboardItem } from '../dashboard';
import { useHomeworkLibrary } from '../hooks/useHomeworkLibrary';
import { resolveHomeworkStudentId } from '../scope';
import { formatDueDate, formatUpdatedLabel } from '../utils/formatDate';
import { HomeworkErrorState, HomeworkLoadingState } from './HomeworkStates';
import { WorkStatusBadge } from './labels';

const VISIBLE_LIMIT = 5;

type HomeworkHomeWidgetProps = {
  title: string;
  allLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  reviewCountLabel?: (count: number) => string;
  headerClassName?: string;
  titleClassName?: string;
};

const MetaLine = ({ item, tutor }: { item: HomeworkDashboardItem; tutor: boolean }) => {
  const { t } = useTranslation('homework');
  const parts = tutor
    ? [item.studentName, item.classroomName].filter(Boolean)
    : [item.classroomName];

  if (tutor && item.submittedAt) {
    parts.push(t('widget.submitted', { date: formatUpdatedLabel(item.submittedAt, t) }));
  } else if (item.dueAt) {
    parts.push(t('widget.due', { date: formatDueDate(item.dueAt) }));
  }

  if (!tutor && item.answerCount > 0 && item.status === 'in_progress') {
    parts.push(t('widget.progress', { done: item.answersFilled, total: item.answerCount }));
  }

  return <p className="text-text-secondary m-0 truncate text-xs leading-4">{parts.join(' · ')}</p>;
};

export const HomeworkHomeWidget = ({
  title,
  allLabel,
  emptyTitle,
  emptyDescription,
  reviewCountLabel,
  headerClassName,
  titleClassName,
}: HomeworkHomeWidgetProps) => {
  const { t } = useTranslation('homework');
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const isMobile = useMediaQuery('(max-width: 960px)');
  const library = useHomeworkLibrary();
  const studentId = user ? resolveHomeworkStudentId(library.items, user) : '';

  const items = useMemo(
    () =>
      isTutor ? tutorAttentionItems(library.items) : studentTodoItems(library.items, studentId),
    [isTutor, library.items, studentId],
  );
  const visible = items.slice(0, VISIBLE_LIMIT);
  const reviewCount = isTutor ? items.filter((item) => item.status === 'pending_review').length : 0;

  const openAll = () => {
    navigate({
      to: '/homework',
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        tab: 'all' as const,
        ...(search.call ? { call: search.call } : {}),
      }),
    });
  };

  const openItem = (item: HomeworkDashboardItem) => {
    if (isTutor) {
      navigate({
        to: '/homework/$homeworkId',
        params: { homeworkId: item.assignmentId },
        search: {
          mode: 'review',
          ...(item.attemptId ? { attempt: item.attemptId } : {}),
        },
      });
      return;
    }

    navigate({
      to: '/homework',
      search: (prev: Record<string, unknown>) => ({
        ...prev,
        tab: 'all' as const,
        assignment: item.assignmentId,
      }),
    });
  };

  return (
    <section className="flex w-full min-w-0 flex-col gap-3">
      <div className={cn('flex w-full min-w-0 flex-wrap items-center gap-2', headerClassName)}>
        <h2 className={titleClassName}>{title}</h2>
        {reviewCount > 0 && reviewCountLabel ? (
          <span className="bg-status-info-background text-text-primary rounded-lg px-2 py-0.5 text-xs font-medium">
            {reviewCountLabel(reviewCount)}
          </span>
        ) : null}
        {!isMobile ? (
          <Button
            type="button"
            variant="ghost"
            className="text-text-secondary ml-auto h-8 gap-1 px-2"
            onClick={openAll}
          >
            {allLabel}
            <ArrowRight className="fill-icon-secondary size-4" />
          </Button>
        ) : null}
      </div>

      {library.isLoading ? (
        <HomeworkLoadingState isMobile={isMobile} />
      ) : library.isError ? (
        <HomeworkErrorState onRetry={library.reload} />
      ) : visible.length === 0 ? (
        <div className="bg-background-surface flex min-h-[120px] flex-col justify-center gap-1 rounded-2xl px-4 py-5">
          <p className="text-text-primary m-0 text-sm font-medium">{emptyTitle}</p>
          <p className="text-text-secondary m-0 text-sm">{emptyDescription}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((item) => (
            <button
              key={`${item.assignmentId}-${item.studentId ?? 'self'}-${item.classroomId}`}
              type="button"
              className="bg-background-surface hover:bg-background-subtle flex w-full min-w-0 flex-col gap-1 rounded-2xl px-4 py-3 text-left"
              onClick={() => openItem(item)}
            >
              <div className="flex min-w-0 items-start justify-between gap-3">
                <p className="text-text-primary m-0 min-w-0 truncate text-sm font-medium">
                  {item.title.trim() || t('draftTitle')}
                </p>
                <WorkStatusBadge status={item.status} flags={item.flags} />
              </div>
              <MetaLine item={item} tutor={Boolean(isTutor)} />
            </button>
          ))}
        </div>
      )}

      {isMobile ? (
        <Button type="button" variant="secondary" className="h-9 w-fit" onClick={openAll}>
          {allLabel}
        </Button>
      ) : null}
    </section>
  );
};
