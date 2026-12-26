import { Check, Close } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import type { HomeworkQuestion } from '../types';
import {
  PreviewContext,
  type HomeworkReviewContext,
  type HomeworkReviewVerdict,
} from '../previewContext';
import { HomeworkQuestionCommentButton } from './HomeworkReviewComments';

export function HomeworkReviewTools({
  question,
  review,
}: {
  question: HomeworkQuestion;
  review: HomeworkReviewContext;
}) {
  const { t } = useTranslation('homeworkEditor');
  const preview = useContext(PreviewContext);
  const state = review.questions[question.id];
  if (!state) return null;
  const value = preview?.values?.[question.id];
  const filled = Array.isArray(value) ? value.length > 0 : Boolean(String(value ?? '').trim());

  const auto = state.auto;
  const verdict = state.verdict;
  const maxScore = state.maxScore ?? question.maxScore;
  const scoring = review.scoring && Boolean(maxScore && maxScore > 1);
  const overridden = auto !== null && verdict != null && (verdict === 'correct') !== auto;
  const showManual = filled && (auto === null || review.canGrade);
  const options: HomeworkReviewVerdict[] = scoring
    ? ['correct', 'partial', 'incorrect']
    : ['correct', 'incorrect'];
  const activeVerdict =
    verdict ?? (auto === true ? 'correct' : auto === false ? 'incorrect' : undefined);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {auto !== null ? (
        <p className="text-text-secondary m-0 text-xs">
          {t('grading.auto')} · {t(auto ? 'grading.correct' : 'grading.incorrect')}
          {overridden ? ` · ${t('grading.overridden')}` : ''}
        </p>
      ) : null}

      {showManual ? (
        <div className="bg-background-subtle inline-flex rounded-lg p-0.5">
          {options.map((item) => {
            const active = activeVerdict === item;
            return (
              <button
                key={item}
                type="button"
                disabled={!review.canGrade}
                aria-pressed={active}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium',
                  active
                    ? item === 'incorrect'
                      ? 'bg-background-surface text-red-100'
                      : item === 'partial'
                        ? 'bg-background-surface text-text-primary'
                        : 'bg-background-surface text-green-100'
                    : 'text-text-secondary',
                  review.canGrade ? 'cursor-pointer' : 'cursor-default',
                )}
                onClick={() =>
                  review.onVerdict(
                    question.id,
                    item,
                    item === 'correct' ? maxScore : item === 'incorrect' ? 0 : state.score,
                  )
                }
              >
                {item === 'correct' ? <Check className="size-3.5" /> : null}
                {item === 'incorrect' ? <Close className="size-3.5" /> : null}
                {t(`grading.${item}`)}
              </button>
            );
          })}
        </div>
      ) : null}

      {scoring && activeVerdict === 'partial' && review.canGrade ? (
        <label className="text-text-secondary inline-flex items-center gap-1 text-xs">
          {t('grading.score')}
          <input
            type="number"
            min={0}
            max={maxScore}
            value={state.score ?? ''}
            className="border-border-default bg-background-page text-text-primary h-7 w-14 rounded-md border px-2 text-xs"
            onChange={(event) => {
              const next = Number(event.target.value);
              if (!Number.isFinite(next)) return;
              review.onVerdict(
                question.id,
                'partial',
                Math.max(0, Math.min(maxScore ?? next, next)),
              );
            }}
          />
          <span>/ {maxScore}</span>
        </label>
      ) : scoring && state.score != null ? (
        <span className="text-text-secondary text-xs">
          {state.score} / {maxScore}
        </span>
      ) : null}

      <HomeworkQuestionCommentButton questionId={question.id} review={review} />
    </div>
  );
}
