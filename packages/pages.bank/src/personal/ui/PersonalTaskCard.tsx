import { useMemo } from 'react';
import { Button } from '@xipkg/button';
import { MoreVert, Task } from '@xipkg/icons';
import {
  TagChips,
  cardMaterialMenuButtonClass,
  cardMenuIconClass,
  cardTypeIconBoxClass,
} from 'common.ui';
import type { TagColor, TagSchema } from 'common.api';
import { useTranslation } from 'react-i18next';
import { FavoriteHeart } from 'modules.bank';
import { isDocumentEmpty } from '../model/document';
import type { PersonalTagCreateResult, PersonalTask } from '../model/types';
import { PersonalStatementPreview } from './PersonalStatementPreview';
import { PersonalTagField } from './PersonalTagField';
import { PersonalTaskIcon } from './PersonalTaskIcon';
import { PersonalTaskMenu } from './PersonalTaskMenu';

type PersonalTaskCardProps = {
  task: PersonalTask;
  tags: TagSchema[];
  onOpen: (task: PersonalTask) => void;
  onToggleFavorite: (task: PersonalTask) => void;
  onEdit: (task: PersonalTask) => void;
  onDuplicate: (task: PersonalTask) => void;
  onDelete: (task: PersonalTask) => void;
  onTagsChange: (task: PersonalTask, tagIds: number[]) => void;
  onCreateTag: (name: string, color: TagColor) => Promise<PersonalTagCreateResult>;
  tagsOpen: boolean;
  onTagsOpenChange: (open: boolean) => void;
};

const stop = (event: { stopPropagation: () => void }) => {
  event.stopPropagation();
};

export const PersonalTaskCard = ({
  task,
  tags,
  onOpen,
  onToggleFavorite,
  onEdit,
  onDuplicate,
  onDelete,
  onTagsChange,
  onCreateTag,
  tagsOpen,
  onTagsOpenChange,
}: PersonalTaskCardProps) => {
  const { t } = useTranslation('mathBank');
  const hasStatement = !isDocumentEmpty(task.statement);
  const selectedTags = useMemo(
    () => tags.filter((tag) => task.tagIds.includes(tag.id)),
    [tags, task.tagIds],
  );

  return (
    <div
      role="button"
      tabIndex={0}
      className="group bg-background-surface relative flex h-52 min-h-52 w-full min-w-0 shrink-0 cursor-pointer flex-col overflow-hidden rounded-2xl p-5"
      onClick={(event) => {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest('button, a, input')) {
          return;
        }
        onOpen(task);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(task);
        }
      }}
    >
      <div className="flex w-full min-w-0 shrink-0 items-center gap-2">
        <div className={cardTypeIconBoxClass}>
          {task.icon ? (
            <PersonalTaskIcon icon={task.icon} size="card" />
          ) : (
            <Task className="fill-icon-primary size-5" />
          )}
        </div>
        <p
          className="text-s-base text-text-primary min-w-0 flex-1 truncate font-medium"
          title={task.title}
        >
          {task.title}
        </p>
        <Button
          type="button"
          variant="none"
          size="icon"
          className="hover:bg-background-subtle size-9 shrink-0 rounded-lg p-0"
          aria-label={task.favorite ? t('card.favoriteRemove') : t('card.favoriteAdd')}
          onClick={(event) => {
            stop(event);
            onToggleFavorite(task);
          }}
        >
          <FavoriteHeart active={task.favorite} className="size-5" />
        </Button>
        <div onClick={stop} onKeyDown={stop}>
          <PersonalTagField
            open={tagsOpen}
            onOpenChange={onTagsOpenChange}
            tags={tags}
            tagIds={task.tagIds}
            onChange={(tagIds) => onTagsChange(task, tagIds)}
            onCreate={onCreateTag}
          >
            <PersonalTaskMenu
              onEdit={() => onEdit(task)}
              onEditTags={() => onTagsOpenChange(true)}
              onDuplicate={() => onDuplicate(task)}
              onDelete={() => onDelete(task)}
            >
              <Button
                type="button"
                variant="none"
                size="icon"
                className={cardMaterialMenuButtonClass}
                aria-label={t('personal.menu.open')}
              >
                <MoreVert className={cardMenuIconClass} />
              </Button>
            </PersonalTaskMenu>
          </PersonalTagField>
        </div>
      </div>

      <div className="text-s-base text-text-primary mt-3 line-clamp-3 min-h-0 flex-1 leading-5">
        {hasStatement ? <PersonalStatementPreview document={task.statement} /> : null}
      </div>

      {selectedTags.length > 0 ? (
        <div className="mt-3 w-full min-w-0 shrink-0">
          <TagChips tags={selectedTags} className="mt-0" />
        </div>
      ) : null}
    </div>
  );
};
