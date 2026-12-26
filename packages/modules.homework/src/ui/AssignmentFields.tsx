import { Input } from '@xipkg/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { Textarea } from '@xipkg/textarea';
import { Toggle } from '@xipkg/toggle';
import { useTranslation } from 'react-i18next';
import {
  HOMEWORK_ATTEMPTS_MAX,
  HOMEWORK_ATTEMPTS_MIN,
  HOMEWORK_DESCRIPTION_MAX,
  HOMEWORK_TIME_LIMIT_MAX_HOURS,
  HOMEWORK_TIME_LIMIT_MAX_MINUTES,
  type HomeworkContent,
} from '../types';
import './promptEditor.css';

const REVEAL_OPTIONS = ['completion', 'review', 'never'] as const;

type SettingsPatch = Partial<
  Pick<HomeworkContent, 'estimatedMinutes' | 'allowRetake' | 'maxAttempts' | 'reveal' | 'timeLimit'>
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
                <div key={unit} className="flex items-center gap-2">
                  <Select
                    disabled={locked}
                    value={String(unit === 60 ? hours : minutes)}
                    onValueChange={(raw) => {
                      const value = Number(raw);
                      const next = unit === 60 ? value * 60 + minutes : hours * 60 + value;
                      onContent({
                        timeLimit: Math.min(HOMEWORK_TIME_LIMIT_MAX_MINUTES, Math.max(1, next)),
                      });
                    }}
                  >
                    <SelectTrigger size="s" className="w-[4.5rem]" aria-label={label}>
                      <SelectValue>{unit === 60 ? hours : minutes}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {Array.from(
                          { length: unit === 60 ? HOMEWORK_TIME_LIMIT_MAX_HOURS + 1 : 60 },
                          (_, i) => (
                            <SelectItem
                              key={i}
                              value={String(i)}
                              disabled={
                                unit === 1 &&
                                ((hours === HOMEWORK_TIME_LIMIT_MAX_HOURS && i > 0) ||
                                  (hours === 0 && i === 0))
                              }
                            >
                              {String(i)}
                            </SelectItem>
                          ),
                        )}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {label}
                </div>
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
        {content.allowRetake ? (
          <label className="mt-3 flex flex-col gap-1.5">
            <span className="text-text-secondary text-xs">{t('maxAttempts')}</span>
            <Input
              type="number"
              min={HOMEWORK_ATTEMPTS_MIN}
              max={HOMEWORK_ATTEMPTS_MAX}
              disabled={locked}
              value={content.maxAttempts ?? ''}
              placeholder={t('maxAttemptsUnlimited')}
              onChange={(event) => {
                const raw = event.target.value;
                if (!raw) {
                  onContent({ maxAttempts: null });
                  return;
                }
                const parsed = Number(raw);
                if (!Number.isFinite(parsed)) return;
                onContent({
                  maxAttempts: Math.min(
                    HOMEWORK_ATTEMPTS_MAX,
                    Math.max(HOMEWORK_ATTEMPTS_MIN, Math.round(parsed)),
                  ),
                });
              }}
            />
            <span className="text-text-secondary text-xs">{t('maxAttemptsHint')}</span>
          </label>
        ) : null}
      </div>
      <div className="border-border-default flex flex-col gap-2 border-t pt-4">
        <span>{t('showCorrectAnswers')}</span>
        <Select
          disabled={locked}
          value={content.reveal}
          onValueChange={(value) => {
            if (value === 'completion' || value === 'review' || value === 'never') {
              onContent({ reveal: value });
            }
          }}
        >
          <SelectTrigger className="w-full" aria-label={t('showCorrectAnswers')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {REVEAL_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(value)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </fieldset>
  );
};
