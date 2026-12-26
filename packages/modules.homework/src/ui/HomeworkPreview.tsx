import { PreviewContext } from '../previewContext';
import { useContext, useState } from 'react';
import { File as FileItem, FileUploader } from '@xipkg/fileuploader';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { HomeworkQuestion } from '../types';
import { HomeworkReviewAnswerText } from './HomeworkReviewComments';
import './promptEditor.css';

type PreviewValue = string | string[];
export function HomeworkPreview({ question }: { question: HomeworkQuestion }) {
  const report = useContext(PreviewContext);
  const readOnly = Boolean(report?.readOnly);
  const [value, setValue] = useState<PreviewValue>(() => report?.values?.[question.id] ?? '');
  const current = readOnly ? (report?.values?.[question.id] ?? '') : value;
  const onChange = (next: PreviewValue) => {
    if (readOnly) return;
    setValue(next);
    if (report?.values) report.values[question.id] = next;
    report?.report(question.id, typeof next === 'string' ? Boolean(next.trim()) : next.length > 0);
  };
  const { t } = useTranslation('homeworkEditor');
  const empty = Array.isArray(current) ? current.length === 0 : !String(current ?? '').trim();

  return (
    <div className="my-2 flex min-w-0 flex-col gap-2">
      {readOnly && empty ? (
        <p className="text-text-secondary m-0 text-sm">{t('grading.blank')}</p>
      ) : null}

      {question.type === 'short_text' && !(readOnly && empty) ? (
        readOnly && report?.review ? (
          <HomeworkReviewAnswerText
            questionId={question.id}
            text={typeof current === 'string' ? current : ''}
            review={report.review}
          />
        ) : (
          <input
            className="border-border-default bg-background-page text-text-primary focus:border-text-link rounded-xl border px-3 py-2 text-sm outline-none"
            placeholder={t('preview.shortPlaceholder')}
            value={typeof current === 'string' ? current : ''}
            readOnly={readOnly}
            disabled={readOnly}
            onChange={(event) => onChange(event.target.value)}
          />
        )
      ) : null}

      {question.type === 'long_text' && !(readOnly && empty) ? (
        readOnly && report?.review ? (
          <HomeworkReviewAnswerText
            questionId={question.id}
            text={typeof current === 'string' ? current : ''}
            review={report.review}
          />
        ) : (
          <textarea
            className="border-border-default bg-background-page text-text-primary focus:border-text-link min-h-28 rounded-xl border px-3 py-2 text-sm outline-none"
            placeholder={t('preview.longPlaceholder')}
            value={typeof current === 'string' ? current : ''}
            readOnly={readOnly}
            disabled={readOnly}
            onChange={(event) => onChange(event.target.value)}
          />
        )
      ) : null}

      {question.type === 'dropdown' && !(readOnly && empty) ? (
        <select
          aria-label={t('preview.dropdownPlaceholder')}
          className="border-border-default bg-background-page text-text-primary focus:border-text-link rounded-xl border px-3 py-2 text-sm outline-none"
          value={typeof current === 'string' ? current : ''}
          disabled={readOnly}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{t('preview.dropdownPlaceholder')}</option>
          {question.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.text || t('optionPlaceholder')}
            </option>
          ))}
        </select>
      ) : null}

      {(question.type === 'single_choice' || question.type === 'multiple_choice') &&
      !(readOnly && empty)
        ? question.options.map((option) => {
            const selected =
              question.type === 'multiple_choice'
                ? Array.isArray(current) && current.includes(option.id)
                : current === option.id;
            const keyed = question.options.some((item) => item.isCorrect);
            let tone: 'idle' | 'selected' | 'correct' | 'incorrect' = 'idle';
            if (selected && !keyed) tone = 'selected';
            else if (selected && option.isCorrect) tone = 'correct';
            else if (selected) tone = 'incorrect';
            let toneClass = 'text-text-primary';
            if (tone === 'selected') {
              toneClass = 'border-text-link bg-status-info-background text-text-primary';
            } else if (tone === 'idle') {
              toneClass = 'border-border-default bg-background-page text-text-primary';
            }
            return (
              <label
                key={option.id}
                data-tone={tone}
                className={`hw-preview-option flex min-w-0 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm whitespace-pre-wrap ${toneClass}`}
              >
                <input
                  className="mt-1 shrink-0"
                  type={question.type === 'single_choice' ? 'radio' : 'checkbox'}
                  name={question.id}
                  checked={selected}
                  disabled={readOnly}
                  onChange={() => {
                    if (question.type === 'single_choice') {
                      onChange(option.id);
                      return;
                    }
                    const selectedIds = Array.isArray(value) ? value : [];
                    onChange(
                      selectedIds.includes(option.id)
                        ? selectedIds.filter((id) => id !== option.id)
                        : [...selectedIds, option.id],
                    );
                  }}
                />
                <span className="min-w-0">{option.text || t('optionPlaceholder')}</span>
              </label>
            );
          })
        : null}

      {question.type === 'file' && !(readOnly && empty) ? (
        <div className="space-y-1">
          {readOnly ? null : (
            <FileUploader
              multiple
              size="small"
              limit={Infinity}
              bytesSizeLimit={Number.MAX_SAFE_INTEGER}
              onFileError={(message) => toast.error(message)}
              onChange={(files) =>
                onChange([
                  ...(Array.isArray(current) ? current : []),
                  ...files.map((file) => file.name),
                ])
              }
            >
              <span className="border-border-default text-text-link block rounded-lg border border-dashed p-3 text-center">
                {t('preview.file')}
              </span>
            </FileUploader>
          )}
          {Array.isArray(current) &&
            current.map((name, i) => (
              <FileItem
                key={i}
                name={name}
                size="small"
                onDeleteClick={
                  readOnly ? undefined : () => onChange(current.filter((_, index) => index !== i))
                }
              />
            ))}
        </div>
      ) : null}
    </div>
  );
}
