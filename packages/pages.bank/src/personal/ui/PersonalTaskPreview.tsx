import { BookOpened, Check, Hint, Task } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { TagChips } from 'common.ui';
import type { TagSchema } from 'common.api';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TaskAccordion } from '../../ui/TaskAccordion';
import { isDocumentEmpty } from '../model/document';
import { isAnswerSectionFilled, isChoiceAnswer } from '../model/draft';
import { personalTaskIconOverlapClass } from '../model/stickers';
import type { PersonalTask } from '../model/types';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalDocumentEditor } from './PersonalDocumentEditor';
import { PersonalTaskCover } from './PersonalTaskCover';
import { PersonalTaskIcon } from './PersonalTaskIcon';

export type PersonalTaskPreviewData = Pick<
  PersonalTask,
  | 'title'
  | 'icon'
  | 'cover'
  | 'tagIds'
  | 'statement'
  | 'statementFiles'
  | 'answerKind'
  | 'choices'
  | 'shortAnswer'
  | 'answer'
  | 'answerFiles'
  | 'solution'
  | 'hints'
  | 'checkMode'
>;

type PersonalTaskPreviewProps = {
  task: PersonalTaskPreviewData;
  tags: TagSchema[];
  showTitle?: boolean;
  showTags?: boolean;
  showCheck?: boolean;
  layout?: 'modal' | 'editor';
};

export const PersonalTaskPreview = ({
  task,
  tags,
  showTitle = false,
  showTags = true,
  showCheck = true,
  layout = 'modal',
}: PersonalTaskPreviewProps) => {
  const { t } = useTranslation('mathBank');
  const editorLayout = layout === 'editor';
  const [sections, setSections] = useState({
    statement: true,
    answer: false,
    solution: false,
    hints: false,
  });
  const taskTags = tags.filter((tag) => task.tagIds.includes(tag.id));
  const showStatement = !isDocumentEmpty(task.statement) || task.statementFiles.length > 0;
  const showAnswer = isAnswerSectionFilled(task);
  const showSolution = !isDocumentEmpty(task.solution);
  const showHints = !isDocumentEmpty(task.hints);
  const accordionProps = editorLayout
    ? ({ hoverable: true, iconSize: 'lg' } as const)
    : ({ iconSize: 'lg' } as const);

  useEffect(() => {
    setSections({ statement: true, answer: false, solution: false, hints: false });
  }, [task.title, task.statement, task.answer, task.solution, task.hints]);

  return (
    <div className={editorLayout ? 'flex flex-col' : 'flex flex-col gap-4'}>
      {task.cover ? (
        <div className={editorLayout ? 'w-full' : '-mx-2'}>
          <PersonalTaskCover cover={task.cover} />
        </div>
      ) : editorLayout ? (
        <div className="h-16" />
      ) : null}
      <div
        className={
          editorLayout
            ? 'mx-auto flex w-full max-w-[800px] flex-col px-4 sm:px-5'
            : 'flex flex-col gap-4'
        }
      >
        {task.icon ? (
          <div
            className={
              task.cover
                ? cn(
                    'relative z-10',
                    personalTaskIconOverlapClass(task.icon, editorLayout ? 'editor' : 'modal'),
                  )
                : editorLayout
                  ? 'mt-1'
                  : undefined
            }
          >
            <PersonalTaskIcon icon={task.icon} size={editorLayout ? 'editor' : 'modal'} />
          </div>
        ) : task.cover && !editorLayout ? (
          <div className="h-2" />
        ) : null}
        {editorLayout ? (
          <div aria-hidden className={cn('h-8', task.icon ? 'mt-1' : task.cover ? 'mt-2' : null)} />
        ) : null}
        {showTitle ? (
          <p
            className={
              editorLayout
                ? 'text-text-primary mt-2 text-[32px] leading-tight font-semibold break-words'
                : 'font-playfair text-text-primary text-2xl leading-normal font-medium break-words'
            }
          >
            {task.title}
          </p>
        ) : null}
        {showTags && taskTags.length > 0 ? <TagChips tags={taskTags} /> : null}
        {task.answerKind !== 'unset' ? (
          <p className="text-s-base text-text-secondary">
            {t(`personal.answerKind.${task.answerKind}`)}
            {showCheck && task.checkMode !== 'unset'
              ? ` · ${t(`personal.check.${task.checkMode}`)}`
              : null}
          </p>
        ) : null}
        {editorLayout ? (
          showStatement ? (
            <div className="mt-4">
              <TaskAccordion
                title={t('personal.form.description')}
                icon={Task}
                open={sections.statement}
                onToggle={() =>
                  setSections((current) => ({ ...current, statement: !current.statement }))
                }
                {...accordionProps}
              >
                <div className="flex flex-col gap-2">
                  {!isDocumentEmpty(task.statement) ? (
                    <PersonalDocumentEditor initialValue={task.statement} editable={false} />
                  ) : null}
                  <PersonalAttachments files={task.statementFiles} readOnly />
                </div>
              </TaskAccordion>
            </div>
          ) : null
        ) : (
          <>
            {!isDocumentEmpty(task.statement) ? (
              <PersonalDocumentEditor initialValue={task.statement} editable={false} />
            ) : null}
            <PersonalAttachments files={task.statementFiles} readOnly />
          </>
        )}

        {showAnswer ? (
          <TaskAccordion
            title={t('task.answer')}
            icon={Check}
            open={sections.answer}
            onToggle={() => setSections((current) => ({ ...current, answer: !current.answer }))}
            {...accordionProps}
          >
            <AnswerBody task={task} />
          </TaskAccordion>
        ) : null}
        {showSolution ? (
          <TaskAccordion
            title={t('task.solution')}
            icon={BookOpened}
            open={sections.solution}
            onToggle={() => setSections((current) => ({ ...current, solution: !current.solution }))}
            {...accordionProps}
          >
            <PersonalDocumentEditor initialValue={task.solution} editable={false} />
          </TaskAccordion>
        ) : null}
        {showHints ? (
          <TaskAccordion
            title={t('task.hints')}
            icon={Hint}
            open={sections.hints}
            onToggle={() => setSections((current) => ({ ...current, hints: !current.hints }))}
            {...accordionProps}
          >
            <PersonalDocumentEditor initialValue={task.hints} editable={false} />
          </TaskAccordion>
        ) : null}
      </div>
    </div>
  );
};

const AnswerBody = ({ task }: { task: PersonalTaskPreviewData }) => {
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
        <PersonalDocumentEditor initialValue={task.answer} editable={false} />
      ) : null}
      <PersonalAttachments files={task.answerFiles} readOnly />
    </div>
  );
};
