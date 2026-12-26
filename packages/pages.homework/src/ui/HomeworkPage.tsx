import { useEffect, useMemo, useState } from 'react';
import { Assign } from './Assign';
import { Results } from './Results';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { TooltipProvider } from '@xipkg/tooltip';
import { cn, useMediaQuery } from '@xipkg/utils';
import { ConfirmDialog, NotFoundPage, useAppTimeZone } from 'common.ui';
import { useCurrentUser } from 'common.services';
import { useHomeworkLibrary } from '../hooks/useHomeworkLibrary';
import { buildReviewQueue } from '../model';
import { resolveHomeworkStudentId, studentAssignments } from '../scope';
import { isHomeworkTab, type HomeworkItem, type HomeworkTab } from '../types';
import type { HomeworkActions } from './actions';
import { AssignmentsTable } from './AssignmentsTable';
import { Header } from './Header';
import { HomeworkErrorState, HomeworkLoadingState } from './HomeworkStates';
import { ReviewTable } from './ReviewTable';
import { TemplatesSection } from './TemplatesSection';

const getTabFromUrl = (): HomeworkTab => {
  if (typeof window === 'undefined') return 'all';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'active') return 'all';
  return tab && isHomeworkTab(tab) ? tab : 'all';
};

const replaceTab = (tab: HomeworkTab) => {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.set('tab', tab);
  window.history.replaceState({}, '', url);
};

export const HomeworkPage = () => {
  const { t } = useTranslation('homework');
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const isStudent = user?.default_layout === 'student';
  const isMobile = useMediaQuery('(max-width: 960px)');
  useAppTimeZone();
  const [activeTab, setActiveTab] = useState<HomeworkTab>(() => getTabFromUrl());
  const [pendingDelete, setPendingDelete] = useState<HomeworkItem | null>(null);
  const library = useHomeworkLibrary();
  const reviewCount = useMemo(() => buildReviewQueue(library.items).length, [library.items]);
  const studentId = user ? resolveHomeworkStudentId(library.items, user) : '';
  const studentItems = useMemo(
    () => (isStudent ? studentAssignments(library.items, studentId) : []),
    [isStudent, library.items, studentId],
  );

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'active') {
      replaceTab('all');
    }
    const params = new URLSearchParams(window.location.search);
    const assignment = params.get('assignment')?.replace(/^"|"$/g, '');
    const attempt = params.get('attempt')?.replace(/^"|"$/g, '') || undefined;
    if (assignment && user) {
      if (isTutor) {
        navigate({
          to: '/homework/$homeworkId',
          params: { homeworkId: assignment },
          search: {
            mode: 'review',
            ...(attempt ? { attempt } : {}),
          },
        });
      } else {
        setDialog({ type: 'results', id: assignment, attempt });
      }
    }
    const syncFromUrl = () => setActiveTab(getTabFromUrl());
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [isTutor, navigate, user]);

  const openEditor = (id: string) => {
    navigate({
      to: '/homework/$homeworkId',
      params: { homeworkId: id },
    });
  };

  const [dialog, setDialog] = useState<{
    id: string;
    type: 'assign' | 'results';
    attempt?: string;
  } | null>(null);
  const selected = library.items.find((i) => i.id === dialog?.id);
  const close = () => setDialog(null);
  const run = (fn: () => void) => {
    try {
      fn();
    } catch {
      toast.error(t('flow.saveError'));
    }
  };
  const create = () => run(() => openEditor(library.createAssignment('', '')));
  const actions: HomeworkActions = {
    edit: openEditor,
    duplicate: (id) =>
      run(() => {
        library.duplicateItem(id);
        toast(t('toast.duplicated'));
      }),
    archive: (id) =>
      run(() => {
        library.archiveItem(id);
        toast(t('toast.archived'));
      }),
    restore: (id) =>
      run(() => {
        library.restoreItem(id);
        toast(t('toast.restored'));
      }),
    remove: setPendingDelete,
    saveAsTemplate: (id) =>
      run(() => {
        if (library.saveAsTemplate(id)) toast(t('toast.savedAsTemplate'));
      }),
    setTags: (id, tagIds) => library.setTags(id, tagIds),
    assign: (id) => setDialog({ type: 'assign', id }),
    results: (id, attempt) =>
      navigate({
        to: '/homework/$homeworkId',
        params: { homeworkId: id },
        search: {
          mode: 'review',
          ...(attempt ? { attempt } : {}),
        },
      }),
    createTemplate: () =>
      run(() =>
        openEditor(library.createAssignment(t('flow.newTemplate'), '', undefined, 'template')),
      ),
    useTemplate: (item) =>
      run(() => openEditor(library.createAssignment(item.title, item.description, item))),
  };

  if (!isTutor && !isStudent) {
    return <NotFoundPage withLogo={false} />;
  }

  if (isStudent) {
    return (
      <TooltipProvider delayDuration={300}>
        <div
          className={cn(
            'bg-background-page flex flex-col gap-6 p-5',
            isMobile ? 'h-full min-h-0 overflow-hidden pb-0' : 'h-screen',
          )}
        >
          <h1 className="text-text-primary m-0 text-2xl font-semibold">{t('title')}</h1>
          <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', isMobile && 'pb-4')}>
            {library.isLoading ? (
              <HomeworkLoadingState isMobile={isMobile} />
            ) : library.isError ? (
              <HomeworkErrorState onRetry={library.reload} />
            ) : (
              <AssignmentsTable
                items={studentItems}
                archived={false}
                actions={actions}
                onCreate={() => undefined}
                scope={{ studentIds: [studentId] }}
                viewer="student"
                hideClassroomFilter
                emptyTitle={t('empty.studentTitle')}
                emptyDescription={t('empty.studentDescription')}
              />
            )}
          </div>
        </div>
        {selected && dialog?.type === 'results' && (
          <Results
            item={selected}
            initial={dialog.attempt}
            change={library.change}
            close={close}
            studentMode
            studentId={studentId}
          />
        )}
      </TooltipProvider>
    );
  }

  const deleteIsTemplate = pendingDelete?.kind === 'template';

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          'bg-background-page flex flex-col gap-6 p-5',
          isMobile ? 'h-full min-h-0 overflow-hidden pb-0' : 'h-screen',
        )}
      >
        <div className="flex w-full shrink-0 items-start justify-between">
          <Header
            activeTab={activeTab}
            reviewCount={reviewCount}
            onTabChange={(tabId) => {
              if (!isHomeworkTab(tabId)) return;
              replaceTab(tabId);
              setActiveTab(tabId);
            }}
            onCreate={create}
          />
        </div>

        <div className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', isMobile && 'pb-4')}>
          {library.isLoading ? (
            <HomeworkLoadingState isMobile={isMobile} />
          ) : library.isError ? (
            <HomeworkErrorState onRetry={library.reload} />
          ) : activeTab === 'templates' ? (
            <TemplatesSection items={library.items} actions={actions} />
          ) : activeTab === 'review' ? (
            <ReviewTable items={library.items} actions={actions} />
          ) : (
            <AssignmentsTable
              key={activeTab}
              items={library.items}
              archived={activeTab === 'archive'}
              actions={actions}
              onCreate={create}
            />
          )}
        </div>
      </div>

      {selected && dialog?.type === 'assign' && (
        <Assign
          item={selected}
          change={library.change}
          close={close}
          edit={() => openEditor(selected.id)}
        />
      )}
      {selected && dialog?.type === 'results' && (
        <Results item={selected} initial={dialog.attempt} change={library.change} close={close} />
      )}
      <ConfirmDialog
        open={pendingDelete != null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t(deleteIsTemplate ? 'delete.templateTitle' : 'delete.assignmentTitle')}
        description={t(
          deleteIsTemplate ? 'delete.templateDescription' : 'delete.assignmentDescription',
        )}
        confirmLabel={t('delete.confirm')}
        cancelLabel={t('delete.cancel')}
        onConfirm={() => {
          if (!pendingDelete) return;
          const template = pendingDelete.kind === 'template';
          try {
            library.deleteItem(pendingDelete.id);
          } catch {
            toast.error(t('flow.saveError'));
            return;
          }
          setPendingDelete(null);
          toast(t(template ? 'toast.templateDeleted' : 'toast.deleted'));
        }}
      />
    </TooltipProvider>
  );
};
