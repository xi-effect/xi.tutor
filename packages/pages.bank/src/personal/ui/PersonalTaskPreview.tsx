import { BookOpened, Check, Hint } from '@xipkg/icons';
import { TagChips } from 'common.ui';
import type { TagSchema } from 'common.api';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TaskAccordion } from '../../ui/TaskAccordion';
import { isDocumentEmpty } from '../model/document';
import { isAnswerSectionFilled, isChoiceAnswer } from '../model/draft';
import type { PersonalTask } from '../model/types';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalRichEditor } from './PersonalRichEditor';

export type PersonalTaskPreviewData = Pick<
  PersonalTask,
  | 'title'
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
};

export const PersonalTaskPreview = ({
  task,
  tags,
  showTitle = false,
  showTags = true,
  showCheck = true,
}: PersonalTaskPreviewProps) => {
  const { t } = useTranslation('mathBank');
  const [sections, setSections] = useState({ answer: false, solution: false, hints: false });
  const taskTags = tags.filter((tag) => task.tagIds.includes(tag.id));
  const showAnswer = isAnswerSectionFilled(task);
  const showSolution = !isDocumentEmpty(task.solution);
  const showHints = !isDocumentEmpty(task.hints);

  useEffect(() => {
    setSections({ answer: false, solution: false, hints: false });
  }, [task.title, task.statement, task.answer, task.solution, task.hints]);

  return (
    <div className="flex flex-col gap-4">
      {showTitle ? (
        <p className="font-playfair text-text-primary text-2xl leading-normal font-medium break-words">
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
      {!isDocumentEmpty(task.statement) ? (
        <PersonalRichEditor initialValue={task.statement} editable={false} />
      ) : null}
      <PersonalAttachments files={task.statementFiles} readOnly />

      {showAnswer ? (
        <TaskAccordion
          title={t('task.answer')}
          icon={Check}
          open={sections.answer}
          onToggle={() => setSections((current) => ({ ...current, answer: !current.answer }))}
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
        <PersonalRichEditor initialValue={task.answer} editable={false} />
      ) : null}
      <PersonalAttachments files={task.answerFiles} readOnly />
    </div>
  );
};
