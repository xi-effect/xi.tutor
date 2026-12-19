import { Button } from '@xipkg/button';
import { Close, Copy, Edit, Trash } from '@xipkg/icons';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@xipkg/tooltip';
import { cn } from '@xipkg/utils';
import type { TagSchema } from 'common.api';
import {
  modalBodyClass,
  modalCloseIconClass,
  modalContentClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FavoriteHeart } from '../../ui/FavoriteHeart';
import type { PersonalTask } from '../model/types';
import { PersonalTaskPreview } from './PersonalTaskPreview';

type PersonalTaskViewModalProps = {
  task: PersonalTask | null;
  tags: TagSchema[];
  onOpenChange: (open: boolean) => void;
  onEdit: (task: PersonalTask) => void;
  onDuplicate: (task: PersonalTask) => void;
  onDelete: (task: PersonalTask) => void;
  onToggleFavorite: (task: PersonalTask) => void;
};

const headerIconButtonClass = cn(
  'group flex size-8 shrink-0 items-center justify-center rounded-lg p-0',
  'hover:bg-background-subtle focus:bg-background-subtle',
);

export const PersonalTaskViewModal = ({
  task,
  tags,
  onOpenChange,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleFavorite,
}: PersonalTaskViewModalProps) => {
  const { t } = useTranslation('mathBank');

  return (
    <Modal open={Boolean(task)} onOpenChange={onOpenChange}>
      <ModalContent
        className={cn(
          modalContentClass,
          'max-h-[90dvh] w-[min(800px,calc(100vw-32px))] max-w-[800px] overflow-y-auto',
        )}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className={modalBodyClass}>
          <div className={modalHeaderRowClass}>
            <ModalTitle className={cn(modalTitleClass, 'truncate')} title={task?.title}>
              {task?.title}
            </ModalTitle>
            {task ? (
              <TooltipProvider delayDuration={300}>
                <div className="flex shrink-0 items-center gap-1.5">
                  <HeaderIconButton tooltip={t('personal.menu.edit')} onClick={() => onEdit(task)}>
                    <Edit className="fill-icon-secondary size-5" />
                  </HeaderIconButton>
                  <HeaderIconButton
                    tooltip={t('personal.menu.duplicate')}
                    onClick={() => onDuplicate(task)}
                  >
                    <Copy className="fill-icon-secondary size-5" />
                  </HeaderIconButton>
                  <HeaderIconButton
                    tooltip={t('personal.menu.delete')}
                    onClick={() => onDelete(task)}
                  >
                    <Trash className="fill-icon-danger size-5" />
                  </HeaderIconButton>
                  <HeaderIconButton
                    tooltip={task.favorite ? t('card.favoriteRemove') : t('card.favoriteAdd')}
                    onClick={() => onToggleFavorite(task)}
                  >
                    <FavoriteHeart active={task.favorite} className="size-5" />
                  </HeaderIconButton>
                  <HeaderIconButton tooltip={t('task.close')} onClick={() => onOpenChange(false)}>
                    <Close className={modalCloseIconClass} />
                  </HeaderIconButton>
                </div>
              </TooltipProvider>
            ) : null}
          </div>

          {task ? <PersonalTaskPreview key={task.id} task={task} tags={tags} /> : null}
        </div>
      </ModalContent>
    </Modal>
  );
};

const HeaderIconButton = ({
  tooltip,
  onClick,
  children,
}: {
  tooltip: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        type="button"
        variant="none"
        size="icon"
        className={headerIconButtonClass}
        aria-label={tooltip}
        onClick={onClick}
      >
        {children}
      </Button>
    </TooltipTrigger>
    <TooltipContent side="bottom" className="z-[200]">
      {tooltip}
    </TooltipContent>
  </Tooltip>
);
