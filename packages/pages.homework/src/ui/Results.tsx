import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@xipkg/button';
import { Textarea } from '@xipkg/textarea';
import { toast } from 'sonner';
import {
  AnswerDocument,
  canStartHomeworkAttempt,
  checkAnswer,
  type HomeworkQuestion,
} from 'modules.homework';
import { buildAssignmentView, getTargetPhase } from '../model';
import type { HomeworkAttempt, HomeworkItem } from '../types';
import { filled, finish, type Change } from '../workflow';
import { formatSubmittedAt } from '../utils/formatDate';
import { Sheet } from './Sheet';
import { StudentAvatar } from './StudentAvatar';
import { StatusLabel } from './labels';

type Props = {
  item: HomeworkItem;
  change: Change;
  close: () => void;
  initial?: string;
  studentMode?: boolean;
  studentId?: string;
};
type Attempt = HomeworkAttempt;
function display(q: HomeworkQuestion, value: string | string[] | undefined) {
  return (Array.isArray(value) ? value : [value])
    .map((v) => q.options.find((o) => o.id === v)?.text ?? v)
    .join(', ');
}
export function Results({ item, change, close, initial, studentMode, studentId }: Props) {
  const { t } = useTranslation('homework');
  const [id, select] = useState(initial);
  const current = item.attempts.find((a) => a.id === id);
  const view = buildAssignmentView(item);
  const open = (attempt: Attempt) => {
    try {
      change(item.id, (fresh) => {
        const target = fresh.targets.find(
          (x) => x.classroomId === attempt.classroomId && x.studentIds.includes(attempt.studentId),
        );
        const history = fresh.attempts.filter(
          (a) => a.studentId === attempt.studentId && a.classroomId === attempt.classroomId,
        );
        if (
          !target ||
          getTargetPhase(target, Date.now()) !== 'open' ||
          fresh.archived ||
          !canStartHomeworkAttempt(
            fresh.content,
            history.length,
            history.every((a) => a.submittedAt || a.timerFinished),
          )
        )
          throw new Error();
        return { attempts: [...fresh.attempts, attempt] };
      });
      select(attempt.id);
    } catch {
      toast.error(t('flow.saveError'));
    }
  };
  useEffect(() => {
    if (current || !studentMode || !studentId) return;
    const history = item.attempts
      .filter((attempt) => attempt.studentId === studentId)
      .sort((left, right) => left.startedAt.localeCompare(right.startedAt));
    const latest = history.at(-1);
    const target = item.targets.find((entry) => entry.studentIds.includes(studentId));
    const canStart =
      Boolean(target) &&
      !item.archived &&
      getTargetPhase(target!, Date.now()) === 'open' &&
      canStartHomeworkAttempt(
        item.content,
        history.length,
        history.every((attempt) => attempt.submittedAt || attempt.timerFinished),
      );

    if (latest && !latest.submittedAt && !latest.timerFinished) {
      select(latest.id);
      return;
    }
    if (latest?.returnedAt && !latest.reviewedAt && !latest.editingLocked && !latest.supersededAt) {
      select(latest.id);
      return;
    }
    if (canStart && target) {
      open({
        id: crypto.randomUUID(),
        studentId,
        classroomId: target.classroomId,
        startedAt: new Date().toISOString(),
        submittedAt: null,
        reviewedAt: null,
        answersFilled: 0,
        manualReviewCount: 0,
        editingLocked: false,
        timerFinished: false,
        values: {},
      });
      return;
    }
    if (latest) select(latest.id);
    // open is recreated each render; student bootstrap should run once per assignment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, item.id, studentId, studentMode]);

  if (current)
    return (
      <Work
        key={current.id}
        item={item}
        change={change}
        close={close}
        back={() => (studentMode ? close() : select(undefined))}
        attempt={current}
        studentMode={studentMode}
      />
    );
  return (
    <Sheet title={t('flow.results')} subtitle={item.title.trim() || t('draftTitle')} close={close}>
      <div className="bg-background-page mb-4 flex flex-wrap gap-6 rounded-xl px-4 py-3">
        {[
          [t('columns.submitted'), view.submittedCount + ' / ' + view.assignedCount],
          [t('columns.review'), view.reviewCount],
          [t('flow.attempts'), item.attempts.length],
        ].map(([label, n]) => (
          <div key={label}>
            <div className="text-text-secondary text-xs">{label}</div>
            <strong className="text-lg font-medium tabular-nums">{n}</strong>
          </div>
        ))}
      </div>
      <p className="text-text-secondary mb-3 text-xs">{t('flow.local')}</p>
      {view.groups.map((group) => (
        <section key={group.classroom.id}>
          {!group.hideHeader && (
            <h3 className="text-text-secondary py-2 font-medium">{group.classroom.name}</h3>
          )}
          {group.students.map((row) => {
            const history = item.attempts
              .filter((a) => a.studentId === row.studentId && a.classroomId === row.classroom.id)
              .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
            const target = item.targets.find(
              (x) => x.classroomId === row.classroom.id && x.studentIds.includes(row.studentId),
            );
            const canStart =
              !item.archived &&
              target &&
              getTargetPhase(target, Date.now()) === 'open' &&
              canStartHomeworkAttempt(
                item.content,
                history.length,
                history.every((a) => a.submittedAt || a.timerFinished),
              );
            return (
              <div
                key={row.studentId}
                className="border-border-default border-b py-3 last:border-none"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StudentAvatar name={row.studentName} />
                  <strong className="mr-auto font-medium">{row.studentName}</strong>
                  {canStart ? (
                    <Button
                      size="s"
                      variant="secondary"
                      onClick={() =>
                        open({
                          id: crypto.randomUUID(),
                          studentId: row.studentId,
                          classroomId: row.classroom.id,
                          startedAt: new Date().toISOString(),
                          submittedAt: null,
                          reviewedAt: null,
                          answersFilled: 0,
                          manualReviewCount: 0,
                          editingLocked: false,
                          timerFinished: false,
                          values: {},
                        })
                      }
                    >
                      {t(history.length ? 'flow.repeat' : 'flow.start')}
                    </Button>
                  ) : (
                    !history.length && <StatusLabel kind="student" status={row.status} />
                  )}
                </div>
                {history.map((a, i) => (
                  <button
                    key={a.id}
                    onClick={() => select(a.id)}
                    className="hover:bg-background-page mt-1 flex w-full flex-wrap items-center gap-2 rounded-lg px-2 py-2 text-left"
                  >
                    <span className="text-text-link">{t('flow.attempt', { n: i + 1 })}</span>
                    <span className="text-text-secondary mr-auto text-xs">
                      {formatSubmittedAt(a.submittedAt || a.startedAt)}
                    </span>
                    {a.timerFinished && <small>{t('flags.timerFinished')}</small>}
                    <StatusLabel
                      kind="student"
                      status={
                        !a.submittedAt && !a.timerFinished
                          ? 'in_progress'
                          : a.manualReviewCount && !a.reviewedAt
                            ? 'pending_review'
                            : 'reviewed'
                      }
                    />
                  </button>
                ))}
              </div>
            );
          })}
        </section>
      ))}
    </Sheet>
  );
}

function Work({
  item,
  attempt,
  change,
  close,
  back,
  studentMode,
}: Props & { attempt: Attempt; back: () => void; studentMode?: boolean }) {
  const { t } = useTranslation('homework');
  const questions = item.content.questions;
  const [values] = useState(() => ({ ...attempt.values }));
  const [decisions, decide] = useState(attempt.decisions ?? {});
  const [studentView, setStudentView] = useState(Boolean(studentMode));
  const [comment, setComment] = useState(attempt.comment ?? '');
  const [count, setCount] = useState(attempt.answersFilled);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const target = item.targets.find(
    (x) => x.classroomId === attempt.classroomId && x.studentIds.includes(attempt.studentId),
  );
  const deadline = Math.min(
    item.content.timeLimit
      ? Date.parse(attempt.startedAt) + item.content.timeLimit * 60000
      : Infinity,
    target?.closesAt ? Date.parse(target.closesAt) : Infinity,
  );
  const revising = Boolean(
    studentMode &&
    attempt.returnedAt &&
    !attempt.reviewedAt &&
    !attempt.editingLocked &&
    !attempt.supersededAt,
  );
  const done = (!!attempt.submittedAt || attempt.timerFinished) && !revising;
  const expired = now >= deadline;
  const review =
    !studentMode &&
    done &&
    !!attempt.values &&
    !attempt.reviewedAt &&
    attempt.manualReviewCount > 0;
  const student = item.students.find((s) => s.id === attempt.studentId);
  const timer = useRef<number | undefined>(undefined);
  const save = useCallback(
    (submit = false, timed = false) => {
      window.clearTimeout(timer.current);
      try {
        change(item.id, (fresh) => ({
          attempts: fresh.attempts.map((a) => {
            if (a.id !== attempt.id) return a;
            if (!revising && (a.submittedAt || a.timerFinished)) return a;
            const next = {
              ...a,
              values: { ...values },
              answersFilled: Object.values(values).filter(filled).length,
            };
            return submit ? finish(fresh, next, timed) : next;
          }),
        }));
        setFailed(false);
        return true;
      } catch {
        setFailed(true);
        return false;
      }
    },
    [change, item.id, attempt.id, values, revising],
  );
  const auto = useRef(false);
  useEffect(() => {
    if (done || !Number.isFinite(deadline)) return;
    if (expired) {
      if (!auto.current) {
        auto.current = true;
        save(true, true);
      }
      return;
    }
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [done, expired, deadline, save]);
  const dirty = useRef(false);
  const report = useCallback(() => {
    dirty.current = true;
    setCount(Object.values(values).filter(filled).length);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (save()) dirty.current = false;
    }, 400);
  }, [values, save]);
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (!done && dirty.current && !save()) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', leave);
    return () => {
      window.removeEventListener('beforeunload', leave);
      window.clearTimeout(timer.current);
    };
  }, [save, done]);
  const leave = (fn: () => void) => {
    if (
      review &&
      (comment !== (attempt.comment ?? '') ||
        JSON.stringify(decisions) !== JSON.stringify(attempt.decisions ?? {})) &&
      !window.confirm(t('flow.leaveReview'))
    )
      return;
    if (done || !dirty.current || save()) fn();
  };
  const send = () => {
    const index = questions.findIndex((q) => q.required && !filled(values[q.id]));
    if (index >= 0 && !expired) {
      toast.error(t('flow.required', { index: index + 1 }));
      const fields = document.querySelectorAll('[data-node-view-wrapper]');
      fields[index]?.scrollIntoView?.({ block: 'center' });
      return;
    }
    if (revising) {
      try {
        const now = new Date().toISOString();
        change(item.id, (fresh) => {
          const current = fresh.attempts.find((entry) => entry.id === attempt.id);
          if (!current) throw new Error();
          const next = finish(fresh, {
            ...current,
            id: crypto.randomUUID(),
            startedAt: now,
            submittedAt: null,
            reviewedAt: null,
            returnedAt: null,
            supersededAt: null,
            editingLocked: false,
            values: { ...values },
            answersFilled: Object.values(values).filter(filled).length,
            grades: undefined,
            decisions: undefined,
            questionComments: undefined,
            commentThreads: undefined,
            comment: current.comment,
          });
          return {
            attempts: [
              ...fresh.attempts.map((entry) =>
                entry.id === current.id
                  ? { ...entry, values: { ...values }, editingLocked: true, supersededAt: now }
                  : entry,
              ),
              next,
            ],
          };
        });
        dirty.current = false;
        toast.success(t('flow.sent'));
        back();
      } catch {
        setFailed(true);
      }
      return;
    }
    if (save(true, expired)) {
      dirty.current = false;
      toast.success(t('flow.sent'));
      back();
    }
  };
  const pending = questions.filter(
    (q) =>
      filled(values[q.id]) &&
      checkAnswer(q, values[q.id]) === null &&
      decisions[q.id] === undefined,
  ).length;
  const check = () => {
    try {
      change(item.id, (fresh) => ({
        attempts: fresh.attempts.map((a) =>
          a.id !== attempt.id
            ? a
            : {
                ...a,
                comment: comment.trim(),
                decisions,
                reviewedAt: new Date().toISOString(),
                manualReviewCount: 0,
              },
        ),
      }));
      toast.success(t('flow.checked'));
      back();
    } catch {
      setFailed(true);
    }
  };
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const title = t(!done ? 'flow.demo' : review ? 'flow.check' : 'flow.result');
  const render = (q: HomeworkQuestion) => {
    const answer = values[q.id];
    const valid = filled(answer);
    const correct = valid ? checkAnswer(q, answer) : null;
    const decision = correct ?? decisions[q.id];
    const key = q.options.length
      ? q.options
          .filter((o) => o.isCorrect)
          .map((o) => o.text)
          .join(', ')
      : [q.correctAnswer, ...(q.alternatives ?? [])].filter(Boolean).join(' / ');
    return (
      <div className="bg-background-page my-3 space-y-2 rounded-xl p-3 text-sm">
        <p className="whitespace-pre-wrap">{valid ? display(q, answer) : t('flow.blank')}</p>
        {valid && review && correct === null ? (
          <div className="flex gap-2">
            {[true, false].map((flag) => (
              <button
                key={String(flag)}
                aria-pressed={decision === flag}
                className="hw-icon !w-auto px-3 text-xs"
                onClick={() => decide({ ...decisions, [q.id]: flag })}
              >
                {t(flag ? 'flow.right' : 'flow.wrong')}
              </button>
            ))}
          </div>
        ) : (
          decision !== undefined && (
            <span className={decision ? 'text-status-success-text' : 'text-text-danger'}>
              {t(decision ? 'flow.right' : 'flow.wrong')}
            </span>
          )
        )}
        {key &&
          (!studentView ||
            item.content.reveal === 'completion' ||
            (item.content.reveal === 'review' && !!attempt.reviewedAt)) && (
            <div className="text-text-secondary text-xs">
              {t('flow.key')} · {key}
            </div>
          )}
        {attempt.questionComments?.[q.id] ? (
          <p className="text-text-primary m-0 whitespace-pre-wrap">
            {attempt.questionComments[q.id]}
          </p>
        ) : null}
      </div>
    );
  };
  return (
    <Sheet
      wide
      title={title}
      subtitle={student?.name + ' · ' + (item.title.trim() || t('draftTitle'))}
      close={() => leave(close)}
      footer={
        <>
          <Button variant="ghost" onClick={() => leave(back)}>
            {t('flow.history')}
          </Button>
          {failed && (
            <span role="alert" className="text-text-danger">
              {t('flow.saveError')}
            </span>
          )}
          {!done && (
            <>
              <span className="text-text-secondary mr-auto tabular-nums">
                {questions.length > 0 && count + ' / ' + questions.length}{' '}
                {Number.isFinite(seconds) &&
                  Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')}
              </span>
              <Button onClick={send}>
                {t(revising ? 'flow.resubmit' : questions.length ? 'flow.submit' : 'flow.complete')}
              </Button>
            </>
          )}
          {review && (
            <Button disabled={pending > 0} onClick={check}>
              {pending ? t('flow.pending', { count: pending }) : t('flow.finish')}
            </Button>
          )}
        </>
      }
    >
      {!done && <p className="text-text-secondary mb-4 text-xs">{t('flow.local')}</p>}
      {revising ? (
        <div className="bg-status-info-background mb-4 rounded-lg p-3">
          <p className="m-0 font-medium">{t('flow.returned')}</p>
          {comment ? <p className="mt-2 mb-0 whitespace-pre-wrap">{comment}</p> : null}
        </div>
      ) : null}
      {done && !review && !studentMode && (
        <label className="text-text-secondary mb-4 flex items-center gap-2">
          <input
            type="checkbox"
            checked={studentView}
            onChange={(e) => setStudentView(e.target.checked)}
          />
          {t('flow.asStudent')}
        </label>
      )}
      {done && !attempt.values && (
        <p className="bg-status-info-background mb-4 rounded-lg p-3">{t('flow.sample')}</p>
      )}
      <p className="mb-4 whitespace-pre-wrap">{item.description}</p>
      <fieldset disabled={!done && (expired || attempt.editingLocked)} className="min-w-0">
        <AnswerDocument
          key={String(done)}
          content={item.content}
          values={values}
          report={report}
          render={done ? render : undefined}
        />
      </fieldset>
      {review ? (
        <label className="mt-4 flex flex-col gap-2">
          {t('flow.comment')}
          <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
        </label>
      ) : (
        comment && (
          <p className="bg-background-page mt-4 rounded-lg p-4 whitespace-pre-wrap">{comment}</p>
        )
      )}
    </Sheet>
  );
}
