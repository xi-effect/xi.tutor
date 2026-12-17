import {
  useMemo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
  useImperativeHandle,
} from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { answers } from '../document';
import { normalizeHomeworkContent, normalizeHomeworkDraft } from '../model';
import type { HomeworkDraft } from '../types';
import { AssignmentSettings } from './AssignmentFields';
import { EditorHeader, type EditorMode } from './EditorHeader';
import { PreviewContext } from '../previewContext';
import { useHomeworkDocument } from '../useHomeworkDocument';
import { QuestionPromptEditor } from './QuestionPromptEditor';
import 'katex/dist/katex.min.css';

export type HomeworkEditorSaveMeta = { questionsChanged: boolean };
type Props = {
  initial: HomeworkDraft;
  fallbackTitle: string;
  locked?: boolean;
  archived?: boolean;
  template?: boolean;
  onPrimary?: (draft: HomeworkDraft) => void;
  onSave: (draft: HomeworkDraft, meta: HomeworkEditorSaveMeta) => void | Promise<void>;
  onCopy: (draft: HomeworkDraft) => void;
  onBack: () => void;
  leaveRef?: Ref<() => Promise<boolean>>;
};

export function HomeworkEditor({
  initial,
  fallbackTitle,
  locked = false,
  template = false,
  archived = false,
  onPrimary,
  onSave,
  onBack,
  onCopy,
  leaveRef,
}: Props) {
  const { t } = useTranslation('homeworkEditor');
  const [draft, setDraft] = useState(() => ({
    ...initial,
    content: normalizeHomeworkContent(initial.content),
  }));
  const [mode, setMode] = useState<EditorMode>(locked ? 'preview' : 'edit');
  const [status, setStatus] = useState<'saving' | 'saved' | 'error'>('saved');
  const [conflict, setConflict] = useState(false);
  const blocked = locked || conflict;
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
  const previewState = useMemo(() => ({ report, reset, values: values.current }), [report, reset]);
  const resetPreview = () => {
    values.current = {};
    progress.current.clear();
    setFilled(0);
    setReset((r) => r + 1);
  };
  const changed = () => {
    if (stopped.current) return;
    revision.current++;
    setStatus('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), 700);
  };
  const update = (patch: Partial<HomeworkDraft>) => {
    if (stopped.current) return;
    latest.current = { ...latest.current, ...patch };
    setDraft(latest.current);
    changed();
  };
  const editor = useHomeworkDocument(draft.content, editable, changed);
  useLayoutEffect(() => {
    if (blocked) stopped.current = true;
    if (editor && editor.isEditable !== editable) editor.setEditable(editable, false);
  }, [editor, editable, blocked]);
  const snapshot = useCallback(() => {
    const current = latest.current;
    const content = editor
      ? {
          ...current.content,
          descriptionHtml: '',
          document: editor.getJSON(),
          questions: answers(editor.state.doc),
        }
      : current.content;
    return normalizeHomeworkDraft({
      ...current,
      title: current.title.trim() || fallbackTitle,
      content,
    });
  }, [editor, fallbackTitle]);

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
          if (version === revision.current) {
            setStatus('saved');
            if (!latest.current.title.trim()) {
              latest.current = { ...latest.current, title: next.title };
              setDraft(latest.current);
            }
          }
          return true;
        } catch (error) {
          const failure = error as { status?: number; response?: { status?: number } };
          if (failure?.status === 409 || failure?.response?.status === 409) {
            stopped.current = true;
            setConflict(true);
            setMode('preview');
            setStatus('saved');
          } else setStatus('error');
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

  const preview = mode === 'preview' || blocked;
  const count = preview && editor ? answers(editor.state.doc).length : 0;
  const { estimatedMinutes, timeLimit } = draft.content;
  return (
    <div className="bg-background-page text-text-primary flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <EditorHeader
        title={draft.title}
        mode={mode}
        template={template}
        onPrimary={async () => {
          if ((await flush()) && saved.current === revision.current) onPrimary?.(snapshot());
        }}
        locked={blocked}
        status={status}
        onRetry={() => void flush()}
        onTitle={(title) => update({ title })}
        onBack={onBack}
        onCopy={() => {
          try {
            onCopy(snapshot());
            saved.current = revision.current;
          } catch {
            toast.error(t('status.error'));
          }
        }}
        onMode={(next) => {
          if (next !== mode) {
            if (next === 'preview' && editor) {
              progress.current.clear();
              for (const q of answers(editor.state.doc)) {
                const value = values.current[q.id];
                const valid = (id: string) => q.options.some((o) => o.id === id);
                if (Array.isArray(value) && q.type === 'multiple_choice')
                  values.current[q.id] = value.filter(valid);
                if (
                  typeof value === 'string' &&
                  ['dropdown', 'single_choice'].includes(q.type) &&
                  !valid(value)
                )
                  delete values.current[q.id];
                const v = values.current[q.id];
                if (Array.isArray(v) ? v.length : v?.trim()) progress.current.add(q.id);
              }
              setFilled(progress.current.size);
            }
            setMode(next);
          }
        }}
      />
      {blocked && (
        <div role="status" className="bg-status-info-background px-3 py-2 text-center text-sm">
          {t(archived ? 'archived' : 'locked')} {conflict && t('conflict')}
        </div>
      )}
      <div hidden={mode === 'settings'} className="min-h-0 flex-1 overflow-y-auto sm:px-5">
        <main className="bg-background-surface mx-auto mb-16 w-full max-w-[856px] px-4 pb-16 sm:mt-4 sm:min-h-[76vh] sm:rounded-2xl sm:px-12">
          {preview && (
            <div className="text-text-secondary mb-4 pt-4 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className="mr-auto">{t('preview.banner')}</span>
                {count > 0 && (
                  <>
                    <span>
                      {filled} / {count}
                    </span>
                    <progress className="h-1 w-20" max={count} value={filled} />
                    <button className="text-text-link" onClick={resetPreview}>
                      {t('reset')}
                    </button>
                  </>
                )}
              </div>
              {estimatedMinutes && (
                <span className="mr-4">{t('preview.minutes', { count: estimatedMinutes })}</span>
              )}
              {timeLimit && (
                <span>
                  {t('timer')} · {timeLimit} {t('mins')}
                </span>
              )}
              {draft.description && (
                <p className="mt-3 [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {draft.description}
                </p>
              )}
            </div>
          )}
          <PreviewContext.Provider value={preview ? previewState : null}>
            {editor && <QuestionPromptEditor editor={editor} editable={editable} />}
          </PreviewContext.Provider>
        </main>
      </div>
      {mode === 'settings' && (
        <div className="min-h-0 flex-1 overflow-y-auto sm:px-5">
          <div className="bg-background-surface mx-auto my-4 w-full max-w-2xl rounded-2xl p-5 sm:p-8">
            <h2 className="text-text-primary mb-6 text-xl font-semibold">{t('settingsTitle')}</h2>
            <AssignmentSettings
              locked={blocked}
              description={draft.description}
              content={draft.content}
              onDescription={(description) => update({ description })}
              onContent={(patch) => update({ content: { ...latest.current.content, ...patch } })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
