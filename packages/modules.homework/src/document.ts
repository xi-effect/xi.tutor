import { generateJSON, Node, type Extensions, type JSONContent } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, type EditorState, type Transaction } from '@tiptap/pm/state';
import { ReactNodeViewRenderer } from '@tiptap/react';
import {
  answerDocumentNode,
  duplicateQuestion,
  normalizeQuestion,
  questionFromAnswerNode,
} from './model';
import { documentToPlainText, isDocumentEmpty } from './model/document';
import {
  isChoiceQuestionType,
  MAX_ANSWERS,
  MAX_OPTIONS,
  type HomeworkContent,
  type HomeworkOption,
  type HomeworkQuestion,
} from './types';
import { HomeworkOptionCard } from './ui/HomeworkOptionCard';
import { QuestionCard } from './ui/QuestionCard';

export { optionNode } from './model';

export const answerNode = (question: HomeworkQuestion) => answerDocumentNode(question);

const parseHtml = (html: string, extensions: Extensions) =>
  html ? (generateJSON(html, extensions).content ?? []) : [];

const questionHasPrompt = (question: HomeworkQuestion) =>
  !isDocumentEmpty(question.prompt) ||
  Boolean(question.promptHtml.trim() && question.promptHtml.trim() !== '<p></p>');

const questionPromptNodes = (question: HomeworkQuestion, extensions: Extensions): JSONContent[] => {
  if (!isDocumentEmpty(question.prompt)) return question.prompt?.content ?? [];
  const html = question.promptHtml.trim();
  if (html && html !== '<p></p>') return parseHtml(html, extensions);
  return [];
};

export function withAnswerOptions(node: JSONContent): JSONContent {
  if (node.type === 'homeworkAnswer') {
    const question = questionFromAnswerNode(node);
    return question ? answerDocumentNode(question) : node;
  }
  if (!node.content) return node;
  return { ...node, content: node.content.map(withAnswerOptions) };
}

export function initialDocument(content: HomeworkContent, extensions: Extensions): JSONContent {
  const hasPromptText = content.questions.some(questionHasPrompt);
  if (content.document && !hasPromptText) return withAnswerOptions(content.document);
  if (content.document) {
    const documentText = documentToPlainText(content.document);
    const promptsAlreadyInDocument = content.questions.every((question) => {
      const prompt =
        documentToPlainText(question.prompt) ||
        question.promptHtml
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      return !prompt || documentText.includes(prompt);
    });
    if (promptsAlreadyInDocument) return withAnswerOptions(content.document);
  }

  const nodes: JSONContent[] = [];
  if (content.instruction?.content?.length && !isDocumentEmpty(content.instruction)) {
    nodes.push(...content.instruction.content);
  } else {
    nodes.push(...parseHtml(content.descriptionHtml, extensions));
  }
  for (const question of content.questions) {
    nodes.push(...questionPromptNodes(question, extensions));
    nodes.push(answerNode({ ...question, promptHtml: '' }));
  }
  return { type: 'doc', content: nodes.length ? nodes : [{ type: 'paragraph' }] };
}

export function homeworkDocumentFromContent(content: HomeworkContent): JSONContent {
  return initialDocument(content, [StarterKit, Answer, Option, Material]);
}

export function questionsFromJson(document: JSONContent | undefined): HomeworkQuestion[] {
  const result: HomeworkQuestion[] = [];
  const walk = (node?: JSONContent) => {
    if (!node) return;
    if (node.type === 'homeworkAnswer') {
      const question = questionFromAnswerNode(node);
      if (question) result.push(question);
      return;
    }
    node.content?.forEach(walk);
  };
  walk(document);
  return result;
}

export function questionFromPmAnswer(node: PMNode): HomeworkQuestion | null {
  const question = normalizeQuestion(node.attrs.question);
  if (!question) return null;
  const options: HomeworkOption[] = [];
  node.forEach((child) => {
    if (child.type.name !== 'homeworkOption') return;
    options.push({
      id: typeof child.attrs.id === 'string' ? child.attrs.id : '',
      text: typeof child.attrs.text === 'string' ? child.attrs.text : '',
      isCorrect: child.attrs.isCorrect === true,
    });
  });
  if (!isChoiceQuestionType(question.type)) return { ...question, options: [] };
  if (node.childCount === 0) return question;
  return normalizeQuestion({ ...question, options });
}

export function answers(doc: PMNode) {
  const result: HomeworkQuestion[] = [];
  doc.descendants((node) => {
    if (node.type.name === 'homeworkAnswer') {
      const question = questionFromPmAnswer(node);
      if (question) result.push(question);
      return false;
    }
    return true;
  });
  return result;
}

function optionNodes(node: PMNode, question: HomeworkQuestion) {
  return question.options.map((option) =>
    node.type.schema.nodes.homeworkOption.create({
      id: option.id,
      text: option.text,
      isCorrect: option.isCorrect,
    }),
  );
}

function copyFragment(fragment: Fragment): Fragment {
  const children: PMNode[] = [];
  fragment.forEach((node) => {
    if (node.type.name === 'homeworkAnswer') {
      const current = questionFromPmAnswer(node) ?? node.attrs.question;
      const question = duplicateQuestion(current);
      children.push(
        node.type.create(
          { question },
          isChoiceQuestionType(question.type) ? optionNodes(node, question) : undefined,
        ),
      );
      return;
    }
    children.push(node.isLeaf ? node : node.copy(copyFragment(node.content)));
  });
  return Fragment.fromArray(children);
}

function optionsEqual(left: HomeworkOption[], right: HomeworkOption[]) {
  return (
    left.length === right.length &&
    left.every(
      (option, index) =>
        option.id === right[index]?.id &&
        option.text === right[index]?.text &&
        option.isCorrect === right[index]?.isCorrect,
    )
  );
}

function repairAnswers(state: EditorState): Transaction | null {
  const jobs: Array<{ pos: number; node: PMNode }> = [];
  state.doc.descendants((node, pos) => {
    if (node.type.name === 'homeworkAnswer') {
      jobs.push({ pos, node });
      return false;
    }
    return true;
  });
  if (!jobs.length) return null;

  let tr = state.tr;
  let changed = false;
  for (const job of jobs.reverse()) {
    const pos = tr.mapping.map(job.pos);
    const node = tr.doc.nodeAt(pos);
    if (!node || node.type.name !== 'homeworkAnswer') continue;
    const question = questionFromPmAnswer(node);
    if (!question) continue;

    if (isChoiceQuestionType(question.type) && node.childCount === 0 && question.options.length) {
      tr = tr.replaceWith(pos + 1, pos + 1, optionNodes(node, question));
      changed = true;
    }

    const current = tr.doc.nodeAt(pos);
    const synced = current ? questionFromPmAnswer(current) : null;
    if (!synced) continue;
    const stored = normalizeQuestion(current?.attrs.question);
    if (!stored || !optionsEqual(stored.options, synced.options)) {
      tr = tr.setNodeMarkup(pos, undefined, { question: synced });
      changed = true;
    }
  }
  return changed ? tr.setMeta('addToHistory', false) : null;
}

function separateAdjacentAnswers(state: EditorState): Transaction | null {
  const paragraph = state.schema.nodes.paragraph;
  if (!paragraph) return null;
  const inserts: number[] = [];
  let offset = 0;
  for (let index = 0; index < state.doc.childCount - 1; index += 1) {
    const child = state.doc.child(index);
    offset += child.nodeSize;
    const next = state.doc.child(index + 1);
    if (child.type.name === 'homeworkAnswer' && next.type.name === 'homeworkAnswer') {
      inserts.push(offset);
    }
  }
  if (!inserts.length) return null;
  let tr = state.tr;
  for (const pos of inserts.reverse()) {
    tr = tr.insert(pos, paragraph.create());
  }
  return tr.setMeta('addToHistory', false);
}

function normalizeAnswerDocument(state: EditorState): Transaction | null {
  const repaired = repairAnswers(state);
  const nextState = repaired ? state.apply(repaired) : state;
  const separated = separateAdjacentAnswers(nextState);
  if (!repaired) return separated;
  if (!separated) return repaired;
  let combined = repaired;
  for (const step of separated.steps) {
    combined = combined.step(step);
  }
  return combined.setMeta('addToHistory', false);
}

function hasOrphanOption(doc: PMNode) {
  let orphan = false;
  doc.descendants((node, pos) => {
    if (node.type.name !== 'homeworkOption') return true;
    if (doc.resolve(pos).parent.type.name !== 'homeworkAnswer') orphan = true;
    return false;
  });
  return orphan;
}

function hasEmptyChoice(doc: PMNode) {
  let empty = false;
  doc.descendants((node) => {
    if (node.type.name !== 'homeworkAnswer') return true;
    const question = normalizeQuestion(node.attrs.question);
    if (question && isChoiceQuestionType(question.type) && node.childCount === 0) {
      empty = true;
    }
    return false;
  });
  return empty;
}

export const Option = Node.create({
  name: 'homeworkOption',
  group: 'homeworkOption',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      id: { default: '' },
      text: { default: '' },
      isCorrect: { default: false },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'div[data-hw-option]',
        getAttrs: (element) => ({
          id: element.getAttribute('data-hw-option') ?? '',
          text: element.textContent ?? '',
          isCorrect: element.getAttribute('data-correct') === 'true',
        }),
      },
    ];
  },
  renderHTML({ node }) {
    return [
      'div',
      {
        'data-hw-option': String(node.attrs.id ?? ''),
        'data-correct': node.attrs.isCorrect ? 'true' : 'false',
      },
      String(node.attrs.text ?? ''),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(HomeworkOptionCard);
  },
});

export const Answer = Node.create<{ warn: (reason: 'answerLimit' | 'optionLimit') => void }>({
  name: 'homeworkAnswer',
  group: 'block',
  content: 'homeworkOption*',
  defining: true,
  isolating: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return { question: { default: null, rendered: false } };
  },
  parseHTML() {
    return [
      {
        tag: 'div[data-hw-answer]',
        getAttrs: (element) => {
          try {
            const question = normalizeQuestion(
              JSON.parse(element.getAttribute('data-hw-answer') ?? ''),
            );
            return question ? { question } : false;
          } catch {
            return false;
          }
        },
      },
    ];
  },
  renderHTML({ node }) {
    return ['div', { 'data-hw-answer': JSON.stringify(node.attrs.question) }, 0];
  },
  addNodeView() {
    return ReactNodeViewRenderer(QuestionCard);
  },
  onCreate() {
    if (!this.editor.isEditable) return;
    const tr = normalizeAnswerDocument(this.editor.state);
    if (tr) this.editor.view.dispatch(tr);
  },
  addProseMirrorPlugins() {
    const warn = this.options.warn;
    const editor = this.editor;
    return [
      new Plugin({
        filterTransaction(tr, state) {
          if (!tr.docChanged) return true;
          if (!editor.isEditable) return false;
          if (hasOrphanOption(tr.doc)) return false;
          if (hasEmptyChoice(tr.doc) && !hasEmptyChoice(state.doc)) return false;
          const next = answers(tr.doc);
          if (next.length > MAX_ANSWERS && next.length > answers(state.doc).length) {
            warn('answerLimit');
            return false;
          }
          if (
            next.some(
              (q) =>
                q.options.length > MAX_OPTIONS &&
                !answers(state.doc).some(
                  (old) => old.id === q.id && old.options.length >= q.options.length,
                ),
            )
          ) {
            warn('optionLimit');
            return false;
          }
          return true;
        },
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          return normalizeAnswerDocument(newState);
        },
        props: {
          transformPasted(slice, view) {
            if (view.dragging?.move) return slice;
            return new Slice(copyFragment(slice.content), slice.openStart, slice.openEnd);
          },
          handleDOMEvents: {
            copy(view, event) {
              if (editor.isEditable || (event.target as HTMLElement).closest('input,textarea'))
                return false;
              const { from, to } = view.state.selection;
              if (from === to) return false;
              event.clipboardData?.setData(
                'text/plain',
                view.state.doc.textBetween(from, to, '\n'),
              );
              event.preventDefault();
              return true;
            },
          },
        },
      }),
    ];
  },
});

// Local prototype only. Never navigate to an arbitrary URI from a pasted document.
export const Material = Node.create({
  name: 'homeworkMaterial',
  group: 'block',
  atom: true,
  addAttributes() {
    return { filename: { default: '' }, data: { default: '' } };
  },
  parseHTML() {
    return [
      {
        tag: 'a[data-material]',
        getAttrs: (el) => ({ filename: el.textContent, data: el.getAttribute('href') }),
      },
    ];
  },
  renderHTML({ node }) {
    const { filename, data } = node.attrs;
    return [
      'a',
      {
        'data-material': '',
        download: String(filename),
        href:
          typeof data === 'string' && data.startsWith('data:application/octet-stream;base64,')
            ? data
            : null,
      },
      String(filename),
    ];
  },
});
