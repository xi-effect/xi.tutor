import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { Plus, Trash } from '@xipkg/icons';
import { useTranslation } from 'react-i18next';
import { checkAnswer, createOption } from '../model';
import { documentToPlainText } from '../model/document';
import {
  isChoiceQuestionType,
  isHomeworkQuestionType,
  QUESTION_TYPES,
  type HomeworkQuestion,
} from '../types';
import { HomeworkDocumentEditor } from './HomeworkDocumentEditor';
import { HomeworkPreview } from './HomeworkPreview';
import { OptionList } from './OptionList';
import { QUESTION_TYPE_ICONS } from './questionTypeIcons';
import { TaskAccordion } from './TaskAccordion';

type HomeworkQuestionSectionProps = {
  index: number;
  question: HomeworkQuestion;
  open: boolean;
  editable: boolean;
  preview: boolean;
  onToggle: () => void;
  onChange: (question: HomeworkQuestion) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMove: (direction: 'up' | 'down') => void;
};

export const HomeworkQuestionSection = ({
  index,
  question,
  open,
  editable,
  preview,
  onToggle,
  onChange,
  onRemove,
  onDuplicate,
  onMove,
}: HomeworkQuestionSectionProps) => {
  const { t } = useTranslation('homeworkEditor');
  const Icon = QUESTION_TYPE_ICONS[question.type];
  const promptPreview = documentToPlainText(question.prompt);
  const title = promptPreview
    ? t('questionTitleFilled', { index: index + 1, prompt: promptPreview })
    : t('questionTitle', { index: index + 1 });
  const accepted = [question.correctAnswer, ...(question.alternatives ?? [])];

  const changeAccepted = ([first = '', ...rest]: string[]) =>
    onChange({ ...question, correctAnswer: first, alternatives: rest });

  return (
    <TaskAccordion
      keepMounted
      hoverable
      iconSize="lg"
      chevronPosition="left"
      title={title}
      icon={Icon}
      open={open}
      onToggle={onToggle}
      trailing={
        preview ? null : (
          <Select
            value={question.type}
            onValueChange={(value) => {
              if (!isHomeworkQuestionType(value) || value === question.type) return;
              onChange({
                ...question,
                type: value,
                options: isChoiceQuestionType(value)
                  ? question.options.length >= 2
                    ? question.options
                    : [createOption(), createOption()]
                  : [],
              });
            }}
          >
            <SelectTrigger
              className="h-8 w-auto max-w-[min(100%,14rem)] min-w-0 border-0 bg-transparent px-2 shadow-none"
              aria-label={t('questionType')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {QUESTION_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {t(`types.${type}`)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )
      }
    >
      <div className="flex flex-col gap-3">
        <HomeworkDocumentEditor
          key={`${question.id}-${preview ? 'preview' : 'edit'}`}
          initialValue={question.prompt}
          placeholder={t('promptPlaceholder')}
          editable={editable && !preview}
          onChange={(prompt) =>
            onChange({
              ...question,
              prompt,
              promptHtml: documentToPlainText(prompt),
            })
          }
        />

        {preview ? (
          <HomeworkPreview question={question} />
        ) : (
          <>
            {isChoiceQuestionType(question.type) ? (
              <OptionList question={question} onChange={onChange} />
            ) : null}

            {question.type === 'short_text' ? (
              <div className="flex flex-col gap-1">
                {accepted.map((answer, answerIndex) => (
                  <div key={answerIndex} className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <Input
                        variant="m"
                        value={answer}
                        aria-label={t('correctAnswer')}
                        placeholder={t('answerHint')}
                        onChange={(event) =>
                          changeAccepted(
                            accepted.map((item, i) =>
                              i === answerIndex ? event.target.value : item,
                            ),
                          )
                        }
                      />
                    </div>
                    {(answer || accepted.length > 1) && (
                      <Button
                        type="button"
                        variant="none"
                        size="icon"
                        className="size-9 shrink-0 rounded-lg p-0"
                        aria-label={t('delete')}
                        onClick={() => changeAccepted(accepted.filter((_, i) => i !== answerIndex))}
                      >
                        <Trash className="fill-icon-secondary size-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {accepted.every((item) => item.trim()) ? (
                  <button
                    type="button"
                    className="text-text-link w-fit py-1"
                    onClick={() =>
                      onChange({
                        ...question,
                        alternatives: [...(question.alternatives ?? []), ''],
                      })
                    }
                  >
                    + {t('alternative')}
                  </button>
                ) : null}
              </div>
            ) : null}

            {question.type === 'long_text' ? (
              <p className="text-text-secondary text-sm">{t('preview.longPlaceholder')}</p>
            ) : null}

            {question.type === 'file' ? (
              <p className="text-text-secondary text-sm">{t('fileHint')}</p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <label className="text-text-secondary flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={question.required}
                  onChange={() => onChange({ ...question, required: !question.required })}
                />
                {t('required')}
              </label>
              <span className="text-text-secondary text-xs">
                {t(checkAnswer(question, '') === null ? 'manual' : 'automatic')}
              </span>
              <div className="ml-auto flex gap-1">
                <Button type="button" variant="none" size="s" onClick={() => onMove('up')}>
                  {t('moveUp')}
                </Button>
                <Button type="button" variant="none" size="s" onClick={() => onMove('down')}>
                  {t('moveDown')}
                </Button>
                <Button type="button" variant="none" size="s" onClick={onDuplicate}>
                  {t('duplicate')}
                </Button>
                <Button type="button" variant="none" size="s" onClick={onRemove}>
                  {t('delete')}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </TaskAccordion>
  );
};

export const AddHomeworkQuestionButton = ({
  disabled,
  onAdd,
}: {
  disabled?: boolean;
  onAdd: (type: HomeworkQuestion['type']) => void;
}) => {
  const { t } = useTranslation('homeworkEditor');
  return (
    <div className="flex flex-wrap gap-2">
      {QUESTION_TYPES.map((type) => (
        <Button
          key={type}
          type="button"
          variant="none"
          disabled={disabled}
          className="text-s-base text-text-link h-auto justify-start gap-1 px-0 font-medium"
          onClick={() => onAdd(type)}
        >
          <Plus className="fill-icon-brand size-4" />
          {t(`types.${type}`)}
        </Button>
      ))}
    </div>
  );
};
