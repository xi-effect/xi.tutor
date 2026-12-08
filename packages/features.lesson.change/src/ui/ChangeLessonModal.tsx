import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@xipkg/button';
import { Form, FormControl, FormField, FormItem, FormMessage, useForm } from '@xipkg/form';
import { Input } from '@xipkg/input';
import { Textarea } from '@xipkg/textarea';
import {
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from '@xipkg/modal';
import { Tooltip, TooltipContent, TooltipTrigger } from '@xipkg/tooltip';
import { UserProfile } from '@xipkg/userprofile';
import { cn } from '@xipkg/utils';
import {
  getDateLocale,
  modalCancelButtonClass,
  modalConfirmButtonClass,
  modalFooterClass,
  modalTitleClass,
} from 'common.ui';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildChangeLessonSavePayload,
  createChangeLessonFormSchema,
  formatInstanceSectionLabel,
  formatSeriesRepetition,
  type ChangeLessonFieldSnapshot,
  type ChangeLessonFormData,
  type ChangeLessonFormValues,
  type SeriesRepetition,
} from '../model';

/** Как строка кабинета в {@link LessonCard} ScheduleKanban: аватар + подпись с truncate и Tooltip при обрезке. */
function ChangeLessonModalClassroomLine({
  classroomName,
  userId,
}: {
  classroomName: string;
  userId: number;
}) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useLayoutEffect(() => {
    const el = labelRef.current;
    if (!el) return;

    const update = () => {
      setIsTruncated(el.scrollWidth > el.clientWidth + 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [classroomName]);

  return (
    <div className="flex w-full min-w-0 items-center gap-1.5">
      <UserProfile
        className="min-w-0 shrink-0"
        size="s"
        userId={userId}
        text={classroomName}
        withOutText
      />
      <Tooltip {...(!isTruncated ? { open: false } : {})}>
        <TooltipTrigger asChild>
          <span
            ref={labelRef}
            className="text-xs-base-size text-text-primary min-w-0 flex-1 truncate text-left leading-normal"
          >
            {classroomName}
          </span>
        </TooltipTrigger>
        <TooltipContent align="start" side="top" className="max-w-sm font-normal wrap-break-word">
          {classroomName}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

type LessonFormControl = ReturnType<typeof useForm<ChangeLessonFormValues>>['control'];

function SectionHintIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.25" />
      <path d="M8 7.35V11.25" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="8" cy="5.15" r="0.7" fill="currentColor" />
    </svg>
  );
}

function LessonCopyFields({
  control,
  titleName,
  descriptionName,
  titleError,
  descriptionError,
  sectionLabel,
  hint,
  titlePlaceholder,
  descriptionPlaceholder,
  titleId,
  descriptionId,
}: {
  control: LessonFormControl;
  titleName: 'title' | 'instanceTitle';
  descriptionName: 'description' | 'instanceDescription';
  titleError: boolean;
  descriptionError: boolean;
  sectionLabel?: string;
  hint?: string;
  titlePlaceholder?: string;
  descriptionPlaceholder: string;
  titleId: string;
  descriptionId: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {sectionLabel != null ? (
        <div className="flex items-center gap-1.5">
          <span className="text-text-primary text-sm font-medium">{sectionLabel}</span>
          {hint != null ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="text-icon-secondary hover:text-icon-primary inline-flex size-4 shrink-0 appearance-none items-center justify-center border-0 bg-transparent p-0 shadow-none"
                  aria-label={hint}
                >
                  <SectionHintIcon />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs font-normal wrap-break-word">
                {hint}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      ) : null}

      <FormField
        control={control}
        name={titleName}
        render={({ field }) => (
          <FormItem className="space-y-1">
            <FormControl>
              <Input
                {...field}
                value={field.value ?? ''}
                error={titleError}
                autoComplete="off"
                type="text"
                id={titleId}
                placeholder={titlePlaceholder}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={descriptionName}
        render={({ field }) => (
          <FormItem className="space-y-1">
            <FormControl>
              <Textarea
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
                name={field.name}
                ref={field.ref}
                id={descriptionId}
                placeholder={descriptionPlaceholder}
                maxRows={6}
                hideCounter
                aria-invalid={descriptionError}
                className={cn(
                  'border-border-default placeholder:text-text-disabled text-text-primary min-h-[88px] resize-y rounded-lg border px-3 py-2 text-sm',
                  descriptionError && 'border-border-error',
                )}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

export type ChangeLessonModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Как у LessonCard: скрыть строки предмета и кабинета (расписание внутри одного кабинета). */
  hideClassroomAndSubject?: boolean;
  /** Название предмета из API кабинета — строка `text-text-disabled text-xs`, как на LessonCard */
  subjectName?: string | null;
  /** Подпись строки кабинета / участника */
  classroomName: string;
  /** userId для аватара строки кабинета: как `avatarUserId ?? teacherId` на LessonCard */
  classroomLineUserId?: number;
  teacherId?: number;
  defaultTitle: string;
  defaultDescription?: string;
  /**
   * Повторяющееся занятие: отдельно поля серии и override этого вхождения.
   * Пустой override при сохранении уходит как `null` и снова берёт текст серии.
   */
  repeating?: boolean;
  defaultInstanceTitle?: string;
  defaultInstanceDescription?: string;
  /** Пока грузятся event.name и override. Сохранение недоступно. */
  metadataLoading?: boolean;
  metadataError?: boolean;
  onRetryMetadata?: () => void;
  /** Как повторяется серия. Строка под заголовком модалки. */
  seriesRepetition?: SeriesRepetition | null;
  /** Настенное время этого вхождения, с учётом переноса. */
  instanceStartsAt?: Date | null;
  instanceEndsAt?: Date | null;
  onSave: (data: ChangeLessonFormData) => void;
};

export const ChangeLessonModal = ({
  open,
  onOpenChange,
  hideClassroomAndSubject = false,
  subjectName,
  classroomName,
  classroomLineUserId,
  teacherId,
  defaultTitle,
  defaultDescription = '',
  repeating = false,
  defaultInstanceTitle = '',
  defaultInstanceDescription = '',
  metadataLoading = false,
  metadataError = false,
  onRetryMetadata,
  seriesRepetition = null,
  instanceStartsAt = null,
  instanceEndsAt = null,
  onSave,
}: ChangeLessonModalProps) => {
  const { t } = useTranslation('lessonChange');
  const changeLessonFormSchema = useMemo(() => createChangeLessonFormSchema(t), [t]);
  const initialRef = useRef<ChangeLessonFieldSnapshot>({
    title: '',
    description: '',
    instanceTitle: '',
    instanceDescription: '',
  });
  const wasOpenRef = useRef(false);
  const wasLoadingRef = useRef(false);

  const initialValues: ChangeLessonFormValues = {
    title: defaultTitle,
    description: defaultDescription,
    instanceTitle: defaultInstanceTitle,
    instanceDescription: defaultInstanceDescription,
  };

  const form = useForm<ChangeLessonFormValues>({
    resolver: zodResolver(changeLessonFormSchema),
    defaultValues: initialValues,
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = form;

  useEffect(() => {
    const becameOpen = open && !wasOpenRef.current;
    const finishedLoading = open && wasLoadingRef.current && !metadataLoading;
    wasOpenRef.current = open;
    wasLoadingRef.current = metadataLoading;

    if (!open || metadataLoading) return;
    if (!becameOpen && !finishedLoading) return;

    const snapshot: ChangeLessonFieldSnapshot = {
      title: defaultTitle.trim(),
      description: defaultDescription.trim(),
      instanceTitle: defaultInstanceTitle.trim(),
      instanceDescription: defaultInstanceDescription.trim(),
    };
    initialRef.current = snapshot;
    reset({
      title: defaultTitle,
      description: defaultDescription,
      instanceTitle: defaultInstanceTitle,
      instanceDescription: defaultInstanceDescription,
    });
  }, [
    open,
    metadataLoading,
    defaultTitle,
    defaultDescription,
    defaultInstanceTitle,
    defaultInstanceDescription,
    reset,
  ]);

  const handleClose = () => {
    onOpenChange(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      reset(initialValues);
      onOpenChange(false);
    }
  };

  const onSubmit = (data: ChangeLessonFormValues) => {
    if (metadataLoading || metadataError) return;
    onSave(
      buildChangeLessonSavePayload(repeating, initialRef.current, {
        title: data.title,
        description: data.description ?? '',
        instanceTitle: data.instanceTitle ?? '',
        instanceDescription: data.instanceDescription ?? '',
      }),
    );
    handleClose();
  };

  const saveDisabled = metadataLoading || metadataError;
  const repetitionLabel =
    repeating && seriesRepetition != null
      ? formatSeriesRepetition(seriesRepetition, t, getDateLocale())
      : null;
  const instanceSectionLabel =
    repeating && instanceStartsAt != null
      ? (formatInstanceSectionLabel(instanceStartsAt, instanceEndsAt, t, getDateLocale()) ??
        t('instanceSection'))
      : t('instanceSection');

  const lineUserId = classroomLineUserId ?? teacherId ?? 0;

  return (
    <Modal open={open} onOpenChange={handleOpenChange}>
      <ModalContent
        className="relative w-[min(720px,calc(100vw-2rem))] max-w-[720px]"
        aria-describedby={undefined}
      >
        <ModalHeader>
          <ModalCloseButton />
          <div className="flex max-w-[calc(100%-56px)] flex-col gap-0.5">
            <ModalTitle className={cn(modalTitleClass, 'max-w-full')}>{t('title')}</ModalTitle>
            {repetitionLabel != null ? (
              <p className="text-text-secondary text-sm leading-5 font-normal text-pretty">
                {repetitionLabel}
              </p>
            ) : null}
          </div>
        </ModalHeader>

        <Form {...form}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <ModalBody className="flex flex-col gap-4 px-6 pb-4">
              {!hideClassroomAndSubject ? (
                <div className="flex min-w-0 flex-col gap-2">
                  {subjectName != null ? (
                    <span className="text-text-disabled text-xs">{subjectName}</span>
                  ) : null}

                  <ChangeLessonModalClassroomLine
                    classroomName={classroomName}
                    userId={lineUserId}
                  />
                </div>
              ) : null}

              <div className={cn('flex flex-col', repeating ? 'gap-5' : 'gap-3 pt-2')}>
                {!repeating ? (
                  <span className="text-text-primary text-sm font-medium">{t('aboutLesson')}</span>
                ) : null}

                {metadataLoading ? (
                  <div className="flex flex-col gap-3" aria-busy="true" aria-live="polite">
                    <span className="sr-only">{t('metadataLoading')}</span>
                    <div className="bg-background-subtle h-4 w-40 animate-pulse rounded" />
                    <div className="bg-background-subtle h-10 w-full animate-pulse rounded-lg" />
                    <div className="bg-background-subtle h-20 w-full animate-pulse rounded-lg" />
                  </div>
                ) : metadataError ? (
                  <div className="flex flex-col items-start gap-3">
                    <p className="text-text-secondary text-sm">{t('metadataError')}</p>
                    {onRetryMetadata != null ? (
                      <Button type="button" variant="none" size="s" onClick={onRetryMetadata}>
                        {t('retry')}
                      </Button>
                    ) : null}
                  </div>
                ) : repeating ? (
                  <>
                    <LessonCopyFields
                      control={control}
                      titleName="title"
                      descriptionName="description"
                      titleError={!!errors.title}
                      descriptionError={!!errors.description}
                      sectionLabel={t('seriesSection')}
                      hint={t('seriesHint')}
                      descriptionPlaceholder={t('descriptionPlaceholder')}
                      titleId="change-lesson-title"
                      descriptionId="change-lesson-description"
                    />
                    <LessonCopyFields
                      control={control}
                      titleName="instanceTitle"
                      descriptionName="instanceDescription"
                      titleError={!!errors.instanceTitle}
                      descriptionError={!!errors.instanceDescription}
                      sectionLabel={instanceSectionLabel}
                      hint={t('instanceHint')}
                      descriptionPlaceholder={t('descriptionPlaceholder')}
                      titleId="change-lesson-instance-title"
                      descriptionId="change-lesson-instance-description"
                    />
                  </>
                ) : (
                  <LessonCopyFields
                    control={control}
                    titleName="title"
                    descriptionName="description"
                    titleError={!!errors.title}
                    descriptionError={!!errors.description}
                    descriptionPlaceholder={t('descriptionPlaceholder')}
                    titleId="change-lesson-title"
                    descriptionId="change-lesson-description"
                  />
                )}
              </div>
            </ModalBody>

            <ModalFooter className={modalFooterClass}>
              <Button
                type="button"
                variant="none"
                size="m"
                className={modalCancelButtonClass}
                onClick={handleClose}
                data-umami-event="lesson-change-cancel"
              >
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="m"
                className={modalConfirmButtonClass}
                disabled={saveDisabled}
                data-umami-event="lesson-change-save"
              >
                {t('save')}
              </Button>
            </ModalFooter>
          </form>
        </Form>
      </ModalContent>
    </Modal>
  );
};
