import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { JSONContent } from '@tiptap/core';
import { Button } from '@xipkg/button';
import { Textarea } from '@xipkg/textarea';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { ArrowLeft, Check, ChevronSmallBottom, Eyeon, Redo, Trash } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { ConfirmDialog, modalConfirmButtonClass } from 'common.ui';
import { homeworkDocumentFromContent, questionsFromJson } from '../document';
import {
  emptyHomeworkContent,
  hasHomeworkBody,
  normalizeHomeworkContent,
  normalizeHomeworkDraft,
} from '../model';
import { createEmptyDocument } from '../model/document';
import type { HomeworkDraft } from '../types';
import { AssignmentSettings } from './AssignmentFields';
import { HomeworkDocumentEditor } from './HomeworkDocumentEditor';
import { HomeworkEditorModeSwitch, type HomeworkEditorMode } from './HomeworkEditorModeSwitch';
import { HomeworkTaskTitle } from './HomeworkTaskTitle';
import { PreviewContext, type HomeworkReviewContext } from '../previewContext';
import 'katex/dist/katex.min.css';
import './promptEditor.css';

export type HomeworkEditorSaveMeta = { questionsChanged: boolean };

export type HomeworkEditorReviewWork = {
  id: string;
  name: string;
  statusLabel: string;
  current: boolean;
};

export type HomeworkEditorReview = {
  view: 'works' | 'review';
  studentName: string;
  statusLabel: string;
  submittedLabel: string | null;
  attemptLabel?: string | null;
  progressLabel: string;
  values: Record<string, string | string[]>;
  questions: HomeworkReviewContext['questions'];
  overallComment: string;
  canGrade: boolean;
  reviewed: boolean;
  scoring: boolean;
  authorName: string;
  works: HomeworkEditorReviewWork[];
  worksPanel?: ReactNode;
  onViewChange: (view: 'works' | 'review') => void;
  onVerdict: HomeworkReviewContext['onVerdict'];
  onAddComment: HomeworkReviewContext['onAddComment'];
  onOverallComment: (comment: string) => void;
  onFinish: () => void;
  onReturn: () => void;
  onSwitchWork: (id: string) => void;
  nextLabel?: string;
  onNext?: () => void;
};

type Props = {
  initial: HomeworkDraft;
  fallbackTitle: string;
  locked?: boolean;
  archived?: boolean;
  template?: boolean;
  creating?: boolean;
  review?: HomeworkEditorReview;
  onPrimary?: (draft: HomeworkDraft) => void;
  onSave: (draft: HomeworkDraft, meta: HomeworkEditorSaveMeta) => void | Promise<void>;
  onCopy: (draft: HomeworkDraft) => void;
  onBack: () => void;
  leaveRef?: Ref<() => Promise<boolean>>;
};

const editorTitle = (title: string, fallbackTitle: string) =>
  !title.trim() || title === fallbackTitle ? '' : title;

function HomeworkOverallComment({ review }: { review: HomeworkEditorReview }) {
  const { t } = useTranslation('homeworkEditor');
  const [open, setOpen] = useState(Boolean(review.overallComment));
  if (!review.canGrade && !review.overallComment) return null;
  if (!open && !review.overallComment) {
    return (
      <Button
        type="button"
        variant="none"
        className="text-text-link mt-6 h-8 px-0 text-sm"
        onClick={() => setOpen(true)}
      >
        {t('grading.addOverall')}
      </Button>
    );
  }
  return (
    <label className="mt-6 flex flex-col gap-2">
      <span className="text-text-secondary text-sm">{t('grading.overallComment')}</span>
      {review.canGrade ? (
        <Textarea
          rows={3}
          value={review.overallComment}
          onChange={(event) => review.onOverallComment(event.target.value)}
        />
      ) : (
        <p className="text-text-primary m-0 text-sm whitespace-pre-wrap">{review.overallComment}</p>
      )}
    </label>
  );
}

const withNormalizedContent = (draft: HomeworkDraft, fallbackTitle: string): HomeworkDraft => ({
  ...draft,
  title: editorTitle(draft.title, fallbackTitle),
  content: normalizeHomeworkContent(draft.content),
});

function HomeworkDocumentBody({
  content,
  editable,
  preview,
  previewState,
  documentRef,
  onChange,
}: {
  content: HomeworkDraft['content'];
  editable: boolean;
  preview: boolean;
  previewState: {
    report: (id: string, hasValue: boolean) => void;
    reset: number;
    values: Record<string, string | string[]>;
    readOnly?: boolean;
    review?: HomeworkReviewContext;
  };
  documentRef: { current: JSONContent | undefined };
  onChange: () => void;
}) {
  return (
    <PreviewContext.Provider value={preview ? previewState : null}>
      <HomeworkDocumentEditor
        content={content}
        editable={editable}
        onChange={(document) => {
          documentRef.current = document;
          onChange();
        }}
      />
    </PreviewContext.Provider>
  );
}

export function HomeworkEditor({
  initial,
  fallbackTitle,
  locked = false,
  template = false,
  archived = false,
  creating = false,
  review,
  onPrimary,
  onSave,
  onBack,
  onCopy,
  leaveRef,
}: Props) {
  const { t } = useTranslation('homeworkEditor');
  const titleId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const scrollTopRef = useRef(0);
  const documentRef = useRef<JSONContent | undefined>(undefined);
  const [draft, setDraft] = useState(() => {
    const next = withNormalizedContent(initial, fallbackTitle);
    documentRef.current = homeworkDocumentFromContent(next.content);
    return next;
  });
  const [mode, setMode] = useState<HomeworkEditorMode>(locked || review ? 'preview' : 'edit');
  const [conflict, setConflict] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [editorRevision, setEditorRevision] = useState(0);
  const blocked = locked || conflict || Boolean(review);
  const editable = !blocked && mode === 'edit';
  const revision = useRef(0);
  const saved = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<Promise<boolean> | null>(null);
  const stopped = useRef(locked);
  const latest = useRef(draft);
  const currentQuestions = useRef(draft.content.questions);
  const save = useRef(onSave);
  save.current = onSave;
  const [filled, setFilled] = useState(0);
  const progress = useRef(new Set<string>());
  const [reset, setReset] = useState(0);
  const report = useCallback((id: string, hasValue: boolean) => {
    if (hasValue) progress.current.add(id);
    else progress.current.delete(id);
    setFilled(progress.current.size);
  }, []);
  const values = useRef<Record<string, string | string[]>>({});
  const previewState = useMemo(
    () =>
      review
        ? {
            report,
            reset,
            values: review.values,
            readOnly: true,
            review: {
              canGrade: review.canGrade,
              scoring: review.scoring,
              authorName: review.authorName,
              questions: review.questions,
              onVerdict: review.onVerdict,
              onAddComment: review.onAddComment,
            },
          }
        : { report, reset, values: values.current },
    [report, reset, review],
  );

  const resetPreview = () => {
    values.current = {};
    progress.current.clear();
    setFilled(0);
    setReset((current) => current + 1);
  };

  const changed = () => {
    if (stopped.current) return;
    revision.current++;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 700);
  };

  const update = (patch: Partial<HomeworkDraft> | ((current: HomeworkDraft) => HomeworkDraft)) => {
    if (stopped.current) return;
    latest.current =
      typeof patch === 'function' ? patch(latest.current) : { ...latest.current, ...patch };
    setDraft(latest.current);
    changed();
  };

  const updateContent = (patch: Partial<HomeworkDraft['content']>) => {
    update((current) => ({
      ...current,
      content: { ...current.content, ...patch },
    }));
  };

  useLayoutEffect(() => {
    if (blocked) stopped.current = true;
  }, [blocked]);

  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft.title, mode]);

  useLayoutEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollTopRef.current;
    }
  }, [mode]);

  const currentQuestionsFromEditor = () =>
    documentRef.current ? questionsFromJson(documentRef.current) : latest.current.content.questions;

  const snapshot = useCallback(() => {
    const current = latest.current;
    const document = documentRef.current;
    const questions = document ? questionsFromJson(document) : current.content.questions;
    const content = normalizeHomeworkContent({
      ...current.content,
      descriptionHtml: '',
      instruction: createEmptyDocument(),
      document,
      questions,
    });
    return normalizeHomeworkDraft({
      ...current,
      title: current.title.trim() || fallbackTitle,
      content,
    });
  }, [fallbackTitle]);

  const flush = useCallback(
    async function persist(): Promise<boolean> {
      window.clearTimeout(timer.current);
      if (pending.current) return (await pending.current) && persist();
      if (revision.current === saved.current) return true;
      if (stopped.current) return false;
      const version = revision.current;
      const write = async () => {
        try {
          const next = snapshot();
          const result = save.current(next, {
            questionsChanged:
              JSON.stringify(currentQuestions.current) !== JSON.stringify(next.content.questions),
          });
          if (result) await result;
          currentQuestions.current = next.content.questions;
          saved.current = version;
          return true;
        } catch (error) {
          const failure = error as { status?: number; response?: { status?: number } };
          if (failure?.status === 409 || failure?.response?.status === 409) {
            stopped.current = true;
            setConflict(true);
            setMode('preview');
          }
          return false;
        }
      };
      pending.current = write();
      const ok = await pending.current;
      pending.current = null;
      return ok;
    },
    [snapshot],
  );

  useImperativeHandle(
    leaveRef,
    () => async () => {
      while (revision.current !== saved.current) {
        if (!(await flush())) return !window.confirm(t('leave'));
      }
      return false;
    },
    [flush, t],
  );

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      void flush();
      if (revision.current !== saved.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [flush]);

  const settings = mode === 'settings';
  const preview = !settings && (mode === 'preview' || blocked);
  const questions = currentQuestionsFromEditor();
  const count = preview ? questions.length : 0;
  const { estimatedMinutes, timeLimit } = draft.content;
  const availableModes: HomeworkEditorMode[] = blocked
    ? ['preview', 'settings']
    : ['edit', 'preview', 'settings'];

  const switchMode = (next: HomeworkEditorMode) => {
    if (!availableModes.includes(next)) return;
    scrollTopRef.current = scrollRef.current?.scrollTop ?? 0;
    if (documentRef.current) {
      const synced = snapshot();
      latest.current = { ...latest.current, content: synced.content };
      setDraft(latest.current);
    }
    if (next === 'preview') {
      const nextQuestions = currentQuestionsFromEditor();
      progress.current.clear();
      for (const question of nextQuestions) {
        const value = values.current[question.id];
        const valid = (id: string) => question.options.some((option) => option.id === id);
        if (Array.isArray(value) && question.type === 'multiple_choice') {
          values.current[question.id] = value.filter(valid);
        }
        if (
          typeof value === 'string' &&
          ['dropdown', 'single_choice'].includes(question.type) &&
          !valid(value)
        ) {
          delete values.current[question.id];
        }
        const current = values.current[question.id];
        if (Array.isArray(current) ? current.length : current?.trim()) {
          progress.current.add(question.id);
        }
      }
      setFilled(progress.current.size);
    }
    setMode(next);
  };

  const clearEditor = () => {
    const empty = emptyHomeworkContent();
    documentRef.current = homeworkDocumentFromContent(empty);
    latest.current = {
      title: '',
      description: '',
      content: empty,
    };
    setDraft(latest.current);
    setEditorRevision((current) => current + 1);
    setMode('edit');
    changed();
  };

  const previewMeta = count > 0 || Boolean(estimatedMinutes) || Boolean(timeLimit);

  return (
    <div className="bg-background-page relative flex h-full min-h-0 flex-col">
      {blocked && !review && (
        <div role="status" className="bg-status-info-background px-3 py-2 text-center text-sm">
          {t(archived ? 'archived' : 'locked')} {conflict && t('conflict')}
        </div>
      )}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto pb-40 sm:pb-28">
        <div className="relative flex w-full flex-col">
          {preview && previewMeta && !review ? (
            <div
              className={cn(
                draft.content.cover &&
                  'pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center',
              )}
            >
              <div
                className={cn(
                  'bg-background-page text-text-secondary relative z-10 mx-auto flex w-full max-w-[800px] flex-wrap items-center gap-2 rounded-b-xl px-4 py-2 text-xs shadow-[0px_8px_24px_rgba(16,16,16,0.08)] sm:px-5',
                  draft.content.cover && 'pointer-events-auto',
                )}
              >
                {count > 0 && (
                  <>
                    <span>
                      {filled} / {count}
                    </span>
                    <span
                      className="bg-background-subtle h-1 w-16 shrink-0 overflow-hidden rounded-full"
                      aria-hidden
                    >
                      <span
                        className="bg-brand-80 block h-full rounded-full"
                        style={{ width: `${count ? (filled / count) * 100 : 0}%` }}
                      />
                    </span>
                    <Button
                      type="button"
                      variant="none"
                      className="hover:bg-background-subtle size-7 shrink-0 p-1"
                      aria-label={t('reset')}
                      title={t('reset')}
                      onClick={() => setResetOpen(true)}
                    >
                      <Redo className="fill-icon-secondary size-4" />
                    </Button>
                  </>
                )}
                {estimatedMinutes ? (
                  <span>{t('preview.minutes', { count: estimatedMinutes })}</span>
                ) : null}
                {timeLimit ? (
                  <span>
                    {t('timer')} · {timeLimit} {t('mins')}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}

          <HomeworkTaskTitle
            title={draft.title}
            icon={draft.content.icon ?? null}
            cover={draft.content.cover ?? null}
            titleId={titleId}
            titleRef={titleRef}
            titleError={null}
            editable={editable}
            onTitleChange={(title) => update({ title })}
            onIconChange={(icon) => updateContent({ icon })}
            onCoverChange={(cover) => updateContent({ cover })}
          />

          <div className="mx-auto flex w-full max-w-[800px] flex-col gap-4 overflow-visible px-4 sm:px-5">
            {review && review.view === 'review' ? (
              <p className="text-text-secondary m-0 text-sm">
                {[
                  review.studentName,
                  review.statusLabel,
                  review.submittedLabel,
                  review.attemptLabel,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}
            {settings ? (
              <div className="border-border-default bg-background-surface rounded-2xl border p-4 sm:p-5">
                <h2 className="text-text-primary mb-5 text-xl font-semibold">
                  {t('settingsTitle')}
                </h2>
                <AssignmentSettings
                  locked={blocked}
                  description={draft.description}
                  content={draft.content}
                  onDescription={(description) => update({ description })}
                  onContent={(patch) => updateContent(patch)}
                />
              </div>
            ) : null}

            {review?.view === 'works' ? review.worksPanel : null}

            <div
              hidden={settings || review?.view === 'works'}
              className={settings || review?.view === 'works' ? 'hidden' : undefined}
            >
              {preview && draft.description ? (
                <p className="mb-4 [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {draft.description}
                </p>
              ) : null}
              <HomeworkDocumentBody
                key={editorRevision}
                content={draft.content}
                editable={editable}
                preview={preview}
                previewState={previewState}
                documentRef={documentRef}
                onChange={changed}
              />
              {preview && !hasHomeworkBody(draft.content) && questions.length === 0 ? (
                <p className="text-text-secondary text-sm">{t('emptyPreview')}</p>
              ) : null}
              {review?.view === 'review' ? <HomeworkOverallComment review={review} /> : null}
            </div>
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-4 sm:bottom-4 sm:px-5">
        <div className="border-border-default bg-background-surface pointer-events-auto flex w-full max-w-[800px] flex-wrap items-center gap-2 rounded-2xl border px-2 py-2 shadow-[0px_8px_24px_rgba(16,16,16,0.08)] sm:flex-nowrap sm:gap-3">
          <Button
            variant="none"
            type="button"
            onClick={onBack}
            className="order-1 size-10 shrink-0 p-2"
            aria-label={t('back')}
          >
            <ArrowLeft size="s" className="fill-icon-primary size-6" />
          </Button>
          {review ? (
            <div className="bg-background-subtle order-2 flex h-10 shrink-0 items-center gap-0.5 rounded-[10px] p-1">
              <button
                type="button"
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium',
                  review.view === 'works'
                    ? 'bg-background-surface text-text-primary shadow-sm'
                    : 'text-text-secondary',
                )}
                onClick={() => review.onViewChange('works')}
              >
                <Check className="size-4" />
                {t('grading.works')}
              </button>
              <button
                type="button"
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium',
                  review.view === 'review'
                    ? 'bg-background-surface text-text-primary shadow-sm'
                    : 'text-text-secondary',
                )}
                onClick={() => review.onViewChange('review')}
              >
                <Eyeon className="size-4" />
                {t('grading.review')}
              </button>
            </div>
          ) : (
            <h1 className="text-text-primary order-2 min-w-0 flex-1 truncate text-sm font-semibold sm:order-2 sm:flex-none sm:text-base">
              {creating ? t('createTitle') : t('editTitle')}
            </h1>
          )}
          {review?.view === 'review' ? (
            <div className="order-3 hidden min-w-0 items-center gap-2 sm:flex">
              {review.works.length > 1 ? (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="none"
                      className="h-8 max-w-48 gap-1 px-2 text-xs"
                    >
                      <span className="truncate">{review.studentName}</span>
                      <ChevronSmallBottom className="fill-icon-secondary size-4" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="flex w-72 flex-col gap-1 p-2">
                    {review.works.map((work) => (
                      <button
                        key={work.id}
                        type="button"
                        className={cn(
                          'hover:bg-background-subtle flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm',
                          work.current && 'bg-background-subtle',
                        )}
                        onClick={() => review.onSwitchWork(work.id)}
                      >
                        <span>{work.name}</span>
                        <span className="text-text-secondary text-xs">{work.statusLabel}</span>
                      </button>
                    ))}
                  </PopoverContent>
                </Popover>
              ) : (
                <span className="text-text-secondary truncate text-xs">{review.studentName}</span>
              )}
              <span className="text-text-secondary text-xs">{review.progressLabel}</span>
            </div>
          ) : null}
          {review?.view === 'review' ? (
            <>
              {review.canGrade ? (
                <Button
                  type="button"
                  variant="none"
                  className="order-3 h-10 shrink-0 px-3 text-sm sm:order-6"
                  onClick={review.onReturn}
                >
                  {t('grading.return')}
                </Button>
              ) : null}
              {review.canGrade ? (
                <Button
                  type="button"
                  variant="primary"
                  size="m"
                  className={cn(modalConfirmButtonClass, 'order-3 h-10 shrink-0 sm:order-6')}
                  onClick={review.onFinish}
                >
                  {t('grading.finish')}
                </Button>
              ) : review.onNext ? (
                <Button
                  type="button"
                  variant="primary"
                  size="m"
                  className={cn(modalConfirmButtonClass, 'order-3 h-10 shrink-0 sm:order-6')}
                  onClick={review.onNext}
                >
                  {review.nextLabel || t('grading.next')}
                </Button>
              ) : null}
            </>
          ) : review ? null : (
            <Button
              type="button"
              variant="primary"
              size="m"
              className={cn(modalConfirmButtonClass, 'order-3 h-10 shrink-0 sm:order-6')}
              onClick={async () => {
                if (blocked) {
                  try {
                    onCopy(snapshot());
                    saved.current = revision.current;
                  } catch {
                    toast.error(t('status.error'));
                  }
                  return;
                }
                if ((await flush()) && saved.current === revision.current) onPrimary?.(snapshot());
              }}
            >
              {t(blocked ? 'copy' : template ? 'useTemplate' : 'assign')}
            </Button>
          )}
          {!review ? (
            <div className="order-4 sm:order-3">
              <HomeworkEditorModeSwitch
                mode={blocked && mode === 'edit' ? 'preview' : mode}
                modes={availableModes}
                labels={{
                  edit: t('modes.edit'),
                  preview: t('modes.preview'),
                  settings: t('modes.settings'),
                }}
                onChange={switchMode}
              />
            </div>
          ) : null}
          <div className="order-5 hidden min-w-0 flex-1 sm:order-4 sm:block" />
          {!blocked && !review ? (
            <Button
              type="button"
              variant="none"
              className="hover:bg-background-subtle order-6 ml-auto size-10 shrink-0 p-2 sm:order-5 sm:ml-0"
              aria-label={t('clearAction')}
              title={t('clearAction')}
              onClick={() => setClearOpen(true)}
            >
              <Trash className="fill-icon-secondary size-5" />
            </Button>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('clearTitle')}
        description={t('clearDescription')}
        confirmLabel={t('clearConfirm')}
        cancelLabel={t('clearCancel')}
        confirmVariant="error"
        onConfirm={clearEditor}
      />
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title={t('resetTitle')}
        description={t('resetDescription')}
        confirmLabel={t('resetConfirm')}
        cancelLabel={t('resetCancel')}
        confirmVariant="primary"
        onConfirm={resetPreview}
      />
    </div>
  );
}
