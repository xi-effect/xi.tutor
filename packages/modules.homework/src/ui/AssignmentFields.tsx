import { Input } from '@xipkg/input';
import { Textarea } from '@xipkg/textarea';
import { Toggle } from '@xipkg/toggle';
import { useTranslation } from 'react-i18next';
import { HOMEWORK_DESCRIPTION_MAX, type HomeworkContent } from '../types';

type SettingsPatch = Partial<
  Pick<HomeworkContent, 'estimatedMinutes' | 'allowRetake' | 'reveal' | 'timeLimit'>
>;

type AssignmentSettingsProps = {
  locked: boolean;
  description: string;
  content: HomeworkContent;
  onDescription: (description: string) => void;
  onContent: (patch: SettingsPatch) => void;
};

export const AssignmentSettings = ({
  locked,
  description,
  content,
  onDescription,
  onContent,
}: AssignmentSettingsProps) => {
  const { t } = useTranslation('homeworkEditor');

  return (
    <fieldset
      disabled={locked}
      className="text-text-primary flex min-w-0 flex-col gap-5 text-sm disabled:opacity-70"
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-text-secondary flex justify-between text-xs">
          <span>{t('description')}</span>
          <span>
            {description.length}/{HOMEWORK_DESCRIPTION_MAX}
          </span>
        </span>
        <Textarea
          value={description}
          maxLength={HOMEWORK_DESCRIPTION_MAX}
          placeholder={t('descriptionPlaceholder')}
          rows={3}
          onChange={(event) => onDescription(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-text-secondary text-xs">{t('minutes')}</span>
        <Input
          type="number"
          min={1}
          max={600}
          value={content.estimatedMinutes ?? ''}
          onChange={(event) => {
            const raw = event.target.value;
            if (!raw) {
              onContent({ estimatedMinutes: null });
              return;
            }
            const parsed = Number(raw);
            if (!Number.isFinite(parsed)) return;
            onContent({ estimatedMinutes: Math.min(600, Math.max(1, Math.round(parsed))) });
          }}
        />
      </label>

      <div className="border-border-default border-t pt-4">
        <label className="flex items-center justify-between gap-4">
          {t('timer')}
          <Toggle
            size="s"
            disabled={locked}
            checked={content.timeLimit !== null}
            aria-label={t('timer')}
            onCheckedChange={(v) => onContent({ timeLimit: v ? 15 : null })}
          />
        </label>
        <p className="text-text-secondary mt-1 text-xs">{t('timerHint')}</p>
        {content.timeLimit !== null && (
          <div className="mt-3 flex gap-4">
            {[60, 1].map((unit) => {
              const duration = content.timeLimit ?? 1;
              const hours = Math.floor(duration / 60);
              const minutes = duration % 60;
              const label = t(unit === 60 ? 'hours' : 'mins');
              return (
                <label key={unit} className="flex items-center gap-2">
                  <select
                    className="hw-field"
                    aria-label={label}
                    value={unit === 60 ? hours : minutes}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      const next = unit === 60 ? value * 60 + minutes : hours * 60 + value;
                      onContent({ timeLimit: Math.min(1440, Math.max(1, next)) });
                    }}
                  >
                    {Array.from({ length: unit === 60 ? 25 : 60 }, (_, i) => (
                      <option
                        key={i}
                        value={i}
                        disabled={
                          unit === 1 && ((hours === 24 && i > 0) || (hours === 0 && i === 0))
                        }
                      >
                        {i}
                      </option>
                    ))}
                  </select>
                  {label}
                </label>
              );
            })}
          </div>
        )}
      </div>
      <div className="border-border-default border-t pt-4">
        <label className="flex items-center justify-between gap-4">
          {t('allowRetake')}
          <Toggle
            size="s"
            disabled={locked}
            checked={content.allowRetake}
            aria-label={t('allowRetake')}
            onCheckedChange={(v) => onContent({ allowRetake: !!v })}
          />
        </label>
        <p className="text-text-secondary mt-1 text-xs">{t('retakeHint')}</p>
      </div>
      <label className="border-border-default flex flex-col gap-2 border-t pt-4">
        {t('showCorrectAnswers')}
        <select
          className="hw-field w-full"
          value={content.reveal}
          onChange={(e) => onContent({ reveal: e.target.value as HomeworkContent['reveal'] })}
        >
          {['completion', 'review', 'never'].map((v) => (
            <option key={v} value={v}>
              {t(v)}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
};
