import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { cn, useMediaQuery } from '@xipkg/utils';
import { ConfirmDialog, NotFoundPage } from 'common.ui';
import { useCurrentUser } from 'common.services';
import type { BankSubject } from 'features.bank';
import { useTranslation } from 'react-i18next';
import { DEFAULT_MATH_BANK_FILTERS, type MathBankFiltersT } from '../types';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useMathBankIndex } from '../hooks/useMathBankIndex';
import { useMathBankSurfaceAnalytics } from '../hooks/useMathBankSurfaceAnalytics';
import { useSyncLegacyMathBankFavorites } from '../hooks/useToggleMathBankFavorite';
import { usePersonalBankController } from '../personal/usePersonalBankController';
import { useMathBankUserStore } from '../store/useMathBankUserStore';
import { PersonalTaskViewModal } from '../personal/ui/PersonalTaskViewModal';
import { PersonalTasks } from '../personal/ui/PersonalTasks';
import { Header, type BankSection } from './Header';
import { MathBankErrorState } from './MathBankEmpty';
import { MathBankTasks } from './MathBankTasks';

export const MathBankPage = () => {
  const { t } = useTranslation('mathBank');
  const [section, setSection] = useState<BankSection>('mine');
  const [filters, setFilters] = useState<MathBankFiltersT>(DEFAULT_MATH_BANK_FILTERS);
  const personal = usePersonalBankController();
  const navigate = useNavigate();
  const openCreate = () => {
    void navigate({ to: '/bank/new' });
  };
  const openEdit = (task: { id: string }) => {
    personal.closeView();
    void navigate({ to: '/bank/$taskId/edit', params: { taskId: task.id } });
  };
  const parentRef = useRef<HTMLDivElement>(null);
  const isMobile = useMediaQuery('(max-width: 960px)');
  const debouncedSearch = useDebouncedValue(filters.search);
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const subject = useMathBankUserStore((state) => state.subject);
  const setSubject = useMathBankUserStore((state) => state.setSubject);
  const { search, catalog, examIndex, isLoading, isError } = useMathBankIndex(
    subject,
    Boolean(isTutor),
  );
  const appliedFilters = { ...filters, search: debouncedSearch };

  useMathBankSurfaceAnalytics(Boolean(isTutor), 'page', appliedFilters, subject);
  useSyncLegacyMathBankFavorites(Boolean(isTutor));

  useEffect(() => {
    parentRef.current?.scrollTo({ top: 0 });
  }, [section]);

  const handleSubjectChange = (next: BankSubject) => {
    if (next === subject) {
      return;
    }
    setSubject(next);
    setFilters(DEFAULT_MATH_BANK_FILTERS);
  };

  if (!isTutor) {
    return <NotFoundPage withLogo={false} />;
  }

  return (
    <div
      className={cn(
        'bg-background-page flex flex-col gap-8 p-5',
        isMobile ? 'h-full min-h-0 overflow-hidden pb-0' : 'h-screen',
      )}
    >
      <div className="flex w-full shrink-0 items-start justify-between sm:flex-row">
        <Header
          section={section}
          onSectionChange={setSection}
          onCreateTask={openCreate}
          subject={subject}
          filters={filters}
          catalog={catalog}
          examIndex={examIndex}
          isCatalogLoading={isLoading}
          onSubjectChange={handleSubjectChange}
          onFiltersChange={setFilters}
          onResetFilters={() => setFilters(DEFAULT_MATH_BANK_FILTERS)}
          personalFilters={personal.filters}
          personalTags={personal.tags}
          onPersonalFiltersChange={personal.setFilters}
          onResetPersonalFilters={personal.resetFilters}
        />
      </div>

      <div ref={parentRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {section === 'mine' ? (
          <PersonalTasks
            parentRef={parentRef}
            status={personal.status}
            tasks={personal.tasks}
            visible={personal.visible}
            tags={personal.tags}
            filters={personal.filters}
            onResetFilters={personal.resetFilters}
            onCreate={openCreate}
            onOpen={personal.openView}
            onEdit={openEdit}
            onDuplicate={(task) => void personal.duplicate(task)}
            onDelete={personal.requestDelete}
            onToggleFavorite={(task) => void personal.toggleFavorite(task)}
            onTagsChange={(task, tagIds) => void personal.setTaskTags(task, tagIds)}
            onCreateTag={personal.createTag}
          />
        ) : isError ? (
          <MathBankErrorState />
        ) : (
          <MathBankTasks
            parentRef={parentRef}
            subject={subject}
            filters={appliedFilters}
            search={search}
            isLoading={isLoading}
            onResetFilters={() => setFilters(DEFAULT_MATH_BANK_FILTERS)}
          />
        )}
      </div>
      <PersonalTaskViewModal
        task={personal.viewing}
        tags={personal.tags}
        onOpenChange={(open) => {
          if (!open) {
            personal.closeView();
          }
        }}
        onEdit={openEdit}
        onDuplicate={(task) => void personal.duplicate(task)}
        onDelete={personal.requestDelete}
        onToggleFavorite={(task) => void personal.toggleFavorite(task)}
      />
      <ConfirmDialog
        open={Boolean(personal.deleting)}
        onOpenChange={(open) => {
          if (!open) {
            personal.cancelDelete();
          }
        }}
        title={t('personal.delete.title')}
        description={t('personal.delete.description', { title: personal.deleting?.title ?? '' })}
        confirmLabel={t('personal.delete.confirm')}
        cancelLabel={t('personal.form.cancel')}
        onConfirm={() => void personal.confirmDelete()}
      />
    </div>
  );
};
