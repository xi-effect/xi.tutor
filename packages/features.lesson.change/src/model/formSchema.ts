import type { TFunction } from 'i18next';
import { z } from 'zod';
import type { ChangeLessonSavePayload } from './buildSavePayload';

const LESSON_NAME_MAX = 100;
const LESSON_DESCRIPTION_MAX = 1000;

export const createChangeLessonFormSchema = (t: TFunction) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(1, t('validation.titleRequired'))
      .max(LESSON_NAME_MAX, t('validation.titleMax')),
    description: z.string().max(LESSON_DESCRIPTION_MAX, t('validation.descriptionMax')).optional(),
    instanceTitle: z.string().trim().max(LESSON_NAME_MAX, t('validation.titleMax')).optional(),
    instanceDescription: z
      .string()
      .max(LESSON_DESCRIPTION_MAX, t('validation.descriptionMax'))
      .optional(),
  });

export type ChangeLessonFormValues = z.infer<ReturnType<typeof createChangeLessonFormSchema>>;

/** Данные, которые модалка отдаёт наружу после сравнения с исходными значениями. */
export type ChangeLessonFormData = ChangeLessonSavePayload;
