import { useEffect, useId, useRef, useState } from 'react';
import { useBlocker, useNavigate } from '@tanstack/react-router';
import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import { ArrowLeft, BookOpened, Check, Hint, Plus, Settings, Trash } from '@xipkg/icons';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { cn } from '@xipkg/utils';
import type { TagColor } from 'common.api';
import {
  ConfirmDialog,
  LoadingScreen,
  NotFoundPage,
  modalCancelButtonClass,
  modalConfirmButtonClass,
} from 'common.ui';
import { getFileTooLargeLimitMessage, tryStartUpload } from 'common.subscription';
import { isFileNameTooLong, useCurrentUser } from 'common.services';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { TaskAccordion } from '../../ui/TaskAccordion';
import { isDocumentEmpty } from '../model/document';
import {
  PERSONAL_TASK_TITLE_MAX,
  createEmptyDraft,
  draftsEqual,
  getTitleError,
  hasStatementContent,
  isAnswerSectionFilled,
  isChoiceAnswer,
  isDraftValid,
  normalizeCheckMode,
  normalizeChoices,
  supportsAutoCheck,
  taskToDraft,
} from '../model/draft';
import { PERSONAL_ATTACHMENT_MAX_COUNT, attachmentFromFile, uploadKindOf } from '../model/files';
import { createPersonalId } from '../model/repository';
import {
  PERSONAL_ANSWER_KINDS,
  PERSONAL_CHECK_MODES,
  type PersonalAnswerKind,
  type PersonalAttachment,
  type PersonalCheckMode,
  type PersonalTask,
  type PersonalTaskDraft,
} from '../model/types';
import { usePersonalBank, usePersonalBankController } from '../usePersonalBankController';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalRichEditor } from './PersonalRichEditor';
import { PersonalTagField } from './PersonalTagField';

type PersonalTaskEditorPageProps = {
  taskId?: string;
};

const isAnswerKind = (value: string): value is PersonalAnswerKind =>
  (PERSONAL_ANSWER_KINDS as readonly string[]).includes(value);

const isCheckMode = (value: string): value is PersonalCheckMode =>
  (PERSONAL_CHECK_MODES as readonly string[]).includes(value);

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
  const [baseline] = useState(() =>
    structuredClone(source ? taskToDraft(source) : createEmptyDraft()),
  );
  const [draft, setDraft] = useState<PersonalTaskDraft>(() => structuredClone(baseline));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const allowLeaveRef = useRef(false);
  const confirmingLeaveRef = useRef(false);
  const [sections, setSections] = useState(() => ({
    answer: isAnswerSectionFilled(baseline),
    solution: !isDocumentEmpty(baseline.solution),
    hints: !isDocumentEmpty(baseline.hints),
    check: baseline.checkMode !== 'unset',
  }));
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
    if (!dirty) {
      return;
    }
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  const goBack = () => {
    void navigate({ to: '/bank' });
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
      return;
    }
    setSaving(true);
    const saved = await personal.save(draft, source);
    setSaving(false);
    if (saved) {
      allowLeaveRef.current = true;
      dirtyRef.current = false;
      goBack();
    }
  };

  const checkModes = PERSONAL_CHECK_MODES.filter(
    (mode) => mode !== 'auto' || supportsAutoCheck(draft.answerKind),
  );

  return (
    <div className="bg-background-page flex h-full min-h-0 flex-col overflow-auto px-5 pt-3.5 pb-5">
      <div className="bg-background-surface border-border-default sticky top-0 z-20 flex min-h-[56px] w-full items-center rounded-2xl border px-2 py-2">
        <div className="relative flex w-full items-center gap-3">
          <Button
            variant="none"
            type="button"
            onClick={goBack}
            className="h-10 w-10 shrink-0 p-2"
            aria-label={t('personal.form.back')}
          >
            <ArrowLeft size="s" className="fill-icon-primary size-6" />
          </Button>
          <h1 className="text-text-primary min-w-0 flex-1 truncate text-base font-semibold sm:text-xl">
            {source ? t('personal.form.editTitle') : t('personal.form.createTitle')}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="none"
              size="m"
              className={modalCancelButtonClass}
              onClick={goBack}
              disabled={saving}
            >
              {t('personal.form.cancel')}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="m"
              className={modalConfirmButtonClass}
              onClick={() => void save()}
              disabled={saving}
            >
              {source ? t('personal.form.save') : t('personal.form.create')}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex w-full flex-1 justify-center pt-6 pb-10">
        <form
          className="flex w-full max-w-4xl flex-col gap-8"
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
            <input
              id={titleId}
              autoFocus
              maxLength={PERSONAL_TASK_TITLE_MAX}
              value={draft.title}
              placeholder={t('personal.form.titlePlaceholder')}
              className="text-text-primary placeholder:text-text-disabled w-full bg-transparent text-[28px] leading-tight font-semibold outline-none"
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

          <div className="flex flex-col gap-2">
            <p className="text-text-secondary text-xs leading-4">{t('personal.form.tags')}</p>
            <PersonalTagField
              align="start"
              tags={personal.tags}
              tagIds={draft.tagIds}
              onChange={(tagIds) => setDraft((current) => ({ ...current, tagIds }))}
              onCreate={(name: string, color: TagColor) => personal.createTag(name, color)}
            />
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-text-secondary text-xs leading-4">{t('personal.form.statement')}</p>
            <div className={cn(statementError && 'ring-border-error rounded-xl ring-1')}>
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

          <div className="flex max-w-md flex-col gap-2">
            <p className="text-text-secondary text-xs leading-4">{t('personal.form.answerKind')}</p>
            <Select
              value={draft.answerKind}
              onValueChange={(value) => {
                if (isAnswerKind(value)) {
                  setAnswerKind(value);
                }
              }}
            >
              <SelectTrigger className="w-full">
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
          </div>

          <TaskAccordion
            variant="plain"
            keepMounted
            title={t('task.answer')}
            icon={Check}
            open={sections.answer}
            onToggle={() => setSections((current) => ({ ...current, answer: !current.answer }))}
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
            keepMounted
            title={t('task.solution')}
            icon={BookOpened}
            open={sections.solution}
            onToggle={() => setSections((current) => ({ ...current, solution: !current.solution }))}
          >
            <PersonalRichEditor
              initialValue={draft.solution}
              placeholder={t('personal.form.solutionPlaceholder')}
              onChange={(solution) => setDraft((current) => ({ ...current, solution }))}
            />
          </TaskAccordion>

          <TaskAccordion
            variant="plain"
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

          <TaskAccordion
            variant="plain"
            keepMounted
            title={t('personal.form.check')}
            icon={Settings}
            open={sections.check}
            onToggle={() => setSections((current) => ({ ...current, check: !current.check }))}
          >
            <div className="flex max-w-md flex-col gap-2">
              <Select
                value={draft.checkMode}
                onValueChange={(value) => {
                  if (isCheckMode(value)) {
                    setDraft((current) => ({
                      ...current,
                      checkMode: normalizeCheckMode(current.answerKind, value),
                    }));
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {checkModes.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {t(`personal.check.${mode}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <p className="text-text-secondary text-xs leading-4">
                {supportsAutoCheck(draft.answerKind)
                  ? t('personal.check.hint')
                  : t('personal.check.autoUnavailable')}
              </p>
            </div>
          </TaskAccordion>
        </form>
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
