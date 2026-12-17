import {
  HOMEWORK_DESCRIPTION_MAX,
  HOMEWORK_TITLE_MAX,
  isChoiceQuestionType,
  isHomeworkQuestionType,
  type HomeworkContent,
  type HomeworkDraft,
  type HomeworkOption,
  type HomeworkQuestion,
  type HomeworkQuestionType,
} from './types';

const createId = () => crypto.randomUUID();

export const createOption = (text = ''): HomeworkOption => ({
  id: createId(),
  text,
  isCorrect: false,
});

export const emptyHomeworkContent = (): HomeworkContent => ({
  estimatedMinutes: null,
  allowRetake: false,
  reveal: 'review',
  timeLimit: null,
  descriptionHtml: '',
  questions: [],
});

export const createQuestion = (type: HomeworkQuestionType): HomeworkQuestion => ({
  id: createId(),
  type,
  promptHtml: '',
  required: false,
  options: isChoiceQuestionType(type) ? [createOption(), createOption()] : [],
  correctAnswer: '',
});

export const duplicateQuestion = (question: HomeworkQuestion): HomeworkQuestion => ({
  ...question,
  id: createId(),
  options: question.options.map((option) => ({ ...option, id: createId() })),
});

export function mapAnswers(
  document: HomeworkContent['document'],
  transform: (q: HomeworkQuestion) => HomeworkQuestion,
): HomeworkContent['document'] {
  if (!document) return undefined;
  if (document.type === 'homeworkAnswer')
    return { ...document, attrs: { question: transform(document.attrs?.question) } };
  return document.content
    ? { ...document, content: document.content.map((child) => mapAnswers(child, transform)!) }
    : document;
}

export const cloneHomeworkContent = (content: HomeworkContent): HomeworkContent => {
  const questions: HomeworkQuestion[] = [];
  const document = mapAnswers(content.document, (question) => {
    const copy = duplicateQuestion(question);
    questions.push(copy);
    return copy;
  });
  return {
    ...content,
    document,
    questions: document ? questions : content.questions.map(duplicateQuestion),
  };
};

export function checkAnswer(question: HomeworkQuestion, value: string | string[]) {
  if (question.type === 'short_text') {
    const accepted = [question.correctAnswer, ...(question.alternatives ?? [])]
      .map((s) => s.trim())
      .filter(Boolean);
    return accepted.length ? typeof value === 'string' && accepted.includes(value.trim()) : null;
  }
  if (!isChoiceQuestionType(question.type)) return null;
  const correct = question.options.filter((o) => o.isCorrect);
  const selected = new Set(Array.isArray(value) ? value : [value]);
  return correct.length
    ? selected.size === correct.length && correct.every((o) => selected.has(o.id))
    : null;
}

const keepSingleCorrectOption = (options: HomeworkOption[]) => {
  let kept = false;
  return options.map((option) => {
    if (!option.isCorrect) return option;
    if (kept) return { ...option, isCorrect: false };
    kept = true;
    return option;
  });
};

export const toggleOptionCorrect = (
  question: HomeworkQuestion,
  optionId: string,
): HomeworkQuestion => {
  const exclusive = question.type === 'single_choice' || question.type === 'dropdown';
  return {
    ...question,
    options: question.options.map((option) => {
      if (option.id === optionId) {
        return { ...option, isCorrect: !option.isCorrect };
      }
      if (exclusive) return { ...option, isCorrect: false };
      return option;
    }),
  };
};

const fallbackPlainText = (html: string) =>
  html
    .replace(/<span\b[^>]*\bdata-latex="([^"]*)"[^>]*>[\s\S]*?<\/span>/gi, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

export const promptPlainText = (html: string) => {
  if (typeof DOMParser === 'undefined') return fallbackPlainText(html);

  const document = new DOMParser().parseFromString(html, 'text/html');
  document.querySelectorAll('[data-latex]').forEach((element) => {
    element.replaceWith(` ${element.getAttribute('data-latex') ?? ''} `);
  });
  const text = (document.body.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (text) return text;
  return document.querySelector('img') ? '\u200b' : '';
};

const normalizeOption = (value: unknown): HomeworkOption | null => {
  if (!value || typeof value !== 'object') return null;
  const option = value as Record<string, unknown>;
  if (typeof option.id !== 'string' || option.id.length === 0) return null;
  return {
    id: option.id,
    text: typeof option.text === 'string' ? option.text : '',
    isCorrect: option.isCorrect === true,
  };
};

export const normalizeQuestion = (value: unknown): HomeworkQuestion | null => {
  if (!value || typeof value !== 'object') return null;
  const question = value as Record<string, unknown>;
  if (typeof question.id !== 'string' || question.id.length === 0) return null;
  const type = question.type === 'number' ? 'short_text' : question.type;
  if (typeof type !== 'string' || !isHomeworkQuestionType(type)) return null;

  const options = Array.isArray(question.options)
    ? question.options.flatMap((option) => {
        const normalized = normalizeOption(option);
        return normalized ? [normalized] : [];
      })
    : [];

  return {
    id: question.id,
    type,
    promptHtml: typeof question.promptHtml === 'string' ? question.promptHtml : '',
    required: question.required === true,
    options: type === 'multiple_choice' ? options : keepSingleCorrectOption(options),
    alternatives: Array.isArray(question.alternatives)
      ? question.alternatives.filter((v): v is string => typeof v === 'string')
      : [],
    correctAnswer: typeof question.correctAnswer === 'string' ? question.correctAnswer : '',
  };
};

export const normalizeHomeworkContent = (value: unknown): HomeworkContent => {
  if (!value || typeof value !== 'object') return emptyHomeworkContent();
  const content = value as Record<string, unknown>;
  const minutes = content.estimatedMinutes;
  const questions = Array.isArray(content.questions)
    ? content.questions.flatMap((question) => {
        const normalized = normalizeQuestion(question);
        return normalized ? [normalized] : [];
      })
    : [];

  const time = content.timeLimit;
  const reveal = content.reveal;
  const document =
    (content.document as HomeworkContent['document'])?.type === 'doc'
      ? (content.document as HomeworkContent['document'])
      : undefined;
  return {
    document,
    timeLimit:
      typeof time === 'number' && Number.isInteger(time) && time >= 1 && time <= 1440 ? time : null,
    reveal:
      reveal === 'completion' || reveal === 'never' || reveal === 'review'
        ? reveal
        : content.showCorrectAnswers === true
          ? 'completion'
          : content.showCorrectAnswers === false
            ? 'never'
            : 'review',
    descriptionHtml: typeof content.descriptionHtml === 'string' ? content.descriptionHtml : '',
    questions,
    estimatedMinutes:
      typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0
        ? Math.min(600, Math.round(minutes))
        : null,
    allowRetake: content.allowRetake === true,
  };
};

export const normalizeHomeworkDraft = (draft: HomeworkDraft): HomeworkDraft => ({
  title: draft.title.trim().slice(0, HOMEWORK_TITLE_MAX),
  description: draft.description.trim().slice(0, HOMEWORK_DESCRIPTION_MAX),
  content: draft.content,
});
