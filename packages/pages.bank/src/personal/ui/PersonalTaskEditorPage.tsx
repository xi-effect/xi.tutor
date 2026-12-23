import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from '@tanstack/react-router';
import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import { ArrowLeft, BookOpened, Check, Hint, Plus, Task, Trash } from '@xipkg/icons';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { cn } from '@xipkg/utils';
import { ConfirmDialog, LoadingScreen, NotFoundPage, modalConfirmButtonClass } from 'common.ui';
import { useCurrentUser } from 'common.services';
import { useTranslation } from 'react-i18next';
import { TaskAccordion } from '../../ui/TaskAccordion';
import {
  PERSONAL_TASK_TITLE_MAX,
  createEmptyDraft,
  draftsEqual,
  getTitleError,
  hasStatementContent,
  isChoiceAnswer,
  isDraftValid,
  normalizeCheckMode,
  normalizeChoices,
  taskToDraft,
} from '../model/draft';
import { clearEditorDraft, readEditorDraft, writeEditorDraft } from '../model/draftStorage';
import { createPersonalId } from '../model/repository';
import {
  PERSONAL_ANSWER_KINDS,
  type PersonalAnswerKind,
  type PersonalTask,
  type PersonalTaskDraft,
} from '../model/types';
import { usePersonalBank, usePersonalBankController } from '../usePersonalBankController';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalDocumentEditor } from './PersonalDocumentEditor';
import { PersonalEditorModeSwitch } from './PersonalEditorModeSwitch';
import { PersonalTaskPreview } from './PersonalTaskPreview';
import { PersonalTaskTitle } from './PersonalTaskTitle';

type PersonalTaskEditorPageProps = {
  taskId?: string;
};

const isAnswerKind = (value: string): value is PersonalAnswerKind =>
  (PERSONAL_ANSWER_KINDS as readonly string[]).includes(value);

export const PersonalTaskEditorPage = ({ taskId }: PersonalTaskEditorPageProps) => {
  const { data: user, isLoading } = useCurrentUser();
  const { snapshot } = usePersonalBank();
  const isTutor = user?.default_layout === 'tutor';

  if (isLoading || snapshot.status === 'loading') {
    return <LoadingScreen />;
  }
  if (!isTutor || snapshot.status === 'error') {
    return <NotFoundPage withLogo={false} />;
  }

  const source = taskId ? (snapshot.tasks.find((task) => task.id === taskId) ?? null) : null;
  if (taskId && !source) {
    return <NotFoundPage withLogo={false} />;
  }

  return <PersonalTaskEditor key={source?.id ?? 'new'} source={source} />;
};

const PersonalTaskEditor = ({ source }: { source: PersonalTask | null }) => {
  const { t } = useTranslation('mathBank');
  const navigate = useNavigate();
  const personal = usePersonalBankController();
  const titleId = useId();
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const statementRef = useRef<HTMLDivElement>(null);
  const scrollTopRef = useRef(0);
  const [baseline] = useState(() =>
    structuredClone(source ? taskToDraft(source) : createEmptyDraft()),
  );
  const [draft, setDraft] = useState<PersonalTaskDraft>(
    () => readEditorDraft(source?.id) ?? structuredClone(baseline),
  );
  const [editorRevision, setEditorRevision] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const allowLeaveRef = useRef(false);
  const confirmingLeaveRef = useRef(false);
  const [sections, setSections] = useState({
    statement: true,
    answer: false,
    solution: false,
    hints: false,
  });
  const dirty = !allowLeaveRef.current && !draftsEqual(draft, baseline);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const titleError = submitted ? getTitleError(draft.title) : null;
  const statementError = submitted && !hasStatementContent(draft);

  const blocker = useBlocker({
    shouldBlockFn: () => dirtyRef.current,
    enableBeforeUnload: () => dirtyRef.current,
    withResolver: true,
  });

  useEffect(() => {
    const element = titleRef.current;
    if (!element) {
      return;
    }
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft.title, mode]);

  useLayoutEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollTopRef.current;
    }
  }, [mode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draftsEqual(draft, baseline)) {
        clearEditorDraft(source?.id);
        return;
      }
      writeEditorDraft(draft, source?.id);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [baseline, draft, source?.id]);

  const goBack = () => {
    void navigate({ to: '/bank' });
  };

  const switchMode = (next: string) => {
    if (next !== 'edit' && next !== 'preview') {
      return;
    }
    scrollTopRef.current = scrollRef.current?.scrollTop ?? 0;
    setMode(next);
  };

  const setAnswerKind = (kind: PersonalAnswerKind) => {
    setDraft((current) => ({
      ...current,
      answerKind: kind,
      choices: normalizeChoices(kind, current.choices),
      checkMode: normalizeCheckMode(kind, current.checkMode),
    }));
    if (kind !== 'unset') {
      setSections((current) => ({ ...current, answer: true }));
    }
  };

  const save = async () => {
    setSubmitted(true);
    if (!isDraftValid(draft) || saving) {
      setMode('edit');
      if (!hasStatementContent(draft)) {
        setSections((current) => ({ ...current, statement: true }));
      }
      window.requestAnimationFrame(() => {
        if (getTitleError(draft.title)) {
          titleRef.current?.focus();
          titleRef.current?.scrollIntoView({ block: 'center' });
          return;
        }
        statementRef.current?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    setSaving(true);
    const saved = await personal.save({ ...draft, tagIds: source?.tagIds ?? draft.tagIds }, source);
    setSaving(false);
    if (saved) {
      allowLeaveRef.current = true;
      dirtyRef.current = false;
      clearEditorDraft(source?.id);
      goBack();
    }
  };

  const clearEditor = () => {
    setDraft(createEmptyDraft());
    setEditorRevision((current) => current + 1);
    setSubmitted(false);
    setMode('edit');
    setSections({
      statement: true,
      answer: false,
      solution: false,
      hints: false,
    });
  };

  return (
    <div className="bg-background-page relative flex h-full min-h-0 flex-col">
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto pb-40 sm:pb-28">
        <div className="flex w-full flex-col">
          {mode === 'preview' ? (
            <PersonalTaskPreview
              task={{
                ...draft,
                title: draft.title.trim() || t('personal.form.previewEmptyTitle'),
              }}
              tags={personal.tags}
              showTitle
              showTags={false}
              showCheck={false}
              layout="editor"
            />
          ) : (
            <form
              key={editorRevision}
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
                  event.preventDefault();
                }
              }}
            >
              <PersonalTaskTitle
                title={draft.title}
                icon={draft.icon}
                cover={draft.cover}
                titleId={titleId}
                titleRef={titleRef}
                titleError={
                  titleError === 'empty'
                    ? t('personal.form.titleRequired')
                    : titleError === 'tooLong'
                      ? t('personal.form.titleTooLong', { max: PERSONAL_TASK_TITLE_MAX })
                      : null
                }
                onTitleChange={(title) => setDraft((current) => ({ ...current, title }))}
                onIconChange={(icon) => setDraft((current) => ({ ...current, icon }))}
                onCoverChange={(cover) => setDraft((current) => ({ ...current, cover }))}
              />

              <div className="mx-auto flex w-full max-w-[800px] flex-col gap-4 px-4 sm:px-5">
                <div ref={statementRef} className="flex flex-col gap-2">
                  <TaskAccordion
                    keepMounted
                    hoverable
                    iconSize="lg"
                    title={t('personal.form.description')}
                    icon={Task}
                    open={sections.statement}
                    onToggle={() =>
                      setSections((current) => ({ ...current, statement: !current.statement }))
                    }
                    className={statementError ? 'border-border-error' : undefined}
                  >
                    <div className="flex flex-col gap-2">
                      <PersonalDocumentEditor
                        initialValue={draft.statement}
                        placeholder={t('personal.form.statementPlaceholder')}
                        onChange={(statement) => setDraft((current) => ({ ...current, statement }))}
                      />
                      {draft.statementFiles.length > 0 ? (
                        <PersonalAttachments
                          compact
                          files={draft.statementFiles}
                          onRemove={(id) =>
                            setDraft((current) => ({
                              ...current,
                              statementFiles: current.statementFiles.filter(
                                (file) => file.id !== id,
                              ),
                            }))
                          }
                        />
                      ) : null}
                      {statementError ? (
                        <p className="text-text-danger text-xs leading-4">
                          {t('personal.form.statementRequired')}
                        </p>
                      ) : null}
                    </div>
                  </TaskAccordion>
                </div>

                <TaskAccordion
                  keepMounted
                  hoverable
                  iconSize="lg"
                  title={t('task.answer')}
                  icon={Check}
                  open={sections.answer}
                  onToggle={() =>
                    setSections((current) => ({ ...current, answer: !current.answer }))
                  }
                  trailing={
                    <Select
                      value={draft.answerKind}
                      onValueChange={(value) => {
                        if (isAnswerKind(value)) {
                          setAnswerKind(value);
                        }
                      }}
                    >
                      <SelectTrigger
                        className="h-8 w-auto max-w-[min(100%,14rem)] min-w-0 border-0 bg-transparent px-2 shadow-none"
                        aria-label={t('personal.form.answerKind')}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {PERSONAL_ANSWER_KINDS.map((kind) => (
                            <SelectItem key={kind} value={kind}>
                              {t(`personal.answerKind.${kind}`)}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  }
                >
                  <div className="flex flex-col gap-2">
                    {draft.answerKind === 'text' ? (
                      <Input
                        variant="m"
                        value={draft.shortAnswer}
                        placeholder={t('personal.form.shortAnswerPlaceholder')}
                        onChange={(event) =>
                          setDraft((current) => ({ ...current, shortAnswer: event.target.value }))
                        }
                      />
                    ) : null}
                    {isChoiceAnswer(draft.answerKind) ? (
                      <ChoiceEditor
                        multiple={draft.answerKind === 'multi_choice'}
                        choices={draft.choices}
                        onChange={(choices) => setDraft((current) => ({ ...current, choices }))}
                      />
                    ) : null}
                    {draft.answerKind !== 'text' && !isChoiceAnswer(draft.answerKind) ? (
                      <PersonalDocumentEditor
                        initialValue={draft.answer}
                        placeholder={t('personal.form.answerPlaceholder')}
                        onChange={(answer) => setDraft((current) => ({ ...current, answer }))}
                      />
                    ) : null}
                    {draft.answerFiles.length > 0 ? (
                      <PersonalAttachments
                        compact
                        files={draft.answerFiles}
                        onRemove={(id) =>
                          setDraft((current) => ({
                            ...current,
                            answerFiles: current.answerFiles.filter((file) => file.id !== id),
                          }))
                        }
                      />
                    ) : null}
                  </div>
                </TaskAccordion>

                <TaskAccordion
                  keepMounted
                  hoverable
                  iconSize="lg"
                  title={t('task.solution')}
                  icon={BookOpened}
                  open={sections.solution}
                  onToggle={() =>
                    setSections((current) => ({ ...current, solution: !current.solution }))
                  }
                >
                  <PersonalDocumentEditor
                    initialValue={draft.solution}
                    placeholder={t('personal.form.solutionPlaceholder')}
                    onChange={(solution) => setDraft((current) => ({ ...current, solution }))}
                  />
                </TaskAccordion>

                <TaskAccordion
                  keepMounted
                  hoverable
                  iconSize="lg"
                  title={t('task.hints')}
                  icon={Hint}
                  open={sections.hints}
                  onToggle={() => setSections((current) => ({ ...current, hints: !current.hints }))}
                >
                  <PersonalDocumentEditor
                    initialValue={draft.hints}
                    placeholder={t('personal.form.hintsPlaceholder')}
                    onChange={(hints) => setDraft((current) => ({ ...current, hints }))}
                  />
                </TaskAccordion>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-4 sm:bottom-4 sm:px-5">
        <div className="border-border-default bg-background-surface pointer-events-auto flex w-full max-w-[800px] flex-wrap items-center gap-2 rounded-2xl border px-2 py-2 shadow-[0px_8px_24px_rgba(16,16,16,0.08)] sm:flex-nowrap sm:gap-3">
          <Button
            variant="none"
            type="button"
            onClick={goBack}
            className="order-1 size-10 shrink-0 p-2"
            aria-label={t('personal.form.back')}
          >
            <ArrowLeft size="s" className="fill-icon-primary size-6" />
          </Button>
          <h1 className="text-text-primary order-2 min-w-0 flex-1 truncate text-sm font-semibold sm:order-2 sm:flex-none sm:text-base">
            {source ? t('personal.form.editTitle') : t('personal.form.createTitle')}
          </h1>
          <Button
            type="button"
            variant="primary"
            size="m"
            className={cn(modalConfirmButtonClass, 'order-3 h-10 shrink-0 sm:order-6')}
            onClick={() => void save()}
            disabled={saving}
          >
            {saving
              ? t('personal.form.saving')
              : source
                ? t('personal.form.saveAction')
                : t('personal.form.createAction')}
          </Button>
          <div className="order-4 sm:order-3">
            <PersonalEditorModeSwitch
              mode={mode}
              editLabel={t('personal.form.modeEdit')}
              previewLabel={t('personal.form.modePreview')}
              onChange={switchMode}
            />
          </div>
          <div className="order-5 hidden min-w-0 flex-1 sm:order-4 sm:block" />
          <Button
            type="button"
            variant="none"
            size="m"
            className="text-text-secondary hover:bg-background-subtle order-6 ml-auto h-10 shrink-0 sm:order-5 sm:ml-0"
            onClick={() => setClearOpen(true)}
          >
            {t('personal.form.clearAction')}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={blocker.status === 'blocked'}
        onOpenChange={(open) => {
          if (!open && !confirmingLeaveRef.current) {
            blocker.reset?.();
          }
        }}
        title={t('personal.form.discardTitle')}
        description={t('personal.form.discardDescription')}
        confirmLabel={t('personal.form.discardConfirm')}
        cancelLabel={t('personal.form.discardCancel')}
        confirmVariant="primary"
        onConfirm={() => {
          confirmingLeaveRef.current = true;
          clearEditorDraft(source?.id);
          blocker.proceed?.();
        }}
      />

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('personal.form.clearTitle')}
        description={t('personal.form.clearDescription')}
        confirmLabel={t('personal.form.clearConfirm')}
        cancelLabel={t('personal.form.clearCancel')}
        confirmVariant="error"
        onConfirm={clearEditor}
      />
    </div>
  );
};

const ChoiceEditor = ({
  multiple,
  choices,
  onChange,
}: {
  multiple: boolean;
  choices: PersonalTaskDraft['choices'];
  onChange: (choices: PersonalTaskDraft['choices']) => void;
}) => {
  const { t } = useTranslation('mathBank');

  return (
    <div className="flex flex-col gap-2">
      {choices.map((choice, index) => (
        <div key={choice.id} className="flex items-center gap-2">
          <input
            type={multiple ? 'checkbox' : 'radio'}
            className="size-4 shrink-0"
            checked={choice.correct}
            aria-label={t('personal.form.correctOption')}
            onChange={() =>
              onChange(
                choices.map((item) => {
                  if (item.id !== choice.id) {
                    return multiple ? item : { ...item, correct: false };
                  }
                  return { ...item, correct: multiple ? !item.correct : true };
                }),
              )
            }
          />
          <Input
            variant="m"
            value={choice.text}
            placeholder={t('personal.form.optionPlaceholder', { index: index + 1 })}
            onChange={(event) =>
              onChange(
                choices.map((item) =>
                  item.id === choice.id ? { ...item, text: event.target.value } : item,
                ),
              )
            }
          />
          <Button
            type="button"
            variant="none"
            size="icon"
            className="size-9 shrink-0 rounded-lg p-0"
            aria-label={t('personal.form.removeOption')}
            onClick={() => onChange(choices.filter((item) => item.id !== choice.id))}
          >
            <Trash className="fill-icon-secondary size-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="none"
        className="text-s-base text-text-link h-auto justify-start gap-1 px-0 font-medium"
        onClick={() => onChange([...choices, { id: createPersonalId(), text: '', correct: false }])}
      >
        <Plus className="fill-icon-brand size-4" />
        {t('personal.form.addOption')}
      </Button>
    </div>
  );
};
