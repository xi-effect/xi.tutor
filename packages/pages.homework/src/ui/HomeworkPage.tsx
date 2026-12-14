import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { TooltipProvider } from '@xipkg/tooltip';
import { cn, useMediaQuery } from '@xipkg/utils';
import { ConfirmDialog, NotFoundPage, useAppTimeZone } from 'common.ui';
import { useCurrentUser } from 'common.services';
import { useHomeworkLibrary } from '../hooks/useHomeworkLibrary';
import { buildReviewQueue } from '../model';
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
  const isMobile = useMediaQuery('(max-width: 960px)');
  useAppTimeZone();
  const [activeTab, setActiveTab] = useState<HomeworkTab>(() => getTabFromUrl());
  const [pendingDelete, setPendingDelete] = useState<HomeworkItem | null>(null);
  const library = useHomeworkLibrary();
  const reviewCount = useMemo(() => buildReviewQueue(library.items).length, [library.items]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'active') {
      replaceTab('all');
    }
    const syncFromUrl = () => setActiveTab(getTabFromUrl());
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const openEditor = (id: string) => {
    navigate({
      to: '/homework/$homeworkId',
      params: { homeworkId: id },
    });
  };

  const actions: HomeworkActions = {
    edit: openEditor,
    duplicate: (id) => {
      library.duplicateItem(id);
      toast(t('toast.duplicated'));
    },
    archive: (id) => {
      library.archiveItem(id);
      toast(t('toast.archived'));
    },
    restore: (id) => {
      library.restoreItem(id);
      toast(t('toast.restored'));
    },
    remove: setPendingDelete,
    saveAsTemplate: (id) => {
      if (library.saveAsTemplate(id)) toast(t('toast.savedAsTemplate'));
    },
    unavailable: () => toast(t('toast.notAvailable')),
  };

  if (!isTutor) {
    return <NotFoundPage withLogo={false} />;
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
            onCreate={() => openEditor(library.createAssignment(t('draftTitle'), ''))}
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
              items={library.items}
              archived={activeTab === 'archive'}
              actions={actions}
              onCreate={() => openEditor(library.createAssignment(t('draftTitle'), ''))}
            />
          )}
        </div>
      </div>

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
          library.deleteItem(pendingDelete.id);
          setPendingDelete(null);
          toast(t(template ? 'toast.templateDeleted' : 'toast.deleted'));
        }}
      />
    </TooltipProvider>
  );
};
