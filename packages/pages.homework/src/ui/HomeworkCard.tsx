import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { TaskFile } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { TAG_ASSIGN_MAX_COUNT, useTagsByIds } from 'common.services';
import { cardTypeIconBoxClass, TagChips } from 'common.ui';
import { AssignGenericTagsPopover } from 'features.tags';
import type { HomeworkItem } from '../types';
import type { HomeworkActions } from './actions';
import { ClampText } from './ClampText';
import { HomeworkActionsMenu } from './HomeworkActionsMenu';

type HomeworkCardProps = {
  item: HomeworkItem;
  actions: HomeworkActions;
  className?: string;
};

export const HomeworkCard = ({ item, actions, className }: HomeworkCardProps) => {
  const { t } = useTranslation('homework');
  const [tagsOpen, setTagsOpen] = useState(false);
  const tagIds = item.tagIds ?? [];
  const { tags } = useTagsByIds(tagIds);
  const answerCount = item.content.questions.length;
  const minutes = item.content.estimatedMinutes;

  return (
    <div
      className={cn(
        'bg-background-surface flex h-full min-h-44 w-full min-w-0 flex-col rounded-2xl p-5',
        className,
      )}
    >
      <div className="flex w-full min-w-0 items-center gap-2">
        <div className={cardTypeIconBoxClass}>
          <TaskFile />
        </div>
        <div className="min-w-0 flex-1">
          <TagChips tags={tags} className="mt-0" />
        </div>
        <AssignGenericTagsPopover
          tagIds={tagIds}
          tags={tags}
          maxCount={TAG_ASSIGN_MAX_COUNT}
          open={tagsOpen}
          onOpenChange={setTagsOpen}
          onChange={(nextIds) => actions.setTags(item.id, nextIds)}
          labels={{
            title: t('tags.title'),
            searchPlaceholder: t('tags.search'),
            loading: t('tags.loading'),
            none: t('tags.none'),
            empty: t('tags.empty'),
            manage: t('tags.manage'),
          }}
        >
          <HomeworkActionsMenu
            item={item}
            actions={actions}
            onEditTags={() => {
              window.setTimeout(() => setTagsOpen(true), 0);
            }}
          />
        </AssignGenericTagsPopover>
      </div>

      <button
        type="button"
        className="text-text-primary mt-4 min-w-0 border-0 bg-transparent p-0 text-left shadow-none hover:underline"
        onClick={() => actions.edit(item.id)}
      >
        <ClampText
          text={item.title.trim() || t('draftTitle')}
          lines={2}
          className="text-base leading-5 font-medium"
        />
      </button>

      <div className="mt-2 flex items-center gap-3">
        <p className="text-text-secondary m-0 text-xs leading-4">
          {t('meta.answers', { count: answerCount })}
        </p>
        {minutes ? (
          <p className="text-text-secondary m-0 ml-auto text-xs leading-4">
            {t('meta.timeLimit', { count: minutes })}
          </p>
        ) : null}
      </div>

      <Button
        type="button"
        variant="secondary"
        className="mt-auto h-9 w-full"
        onClick={() => actions.useTemplate(item)}
        data-umami-event="homework-use-template"
      >
        {t('actions.useTemplate')}
      </Button>
    </div>
  );
};
