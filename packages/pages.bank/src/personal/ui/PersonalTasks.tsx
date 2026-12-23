import { useState, type RefObject } from 'react';
import { Button } from '@xipkg/button';
import { GridVirtualizer } from '@xipkg/gridvirtualizer';
import { Plus } from '@xipkg/icons';
import { useMediaQuery } from '@xipkg/utils';
import type { TagColor, TagSchema } from 'common.api';
import {
  EmptyMaterialsFull,
  PageEmptyState,
  pageEmptyActionButtonClass,
  pageEmptyIllustrationClass,
} from 'common.ui';
import { useTranslation } from 'react-i18next';
import { MathBankEmpty, MathBankErrorState } from 'modules.bank';
import { MathBankSkeleton } from '../../ui/MathBankSkeleton';
import { hasActivePersonalFilters, hasOnlyFavoritesFilter } from '../model/filter';
import type {
  PersonalBankStatus,
  PersonalTagCreateResult,
  PersonalTask,
  PersonalTaskFilters,
} from '../model/types';
import { PersonalTaskCard } from './PersonalTaskCard';

type PersonalTasksProps = {
  parentRef: RefObject<HTMLDivElement | null>;
  status: PersonalBankStatus;
  tasks: PersonalTask[];
  visible: PersonalTask[];
  tags: TagSchema[];
  filters: PersonalTaskFilters;
  onResetFilters: () => void;
  onCreate: () => void;
  onOpen: (task: PersonalTask) => void;
  onEdit: (task: PersonalTask) => void;
  onDuplicate: (task: PersonalTask) => void;
  onDelete: (task: PersonalTask) => void;
  onToggleFavorite: (task: PersonalTask) => void;
  onTagsChange: (task: PersonalTask, tagIds: number[]) => void;
  onCreateTag: (name: string, color: TagColor) => Promise<PersonalTagCreateResult>;
};

export const PersonalTasks = ({
  parentRef,
  status,
  tasks,
  visible,
  tags,
  filters,
  onResetFilters,
  onCreate,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleFavorite,
  onTagsChange,
  onCreateTag,
}: PersonalTasksProps) => {
  const { t } = useTranslation('mathBank');
  const [tagsTaskId, setTagsTaskId] = useState<string | null>(null);
  const isMobile = useMediaQuery('(max-width: 960px)');

  if (status === 'loading') {
    return <MathBankSkeleton />;
  }
  if (status === 'error') {
    return <MathBankErrorState />;
  }
  if (tasks.length === 0) {
    return (
      <PageEmptyState
        title={t('personal.empty.title')}
        description={t('personal.empty.description')}
        actions={
          <Button
            type="button"
            variant="none"
            className={pageEmptyActionButtonClass}
            onClick={onCreate}
          >
            <Plus className="fill-icon-primary mr-1 size-4" />
            {t('personal.create')}
          </Button>
        }
        illustration={<EmptyMaterialsFull className={pageEmptyIllustrationClass} />}
      />
    );
  }
  if (visible.length === 0 && hasOnlyFavoritesFilter(filters)) {
    return (
      <PageEmptyState
        title={t('personal.empty.favoritesTitle')}
        description={t('personal.empty.favoritesDescription')}
        actions={
          <Button
            type="button"
            variant="none"
            className={pageEmptyActionButtonClass}
            onClick={onResetFilters}
          >
            {t('filters.resetAll')}
          </Button>
        }
        illustration={<EmptyMaterialsFull className={pageEmptyIllustrationClass} />}
      />
    );
  }
  if (visible.length === 0 && hasActivePersonalFilters(filters)) {
    return <MathBankEmpty onReset={onResetFilters} />;
  }

  return (
    <GridVirtualizer
      parentRef={parentRef}
      items={visible}
      defaultRowHeight={208}
      minItemWidth={300}
      gap={20}
      maxColumns={4}
      isSingleColumn={isMobile}
      renderItem={(task) => (
        <PersonalTaskCard
          task={task}
          tags={tags}
          onOpen={onOpen}
          onToggleFavorite={onToggleFavorite}
          onEdit={onEdit}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onTagsChange={onTagsChange}
          onCreateTag={onCreateTag}
          tagsOpen={tagsTaskId === task.id}
          onTagsOpenChange={(open) => setTagsTaskId(open ? task.id : null)}
        />
      )}
    />
  );
};
