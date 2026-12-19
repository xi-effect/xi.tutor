import { useEffect, useId, useState } from 'react';
import { Button } from '@xipkg/button';
import { Input } from '@xipkg/input';
import { BookOpened, Check, Hint, Plus, Trash } from '@xipkg/icons';
import { Modal, ModalContent, ModalTitle } from '@xipkg/modal';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@xipkg/select';
import { cn } from '@xipkg/utils';
import type { TagColor, TagSchema } from 'common.api';
import {
  ConfirmDialog,
  ModalCloseIcon,
  pageSwitcherIndicatorClass,
  pageSwitcherTabClass,
  pageSwitcherTrackClass,
  modalBodyClass,
  modalCancelButtonClass,
  modalConfirmButtonClass,
  modalContentClass,
  modalHeaderRowClass,
  modalTitleClass,
} from 'common.ui';
import { getFileTooLargeLimitMessage, tryStartUpload } from 'common.subscription';
import { isFileNameTooLong } from 'common.services';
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
  type PersonalTagCreateResult,
  type PersonalTask,
  type PersonalTaskDraft,
} from '../model/types';
import { PersonalAttachments } from './PersonalAttachments';
import { PersonalRichEditor } from './PersonalRichEditor';
import { PersonalTagField } from './PersonalTagField';
import { PersonalTaskPreview } from './PersonalTaskPreview';

type PersonalTaskFormModalProps = {
  open: boolean;
  source: PersonalTask | null;
  tags: TagSchema[];
  onClose: () => void;
  onCreateTag: (name: string, color: TagColor) => Promise<PersonalTagCreateResult>;
  onSave: (draft: PersonalTaskDraft) => Promise<boolean>;
};

const isAnswerKind = (value: string): value is PersonalAnswerKind =>
  (PERSONAL_ANSWER_KINDS as readonly string[]).includes(value);

const isCheckMode = (value: string): value is PersonalCheckMode =>
  (PERSONAL_CHECK_MODES as readonly string[]).includes(value);

const labelClass = 'text-text-secondary text-xs leading-4';

export const PersonalTaskFormModal = (props: PersonalTaskFormModalProps) => {
  if (!props.open) {
    return null;
  }
  return <PersonalTaskForm {...props} />;
};

const PersonalTaskForm = ({
  source,
  tags,
  onClose,
  onCreateTag,
  onSave,
}: PersonalTaskFormModalProps) => {
  const { t } = useTranslation('mathBank');
  const titleId = useId();
  const [baseline] = useState(() =>
    structuredClone(source ? taskToDraft(source) : createEmptyDraft()),
  );
  const [draft, setDraft] = useState<PersonalTaskDraft>(() => structuredClone(baseline));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [sections, setSections] = useState(() => ({
    answer: isAnswerSectionFilled(baseline),
    solution: !isDocumentEmpty(baseline.solution),
    hints: !isDocumentEmpty(baseline.hints),
  }));
  const dirty = !draftsEqual(draft, baseline);
  const titleError = submitted ? getTitleError(draft.title) : null;
  const statementError = submitted && !hasStatementContent(draft);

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

  const requestClose = () => {
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    onClose();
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
    const saved = await onSave(draft);
    setSaving(false);
    if (saved) {
      onClose();
    }
  };

  const checkModes = PERSONAL_CHECK_MODES.filter(
    (mode) => mode !== 'auto' || supportsAutoCheck(draft.answerKind),
  );

  return (
    <>
      <Modal
        open
        onOpenChange={(next) => {
          if (!next) {
            requestClose();
          }
        }}
      >
        <ModalContent
          className={cn(
            modalContentClass,
            'flex max-h-[min(920px,calc(100dvh-32px))] w-[min(960px,calc(100vw-32px))] max-w-[960px] flex-col',
          )}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => {
            if (dirty) {
              event.preventDefault();
              setDiscardOpen(true);
            }
          }}
          onEscapeKeyDown={(event) => {
            if (dirty) {
              event.preventDefault();
              setDiscardOpen(true);
            }
          }}
        >
          <form
            className="flex min-h-0 flex-1 flex-col"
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
            <div
              className={cn(modalHeaderRowClass, 'items-center gap-3 overflow-visible px-6 pt-6')}
            >
              <ModalTitle className={cn(modalTitleClass, 'w-auto flex-none shrink-0')}>
                {source ? t('personal.form.editTitle') : t('personal.form.createTitle')}
              </ModalTitle>
              <SwitcherAnimate
                tabs={[
                  { id: 'edit', label: t('personal.form.modeEdit') },
                  { id: 'preview', label: t('personal.form.modePreview') },
                ]}
                activeTab={mode}
                onChange={(next) => {
                  if (next === 'edit' || next === 'preview') {
                    setMode(next);
                  }
                }}
                className={cn(pageSwitcherTrackClass, 'w-auto shrink-0')}
                tabClassName={cn(pageSwitcherTabClass, '!px-3 !text-sm')}
                indicatorClassName={pageSwitcherIndicatorClass}
              />
              <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                <PersonalTagField
                  tags={tags}
                  tagIds={draft.tagIds}
                  onChange={(tagIds) => setDraft((current) => ({ ...current, tagIds }))}
                  onCreate={onCreateTag}
                />
                <ModalCloseIcon onClick={requestClose} aria-label={t('task.close')} />
              </div>
            </div>

            <div className={cn(modalBodyClass, 'min-h-0 flex-1 overflow-y-auto')}>
              {mode === 'preview' ? (
                <PersonalTaskPreview
                  task={{
                    ...draft,
                    title: draft.title.trim() || t('personal.form.previewEmptyTitle'),
                  }}
                  tags={tags}
                  showTitle
                  showTags={false}
                />
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    <label className={labelClass} htmlFor={titleId}>
                      {t('personal.form.title')}
                    </label>
                    <Input
                      id={titleId}
                      variant="m"
                      autoFocus
                      maxLength={PERSONAL_TASK_TITLE_MAX}
                      value={draft.title}
                      error={Boolean(titleError)}
                      placeholder={t('personal.form.titlePlaceholder')}
                      onChange={(event) =>
                        setDraft((current) => ({ ...current, title: event.target.value }))
                      }
                    />
                    <p className="text-text-danger min-h-4 text-xs leading-4">
                      {titleError === 'empty'
                        ? t('personal.form.titleRequired')
                        : titleError === 'tooLong'
                          ? t('personal.form.titleTooLong', { max: PERSONAL_TASK_TITLE_MAX })
                          : null}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className={labelClass}>{t('personal.form.statement')}</p>
                    <div
                      className={cn(
                        'border-border-control focus-within:border-border-focus overflow-hidden rounded-2xl border',
                        statementError && 'border-border-error',
                      )}
                    >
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
                      <div className="px-3 pb-3">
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
                              statementFiles: current.statementFiles.filter(
                                (file) => file.id !== id,
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>
                    <p className="text-text-danger min-h-4 text-xs leading-4">
                      {statementError ? t('personal.form.statementRequired') : null}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className={labelClass}>{t('personal.form.answerKind')}</p>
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
                    title={t('task.answer')}
                    icon={Check}
                    open={sections.answer}
                    onToggle={() =>
                      setSections((current) => ({ ...current, answer: !current.answer }))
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
                        <div className="border-border-control overflow-hidden rounded-2xl border">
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
                        </div>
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
                    title={t('task.solution')}
                    icon={BookOpened}
                    open={sections.solution}
                    onToggle={() =>
                      setSections((current) => ({ ...current, solution: !current.solution }))
                    }
                  >
                    <div className="border-border-control overflow-hidden rounded-2xl border">
                      <PersonalRichEditor
                        initialValue={draft.solution}
                        placeholder={t('personal.form.solutionPlaceholder')}
                        onChange={(solution) => setDraft((current) => ({ ...current, solution }))}
                      />
                    </div>
                  </TaskAccordion>

                  <TaskAccordion
                    title={t('task.hints')}
                    icon={Hint}
                    open={sections.hints}
                    onToggle={() =>
                      setSections((current) => ({ ...current, hints: !current.hints }))
                    }
                  >
                    <div className="border-border-control overflow-hidden rounded-2xl border">
                      <PersonalRichEditor
                        initialValue={draft.hints}
                        placeholder={t('personal.form.hintsPlaceholder')}
                        onChange={(hints) => setDraft((current) => ({ ...current, hints }))}
                      />
                    </div>
                  </TaskAccordion>

                  <div className="flex flex-col gap-2">
                    <p className={labelClass}>{t('personal.form.check')}</p>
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
                </>
              )}
            </div>

            <div className="border-border-default flex shrink-0 flex-wrap items-center justify-end gap-3 border-t px-6 py-4">
              <Button
                type="button"
                variant="none"
                size="m"
                className={modalCancelButtonClass}
                onClick={requestClose}
                disabled={saving}
              >
                {t('personal.form.cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="m"
                className={modalConfirmButtonClass}
                disabled={saving}
              >
                {source ? t('personal.form.save') : t('personal.form.create')}
              </Button>
            </div>
          </form>
        </ModalContent>
      </Modal>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={t('personal.form.discardTitle')}
        description={t('personal.form.discardDescription')}
        confirmLabel={t('personal.form.discardConfirm')}
        cancelLabel={t('personal.form.discardCancel')}
        confirmVariant="primary"
        onConfirm={onClose}
      />
    </>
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
