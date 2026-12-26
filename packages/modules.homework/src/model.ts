import type { JSONContent } from '@tiptap/core';
import {
  cloneDocument,
  createEmptyDocument,
  documentToPlainText,
  htmlToDocument,
  isDocumentEmpty,
  isJsonDocument,
} from './model/document';
import {
  HOMEWORK_ATTEMPTS_MAX,
  HOMEWORK_ATTEMPTS_MIN,
  HOMEWORK_DESCRIPTION_MAX,
  HOMEWORK_TIME_LIMIT_MAX_MINUTES,
  HOMEWORK_TITLE_MAX,
  isChoiceQuestionType,
  isHomeworkCoverKind,
  isHomeworkQuestionType,
  type HomeworkContent,
  type HomeworkCover,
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
  maxAttempts: null,
  reveal: 'review',
  timeLimit: null,
  descriptionHtml: '',
  instruction: createEmptyDocument(),
  questions: [],
  icon: null,
  cover: null,
});

export const createQuestion = (type: HomeworkQuestionType): HomeworkQuestion => ({
  id: createId(),
  type,
  promptHtml: '',
  prompt: createEmptyDocument(),
  required: false,
  options: isChoiceQuestionType(type) ? [createOption(), createOption()] : [],
  correctAnswer: '',
});

export const duplicateQuestion = (question: HomeworkQuestion): HomeworkQuestion => ({
  ...question,
  id: createId(),
  prompt: cloneDocument(question.prompt),
  options: question.options.map((option) => ({ ...option, id: createId() })),
});

export const optionNode = (option: HomeworkOption): JSONContent => ({
  type: 'homeworkOption',
  attrs: { id: option.id, text: option.text, isCorrect: option.isCorrect },
});

export const answerDocumentNode = (question: HomeworkQuestion): JSONContent => ({
  type: 'homeworkAnswer',
  attrs: { question },
  ...(isChoiceQuestionType(question.type) ? { content: question.options.map(optionNode) } : {}),
});

export function questionFromAnswerNode(node: JSONContent | undefined): HomeworkQuestion | null {
  const question = normalizeQuestion(node?.attrs?.question);
  if (!question) return null;
  const childOptions = (node?.content ?? []).flatMap((child) => {
    if (child.type !== 'homeworkOption') return [];
    const option = normalizeOption(child.attrs);
    return option ? [option] : [];
  });
  if (!childOptions.length) return question;
  return {
    ...question,
    options:
      question.type === 'multiple_choice' ? childOptions : keepSingleCorrectOption(childOptions),
  };
}

export function mapAnswers(
  document: HomeworkContent['document'],
  transform: (q: HomeworkQuestion) => HomeworkQuestion,
): HomeworkContent['document'] {
  if (!document) return undefined;
  if (document.type === 'homeworkAnswer') {
    const current = questionFromAnswerNode(document);
    const question = current ? transform(current) : transform(document.attrs?.question);
    const normalized = normalizeQuestion(question);
    return normalized ? answerDocumentNode(normalized) : { ...document, attrs: { question } };
  }
  return document.content
    ? { ...document, content: document.content.map((child) => mapAnswers(child, transform)!) }
    : document;
}

export const rebuildHomeworkDocument = (content: HomeworkContent): JSONContent => {
  const instruction = content.instruction?.content ?? [];
  return {
    type: 'doc',
    content: [
      ...(instruction.length ? instruction : [{ type: 'paragraph' }]),
      ...content.questions.map((question) => answerDocumentNode(question)),
    ],
  };
};

export const cloneHomeworkContent = (content: HomeworkContent): HomeworkContent => {
  const normalized = normalizeHomeworkContent(content);
  const copies = new Map<string, HomeworkQuestion>();
  const questions = normalized.questions.map((question) => {
    const copy = duplicateQuestion(question);
    copies.set(question.id, copy);
    return copy;
  });
  const next = {
    ...normalized,
    instruction: cloneDocument(normalized.instruction),
    cover: normalized.cover ? { ...normalized.cover } : null,
    questions,
  };
  return {
    ...next,
    document: normalized.document
      ? mapAnswers(structuredClone(normalized.document), (question) => {
          return copies.get(question.id) ?? duplicateQuestion(question);
        })
      : rebuildHomeworkDocument(next),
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
    maxScore:
      typeof question.maxScore === 'number' && question.maxScore > 0
        ? question.maxScore
        : undefined,
    prompt: isJsonDocument(question.prompt)
      ? question.prompt
      : htmlToDocument(typeof question.promptHtml === 'string' ? question.promptHtml : ''),
  };
};

const collectAnswerNodes = (node: JSONContent | undefined, into: HomeworkQuestion[]) => {
  if (!node) return;
  if (node.type === 'homeworkAnswer') {
    const question = questionFromAnswerNode(node);
    if (question) into.push(question);
    return;
  }
  node.content?.forEach((child) => collectAnswerNodes(child, into));
};

const stripAnswerNodes = (node: JSONContent): JSONContent | null => {
  if (node.type === 'homeworkAnswer') return null;
  if (!node.content) return node;
  const content = node.content.flatMap((child) => {
    const next = stripAnswerNodes(child);
    return next ? [next] : [];
  });
  return { ...node, content };
};

const extractInstruction = (document: JSONContent | undefined): JSONContent => {
  if (!document) return createEmptyDocument();
  const stripped = stripAnswerNodes(document);
  if (!stripped || stripped.type !== 'doc') return createEmptyDocument();
  return stripped.content?.length ? stripped : createEmptyDocument();
};

const normalizeCover = (value: unknown): HomeworkCover | null => {
  if (!value || typeof value !== 'object') return null;
  const cover = value as Record<string, unknown>;
  if (!isHomeworkCoverKind(cover.kind)) return null;
  const position =
    typeof cover.position === 'number' && Number.isFinite(cover.position)
      ? Math.min(100, Math.max(0, cover.position))
      : 50;
  return {
    kind: cover.kind,
    id: typeof cover.id === 'string' ? cover.id : undefined,
    url: typeof cover.url === 'string' ? cover.url : undefined,
    position,
  };
};

export const questionPromptText = (question: HomeworkQuestion) =>
  documentToPlainText(question.prompt) || promptPlainText(question.promptHtml);

export const hasHomeworkBody = (content: HomeworkContent) =>
  !isDocumentEmpty(content.instruction) ||
  content.questions.some(
    (question) =>
      questionPromptText(question) || question.type === 'file' || question.options.length,
  );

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
  const documentQuestions: HomeworkQuestion[] = [];
  collectAnswerNodes(document, documentQuestions);
  const storedInstruction = isJsonDocument(content.instruction) ? content.instruction : null;
  const instruction =
    storedInstruction && !isDocumentEmpty(storedInstruction)
      ? storedInstruction
      : document
        ? extractInstruction(document)
        : (storedInstruction ??
          htmlToDocument(
            typeof content.descriptionHtml === 'string' ? content.descriptionHtml : '',
          ));
  return {
    document,
    instruction,
    icon: typeof content.icon === 'string' && content.icon ? content.icon : null,
    cover: normalizeCover(content.cover),
    timeLimit:
      typeof time === 'number' && Number.isInteger(time) && time >= 1
        ? Math.min(HOMEWORK_TIME_LIMIT_MAX_MINUTES, time)
        : null,
    reveal:
      reveal === 'completion' || reveal === 'never' || reveal === 'review'
        ? reveal
        : content.showCorrectAnswers === true
          ? 'completion'
          : content.showCorrectAnswers === false
            ? 'never'
            : 'review',
    descriptionHtml: typeof content.descriptionHtml === 'string' ? content.descriptionHtml : '',
    questions: documentQuestions.length ? documentQuestions : questions,
    scoring: content.scoring === true,
    estimatedMinutes:
      typeof minutes === 'number' && Number.isFinite(minutes) && minutes > 0
        ? Math.min(600, Math.round(minutes))
        : null,
    allowRetake: content.allowRetake === true,
    maxAttempts:
      typeof content.maxAttempts === 'number' &&
      Number.isInteger(content.maxAttempts) &&
      content.maxAttempts >= HOMEWORK_ATTEMPTS_MIN &&
      content.maxAttempts <= HOMEWORK_ATTEMPTS_MAX
        ? content.maxAttempts
        : null,
  };
};

export const canStartHomeworkAttempt = (
  content: Pick<HomeworkContent, 'allowRetake' | 'maxAttempts'>,
  previousAttempts: number,
  previousFinished: boolean,
) => {
  if (previousAttempts <= 0) return true;
  if (!previousFinished || !content.allowRetake) return false;
  return content.maxAttempts == null || previousAttempts < content.maxAttempts;
};

export const normalizeHomeworkDraft = (draft: HomeworkDraft): HomeworkDraft => ({
  title: draft.title.trim().slice(0, HOMEWORK_TITLE_MAX),
  description: draft.description.trim().slice(0, HOMEWORK_DESCRIPTION_MAX),
  content: draft.content,
});
