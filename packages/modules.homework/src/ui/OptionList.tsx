import { Checkbox } from '@xipkg/checkbox';
import { Radio, RadioItem } from '@xipkg/radio';
import { useTranslation } from 'react-i18next';
import { createOption, toggleOptionCorrect } from '../model';
import { MAX_OPTIONS, type HomeworkQuestion } from '../types';

type Props = { question: HomeworkQuestion; onChange: (q: HomeworkQuestion) => void };

export function OptionList({ question, onChange }: Props) {
  const { t } = useTranslation('homeworkEditor');
  const { options } = question;
  const exclusive = question.type === 'single_choice' || question.type === 'dropdown';
  return (
    <div className="hw-answer group/answer">
      {options.map((option, index) => {
        const label = t('optionPlaceholder') + ' ' + (index + 1);
        return (
          <div
            key={option.id}
            className="hw-option group/option flex items-center gap-2"
            data-correct={option.isCorrect ? 'true' : 'false'}
          >
            {exclusive ? (
              <Radio
                value={option.isCorrect ? option.id : ''}
                onValueChange={() => {
                  if (!option.isCorrect) onChange(toggleOptionCorrect(question, option.id));
                }}
              >
                <RadioItem value={option.id} aria-label={t('markCorrect')} />
              </Radio>
            ) : (
              <Checkbox
                size="s"
                checked={option.isCorrect}
                aria-label={t('markCorrect')}
                onCheckedChange={() => onChange(toggleOptionCorrect(question, option.id))}
              />
            )}
            <textarea
              rows={1}
              className="hw-field [field-sizing:content] min-w-0 flex-1"
              aria-label={label}
              placeholder={label}
              spellCheck={false}
              value={option.text}
              onChange={(e) =>
                onChange({
                  ...question,
                  options: options.map((o) => (o === option ? { ...o, text: e.target.value } : o)),
                })
              }
            />
          </div>
        );
      })}
      {options.length >= MAX_OPTIONS ? (
        <small>{t('optionLimit')}</small>
      ) : (
        <button
          type="button"
          className="hw-add-option"
          onClick={() => onChange({ ...question, options: [...options, createOption()] })}
        >
          + {t('addOption')}
        </button>
      )}
    </div>
  );
}
