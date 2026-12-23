import { type ReactNode } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import { Copy, Edit, Settings, Trash } from '@xipkg/icons';
import {
  cardMenuDeleteItemClass,
  cardMenuItemClass,
  cardMenuSeparatorClass,
  cardMenuSurfaceClass,
} from 'common.ui';
import { useTranslation } from 'react-i18next';

type PersonalTaskMenuProps = {
  children: ReactNode;
  onEdit?: () => void;
  onEditTags: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

export const PersonalTaskMenu = ({
  children,
  onEdit,
  onEditTags,
  onDuplicate,
  onDelete,
}: PersonalTaskMenuProps) => {
  const { t } = useTranslation('mathBank');

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cardMenuSurfaceClass}>
        {onEdit ? (
          <DropdownMenuItem className={cardMenuItemClass} onClick={onEdit}>
            <Edit />
            {t('personal.menu.edit')}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem className={cardMenuItemClass} onClick={onEditTags}>
          <Settings />
          {t('personal.menu.editTags')}
        </DropdownMenuItem>
        <DropdownMenuItem className={cardMenuItemClass} onClick={onDuplicate}>
          <Copy />
          {t('personal.menu.duplicate')}
        </DropdownMenuItem>
        <DropdownMenuSeparator className={cardMenuSeparatorClass} />
        <DropdownMenuItem className={cardMenuDeleteItemClass} onClick={onDelete}>
          <Trash />
          {t('personal.menu.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
