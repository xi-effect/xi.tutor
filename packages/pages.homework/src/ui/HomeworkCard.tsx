import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { File } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { cardTypeIconBoxClass } from 'common.ui';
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
  const answerCount = item.content.questions.length;
  const minutes = item.content.estimatedMinutes;

  return (
    <div
      className={cn(
        'bg-background-surface flex h-full min-h-44 w-full min-w-0 flex-col rounded-2xl p-5 shadow-[0px_2px_8px_0px_rgba(0,0,0,0.08)]',
        className,
      )}
    >
      <div className="flex w-full min-w-0 items-start justify-between gap-2">
        <div className={cardTypeIconBoxClass}>
          <File />
        </div>
        <HomeworkActionsMenu item={item} actions={actions} />
      </div>

      <button className="text-left hover:underline" onClick={() => actions.edit(item.id)}>
        <ClampText
          text={item.title}
          lines={2}
          className="text-text-primary mt-4 text-base leading-5 font-medium"
        />
      </button>
      <div className="mt-2 flex flex-col gap-0.5">
        <p className="text-text-secondary m-0 text-xs leading-4">
          {t('meta.answers', { count: answerCount })}
        </p>
        {minutes ? (
          <p className="text-text-secondary m-0 text-xs leading-4">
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
