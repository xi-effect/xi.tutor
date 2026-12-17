import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { Button } from '@xipkg/button';
import {
  Copy,
  Edit,
  Eyeon,
  FilePlus,
  Flag,
  Folder,
  MoreVert,
  Trash,
  Undo,
  UserPlus,
} from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import {
  cardMenuButtonClass,
  cardMenuDeleteItemClass,
  cardMenuIconClass,
  cardMenuItemClass,
  cardMenuSeparatorClass,
  cardMenuSurfaceClass,
} from 'common.ui';
import { getMenuMode } from '../model';
import type { HomeworkItem } from '../types';
import type { HomeworkActions } from './actions';

type IconComponent = (props: { className?: string }) => ReactNode;

type MenuEntry = {
  key: string;
  label: string;
  icon: IconComponent;
  onSelect: () => void;
  umami: string;
  danger?: boolean;
};

type HomeworkActionsMenuProps = {
  item: HomeworkItem;
  actions: HomeworkActions;
  onEditTags?: () => void;
};

export const HomeworkActionsMenu = ({ item, actions, onEditTags }: HomeworkActionsMenuProps) => {
  const { t } = useTranslation('homework');
  const mode = getMenuMode(item);

  const edit: MenuEntry = {
    key: 'edit',
    label: t('menu.edit'),
    icon: Edit,
    onSelect: () => actions.edit(item.id),
    umami: 'homework-edit',
  };
  const view: MenuEntry = {
    key: 'view',
    label: t('menu.view'),
    icon: Eyeon,
    onSelect: () => actions.edit(item.id),
    umami: 'homework-view',
  };
  const assign: MenuEntry = {
    key: 'assign',
    label: t(mode === 'draft' ? 'menu.assign' : 'flow.manage'),
    icon: UserPlus,
    onSelect: () => actions.assign(item.id),
    umami: 'homework-assign',
  };
  const duplicate: MenuEntry = {
    key: 'duplicate',
    label: t('menu.duplicate'),
    icon: Copy,
    onSelect: () => actions.duplicate(item.id),
    umami: 'homework-duplicate',
  };
  const editTags: MenuEntry | null = onEditTags
    ? {
        key: 'tags',
        label: t('menu.editTags'),
        icon: Flag,
        onSelect: onEditTags,
        umami: 'homework-edit-tags',
      }
    : null;
  const saveAsTemplate: MenuEntry = {
    key: 'save-template',
    label: t('menu.saveAsTemplate'),
    icon: FilePlus,
    onSelect: () => actions.saveAsTemplate(item.id),
    umami: 'homework-save-template',
  };
  const archive: MenuEntry = {
    key: 'archive',
    label: t('menu.archive'),
    icon: Folder,
    onSelect: () => actions.archive(item.id),
    umami: 'homework-archive',
  };
  const restore: MenuEntry = {
    key: 'restore',
    label: t('menu.restore'),
    icon: Undo,
    onSelect: () => actions.restore(item.id),
    umami: 'homework-restore',
  };
  const remove: MenuEntry = {
    key: 'delete',
    label: t('menu.delete'),
    icon: Trash,
    onSelect: () => actions.remove(item),
    umami: 'homework-delete',
    danger: true,
  };

  const items: MenuEntry[] =
    mode === 'template'
      ? [edit, ...(editTags ? [editTags] : []), duplicate]
      : mode === 'archived'
        ? [view, restore, duplicate]
        : mode === 'draft'
          ? [edit, assign, duplicate, saveAsTemplate]
          : mode === 'locked'
            ? [view, assign, duplicate, saveAsTemplate]
            : [edit, assign, duplicate, saveAsTemplate];

  if (item.targets.length || item.attempts.length)
    items.splice(1, 0, {
      key: 'results',
      label: t('flow.results'),
      icon: FilePlus,
      onSelect: () => actions.results(item.id),
      umami: 'homework-results',
    });
  const trailing =
    mode === 'archived' || mode === 'draft' || mode === 'template' ? remove : archive;

  const renderItem = (entry: MenuEntry) => {
    const Icon = entry.icon;
    return (
      <DropdownMenuItem
        key={entry.key}
        className={entry.danger ? cardMenuDeleteItemClass : cardMenuItemClass}
        onSelect={() => {
          window.setTimeout(entry.onSelect, 0);
        }}
        data-umami-event={entry.umami}
      >
        <Icon />
        {entry.label}
      </DropdownMenuItem>
    );
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="none"
          size="icon"
          aria-label={t('columns.actions')}
          className={cardMenuButtonClass}
          data-umami-event="homework-actions-menu-open"
          onClick={(event) => event.stopPropagation()}
        >
          <MoreVert className={cardMenuIconClass} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className={cn(cardMenuSurfaceClass, 'text-text-primary w-72')}
        onClick={(event) => event.stopPropagation()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {items.map(renderItem)}
        <DropdownMenuSeparator className={cardMenuSeparatorClass} />
        {renderItem(trailing)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
