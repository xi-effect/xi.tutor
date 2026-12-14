export { AnswerDocument } from './ui/AnswerDocument';
export { HomeworkEditor } from './ui/HomeworkEditor';
export type { HomeworkEditorSaveMeta } from './ui/HomeworkEditor';
export type {
  HomeworkContent,
  HomeworkDraft,
  HomeworkOption,
  HomeworkQuestion,
  HomeworkQuestionType,
} from './types';
export {
  checkAnswer,
  cloneHomeworkContent,
  emptyHomeworkContent,
  normalizeHomeworkContent,
  promptPlainText,
} from './model';
export { homeworkEditorEn, homeworkEditorRu } from './locales';
