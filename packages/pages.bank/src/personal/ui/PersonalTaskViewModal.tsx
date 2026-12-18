import { Button } from '@xipkg/button';
import { BookOpened, Check, Close, Copy, Edit, Hint, Trash } from '@xipkg/icons';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@xipkg/tooltip';
import { cn } from '@xipkg/utils';
import type { TagSchema } from 'common.api';
import {
  TagChips,
  modalBodyClass,
  modalCloseIconClass,
  modalContentClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TaskAccordion } from '../../ui/TaskAccordion';
import { FavoriteHeart } from '../../ui/FavoriteHeart';
import { isDocumentEmpty } from '../model/document';
import { isAnswerSectionFilled, isChoiceAnswer } from '../model/draft';
import type { PersonalTask } from '../model/types';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalRichEditor } from './PersonalRichEditor';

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
  const [sections, setSections] = useState({ answer: false, solution: false, hints: false });

  useEffect(() => {
    setSections({ answer: false, solution: false, hints: false });
  }, [task?.id]);
  const taskTags = tags.filter((tag) => task?.tagIds.includes(tag.id));
  const showAnswer = task ? isAnswerSectionFilled(task) : false;
  const showSolution = task ? !isDocumentEmpty(task.solution) : false;
  const showHints = task ? !isDocumentEmpty(task.hints) : false;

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

          {task ? (
            <div key={task.id} className="flex flex-col gap-4">
              {taskTags.length > 0 ? <TagChips tags={taskTags} /> : null}
              {task.answerKind !== 'unset' ? (
                <p className="text-s-base text-text-secondary">
                  {t(`personal.answerKind.${task.answerKind}`)}
                  {task.checkMode !== 'unset'
                    ? ` · ${t(`personal.check.${task.checkMode}`)}`
                    : null}
                </p>
              ) : null}
              {!isDocumentEmpty(task.statement) ? (
                <PersonalRichEditor initialValue={task.statement} editable={false} />
              ) : null}
              <PersonalAttachments files={task.statementFiles} readOnly />

              {showAnswer ? (
                <TaskAccordion
                  title={t('task.answer')}
                  icon={Check}
                  open={sections.answer}
                  onToggle={() =>
                    setSections((current) => ({ ...current, answer: !current.answer }))
                  }
                >
                  <AnswerBody task={task} />
                </TaskAccordion>
              ) : null}
              {showSolution ? (
                <TaskAccordion
                  title={t('task.solution')}
                  icon={BookOpened}
                  open={sections.solution}
                  onToggle={() =>
                    setSections((current) => ({ ...current, solution: !current.solution }))
                  }
                >
                  <PersonalRichEditor initialValue={task.solution} editable={false} />
                </TaskAccordion>
              ) : null}
              {showHints ? (
                <TaskAccordion
                  title={t('task.hints')}
                  icon={Hint}
                  open={sections.hints}
                  onToggle={() => setSections((current) => ({ ...current, hints: !current.hints }))}
                >
                  <PersonalRichEditor initialValue={task.hints} editable={false} />
                </TaskAccordion>
              ) : null}
            </div>
          ) : null}
        </div>
      </ModalContent>
    </Modal>
  );
};

const AnswerBody = ({ task }: { task: PersonalTask }) => {
  const { t } = useTranslation('mathBank');
  return (
    <div className="flex flex-col gap-3">
      {task.answerKind === 'text' && task.shortAnswer.trim() ? (
        <p className="text-m-base text-text-primary">{task.shortAnswer}</p>
      ) : null}
      {isChoiceAnswer(task.answerKind) ? (
        <ul className="flex flex-col gap-2">
          {task.choices
            .filter((choice) => choice.text.trim())
            .map((choice) => (
              <li key={choice.id} className="text-s-base text-text-primary flex items-start gap-2">
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
                  {choice.correct ? <Check className="fill-icon-brand size-4" /> : null}
                </span>
                <span>{choice.text}</span>
              </li>
            ))}
        </ul>
      ) : null}
      {task.answerKind === 'dropdown' ? (
        <p className="text-xs-base text-text-secondary">{t('personal.form.dropdownHint')}</p>
      ) : null}
      {!isDocumentEmpty(task.answer) &&
      task.answerKind !== 'text' &&
      !isChoiceAnswer(task.answerKind) ? (
        <PersonalRichEditor initialValue={task.answer} editable={false} />
      ) : null}
      <PersonalAttachments files={task.answerFiles} readOnly />
    </div>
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
