import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from '@tanstack/react-router';
import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import { ArrowLeft, BookOpened, Check, Hint, Plus, Trash } from '@xipkg/icons';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { cn } from '@xipkg/utils';
import {
  ConfirmDialog,
  LoadingScreen,
  NotFoundPage,
  modalConfirmButtonClass,
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
} from 'common.ui';
import { getFileTooLargeLimitMessage, tryStartUpload } from 'common.subscription';
import { isFileNameTooLong, useCurrentUser } from 'common.services';
import { toast } from 'sonner';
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
import { PERSONAL_ATTACHMENT_MAX_COUNT, attachmentFromFile, uploadKindOf } from '../model/files';
import { createPersonalId } from '../model/repository';
import {
  PERSONAL_ANSWER_KINDS,
  type PersonalAnswerKind,
  type PersonalAttachment,
  type PersonalTask,
  type PersonalTaskDraft,
} from '../model/types';
import { usePersonalBank, usePersonalBankController } from '../usePersonalBankController';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalRichEditor } from './PersonalRichEditor';
import { PersonalTaskPreview } from './PersonalTaskPreview';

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
  const [draft, setDraft] = useState<PersonalTaskDraft>(() => structuredClone(baseline));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [scrolled, setScrolled] = useState(false);
  const allowLeaveRef = useRef(false);
  const confirmingLeaveRef = useRef(false);
  const [sections, setSections] = useState({
    answer: true,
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

  const addFiles = async (
    current: PersonalAttachment[],
    incoming: File[],
    apply: (files: PersonalAttachment[]) => void,
  ) => {
    let next = current;
    let tooMany = false;
    for (const file of incoming) {
      if (next.length >= PERSONAL_ATTACHMENT_MAX_COUNT) {
        tooMany = true;
        break;
      }
      if (file.size <= 0) {
        toast.error(t('personal.files.empty'));
        continue;
      }
      if (isFileNameTooLong(file.name)) {
        toast.error(t('personal.files.nameTooLong'));
        continue;
      }
      const evaluation = tryStartUpload(file, uploadKindOf(file));
      if (!evaluation.ok) {
        if (evaluation.reason === 'size') {
          toast.error(getFileTooLargeLimitMessage());
        }
        continue;
      }
      try {
        next = [...next, await attachmentFromFile(file, createPersonalId())];
      } catch {
        toast.error(t('personal.files.readError'));
      }
    }
    if (tooMany) {
      toast.error(t('personal.files.tooMany', { max: PERSONAL_ATTACHMENT_MAX_COUNT }));
    }
    if (next !== current) {
      apply(next);
    }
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
      goBack();
    }
  };

  return (
    <div className="bg-background-page relative flex h-full min-h-0 flex-col">
      <div
        className={cn(
          'bg-background-page z-20 flex h-16 min-h-16 w-full items-center gap-3 px-4 sm:px-5',
          scrolled && 'shadow-[0px_8px_16px_-12px_rgba(16,16,16,0.28)]',
        )}
      >
        <Button
          variant="none"
          type="button"
          onClick={goBack}
          className="size-10 shrink-0 p-2"
          aria-label={t('personal.form.back')}
        >
          <ArrowLeft size="s" className="fill-icon-primary size-6" />
        </Button>
        <h1 className="text-text-primary min-w-0 truncate text-base font-semibold sm:shrink-0 sm:text-lg">
          {source ? t('personal.form.editTitle') : t('personal.form.createTitle')}
        </h1>
        <SwitcherAnimate
          tabs={[
            { id: 'edit', label: t('personal.form.modeEdit') },
            { id: 'preview', label: t('personal.form.modePreview') },
          ]}
          activeTab={mode}
          onChange={switchMode}
          className={cn(pageSwitcherTrackClass, 'w-auto shrink-0')}
          tabClassName={cn(pageSwitcherTabClass, '!px-2 !text-sm sm:!px-3')}
          indicatorClassName={pageSwitcherIndicatorClass}
        />
        <div className="min-w-0 flex-1" />
        <Button
          type="button"
          variant="primary"
          size="m"
          className={cn(modalConfirmButtonClass, 'shrink-0')}
          onClick={() => void save()}
          disabled={saving}
        >
          {saving
            ? t('personal.form.saving')
            : source
              ? t('personal.form.saveAction')
              : t('personal.form.createAction')}
        </Button>
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto px-5 pt-6 pb-16"
        onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)}
      >
        <div className="mx-auto flex w-full max-w-[800px] flex-col gap-10">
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
            />
          ) : (
            <form
              className="flex flex-col gap-8"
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
              <div className="flex flex-col gap-2">
                <label className="sr-only" htmlFor={titleId}>
                  {t('personal.form.title')}
                </label>
                <textarea
                  id={titleId}
                  ref={titleRef}
                  autoFocus
                  rows={1}
                  maxLength={PERSONAL_TASK_TITLE_MAX}
                  value={draft.title}
                  placeholder={t('personal.form.titlePlaceholder')}
                  className="text-text-primary placeholder:text-text-disabled w-full resize-none overflow-hidden bg-transparent text-[32px] leading-tight font-semibold outline-none"
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, title: event.target.value }))
                  }
                />
                {titleError ? (
                  <p className="text-text-danger text-xs leading-4">
                    {titleError === 'empty'
                      ? t('personal.form.titleRequired')
                      : t('personal.form.titleTooLong', { max: PERSONAL_TASK_TITLE_MAX })}
                  </p>
                ) : null}
              </div>

              <div ref={statementRef} className="flex flex-col gap-3">
                <p className="text-text-primary text-lg font-medium">
                  {t('personal.form.description')}
                </p>
                <div className={cn(statementError && 'rounded-xl')}>
                  <PersonalRichEditor
                    initialValue={draft.statement}
                    placeholder={t('personal.form.statementPlaceholder')}
                    onChange={(statement) => setDraft((current) => ({ ...current, statement }))}
                    onAttachFiles={(files) =>
                      void addFiles(draft.statementFiles, files, (statementFiles) =>
                        setDraft((current) => ({ ...current, statementFiles })),
                      )
                    }
                  />
                </div>
                <PersonalAttachments
                  compact
                  files={draft.statementFiles}
                  onAdd={(files) =>
                    void addFiles(draft.statementFiles, files, (statementFiles) =>
                      setDraft((current) => ({ ...current, statementFiles })),
                    )
                  }
                  onDropFiles={(files) =>
                    void addFiles(draft.statementFiles, files, (statementFiles) =>
                      setDraft((current) => ({ ...current, statementFiles })),
                    )
                  }
                  onRemove={(id) =>
                    setDraft((current) => ({
                      ...current,
                      statementFiles: current.statementFiles.filter((file) => file.id !== id),
                    }))
                  }
                />
                {statementError ? (
                  <p className="text-text-danger text-xs leading-4">
                    {t('personal.form.statementRequired')}
                  </p>
                ) : null}
              </div>

              <TaskAccordion
                variant="plain"
                showIcon={false}
                keepMounted
                title={t('task.answer')}
                icon={Check}
                open={sections.answer}
                onToggle={() => setSections((current) => ({ ...current, answer: !current.answer }))}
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
                      className="h-9 w-auto min-w-40 border-0 bg-transparent px-2 shadow-none"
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
                <div className="flex flex-col gap-3">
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
                    <PersonalRichEditor
                      initialValue={draft.answer}
                      placeholder={t('personal.form.answerPlaceholder')}
                      onChange={(answer) => setDraft((current) => ({ ...current, answer }))}
                      onAttachFiles={(files) =>
                        void addFiles(draft.answerFiles, files, (answerFiles) =>
                          setDraft((current) => ({ ...current, answerFiles })),
                        )
                      }
                    />
                  ) : null}
                  <PersonalAttachments
                    compact
                    files={draft.answerFiles}
                    onAdd={(files) =>
                      void addFiles(draft.answerFiles, files, (answerFiles) =>
                        setDraft((current) => ({ ...current, answerFiles })),
                      )
                    }
                    onDropFiles={(files) =>
                      void addFiles(draft.answerFiles, files, (answerFiles) =>
                        setDraft((current) => ({ ...current, answerFiles })),
                      )
                    }
                    onRemove={(id) =>
                      setDraft((current) => ({
                        ...current,
                        answerFiles: current.answerFiles.filter((file) => file.id !== id),
                      }))
                    }
                  />
                </div>
              </TaskAccordion>

              <TaskAccordion
                variant="plain"
                showIcon={false}
                keepMounted
                title={t('task.solution')}
                icon={BookOpened}
                open={sections.solution}
                onToggle={() =>
                  setSections((current) => ({ ...current, solution: !current.solution }))
                }
              >
                <PersonalRichEditor
                  initialValue={draft.solution}
                  placeholder={t('personal.form.solutionPlaceholder')}
                  onChange={(solution) => setDraft((current) => ({ ...current, solution }))}
                />
              </TaskAccordion>

              <TaskAccordion
                variant="plain"
                showIcon={false}
                keepMounted
                title={t('task.hints')}
                icon={Hint}
                open={sections.hints}
                onToggle={() => setSections((current) => ({ ...current, hints: !current.hints }))}
              >
                <PersonalRichEditor
                  initialValue={draft.hints}
                  placeholder={t('personal.form.hintsPlaceholder')}
                  onChange={(hints) => setDraft((current) => ({ ...current, hints }))}
                />
              </TaskAccordion>
            </form>
          )}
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
          blocker.proceed?.();
        }}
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
