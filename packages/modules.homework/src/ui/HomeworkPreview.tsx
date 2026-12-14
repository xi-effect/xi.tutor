import { PreviewContext } from '../previewContext';
import { useContext, useState } from 'react';
import { File as FileItem, FileUploader } from '@xipkg/fileuploader';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { HomeworkQuestion } from '../types';

type PreviewValue = string | string[];
export function HomeworkPreview({ question }: { question: HomeworkQuestion }) {
  const report = useContext(PreviewContext);
  const [value, setValue] = useState<PreviewValue>(() => report?.values?.[question.id] ?? '');
  const onChange = (next: PreviewValue) => {
    setValue(next);
    if (report?.values) report.values[question.id] = next;
    report?.report(question.id, typeof next === 'string' ? Boolean(next.trim()) : next.length > 0);
  };
  const { t } = useTranslation('homeworkEditor');

  return (
    <div className="my-3 flex min-w-0 flex-col gap-2">
      {question.required ? <p className="text-text-secondary text-xs">{t('required')}</p> : null}

      {question.type === 'short_text' ? (
        <input
          className="border-border-default bg-background-page text-text-primary focus:border-text-link rounded-xl border px-3 py-2 text-sm outline-none"
          placeholder={t('preview.shortPlaceholder')}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : null}

      {question.type === 'long_text' ? (
        <textarea
          className="border-border-default bg-background-page text-text-primary focus:border-text-link min-h-28 rounded-xl border px-3 py-2 text-sm outline-none"
          placeholder={t('preview.longPlaceholder')}
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : null}

      {question.type === 'dropdown' ? (
        <select
          aria-label={t('preview.dropdownPlaceholder')}
          className="border-border-default bg-background-page text-text-primary focus:border-text-link rounded-xl border px-3 py-2 text-sm outline-none"
          value={typeof value === 'string' ? value : ''}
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

      {question.type === 'single_choice' || question.type === 'multiple_choice'
        ? question.options.map((option) => {
            const selected =
              question.type === 'multiple_choice'
                ? Array.isArray(value) && value.includes(option.id)
                : value === option.id;
            return (
              <label
                key={option.id}
                className={`flex min-w-0 cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm whitespace-pre-wrap ${
                  selected
                    ? 'border-text-link bg-status-info-background text-text-primary'
                    : 'border-border-default bg-background-page text-text-primary'
                }`}
              >
                <input
                  className="accent-text-link mt-1 shrink-0"
                  type={question.type === 'single_choice' ? 'radio' : 'checkbox'}
                  name={question.id}
                  checked={selected}
                  onChange={() => {
                    if (question.type === 'single_choice') {
                      onChange(option.id);
                      return;
                    }
                    const current = Array.isArray(value) ? value : [];
                    onChange(
                      current.includes(option.id)
                        ? current.filter((id) => id !== option.id)
                        : [...current, option.id],
                    );
                  }}
                />
                <span className="min-w-0">{option.text || t('optionPlaceholder')}</span>
              </label>
            );
          })
        : null}

      {question.type === 'file' ? (
        <div className="space-y-1">
          <FileUploader
            multiple
            size="small"
            limit={Infinity}
            bytesSizeLimit={Number.MAX_SAFE_INTEGER}
            onFileError={(message) => toast.error(message)}
            onChange={(files) =>
              onChange([...(Array.isArray(value) ? value : []), ...files.map((file) => file.name)])
            }
          >
            <span className="border-border-default text-text-link block rounded-lg border border-dashed p-3 text-center">
              {t('preview.file')}
            </span>
          </FileUploader>
          {Array.isArray(value) &&
            value.map((name, i) => (
              <FileItem
                key={i}
                name={name}
                size="small"
                onDeleteClick={() => onChange(value.filter((_, index) => index !== i))}
              />
            ))}
        </div>
      ) : null}
    </div>
  );
}
