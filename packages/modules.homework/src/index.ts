export { AnswerDocument } from './ui/AnswerDocument';
export { HomeworkEditor } from './ui/HomeworkEditor';
export type {
  HomeworkEditorReview,
  HomeworkEditorReviewWork,
  HomeworkEditorSaveMeta,
} from './ui/HomeworkEditor';
export type { HomeworkReviewVerdict } from './previewContext';
export type {
  HomeworkContent,
  HomeworkDraft,
  HomeworkOption,
  HomeworkQuestion,
  HomeworkQuestionType,
} from './types';
export { HOMEWORK_ATTEMPTS_MAX, HOMEWORK_ATTEMPTS_MIN } from './types';
export {
  canStartHomeworkAttempt,
  checkAnswer,
  cloneHomeworkContent,
  emptyHomeworkContent,
  hasHomeworkBody,
  normalizeHomeworkContent,
  promptPlainText,
} from './model';
export type { HomeworkCover } from './types';
export { homeworkEditorEn, homeworkEditorRu } from './locales';
