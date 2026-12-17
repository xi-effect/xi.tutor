import { generateJSON, Node, type Extensions, type JSONContent } from '@tiptap/core';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { duplicateQuestion, normalizeQuestion } from './model';
import { MAX_ANSWERS, MAX_OPTIONS, type HomeworkContent, type HomeworkQuestion } from './types';
import { QuestionCard } from './ui/QuestionCard';

export const answerNode = (question: HomeworkQuestion) => ({
  type: 'homeworkAnswer',
  attrs: { question },
});

export function initialDocument(content: HomeworkContent, extensions: Extensions): JSONContent {
  if (content.document) return content.document;
  const parse = (html: string) => (html ? (generateJSON(html, extensions).content ?? []) : []);
  const nodes = parse(content.descriptionHtml);
  for (const question of content.questions) {
    if (question.promptHtml.trim() !== '<p></p>') nodes.push(...parse(question.promptHtml));
    nodes.push(answerNode({ ...question, promptHtml: '' }));
  }
  return { type: 'doc', content: nodes.length ? nodes : [{ type: 'paragraph' }] };
}

export function answers(doc: PMNode) {
  const result: HomeworkQuestion[] = [];
  doc.descendants((node) => {
    if (node.type.name === 'homeworkAnswer') result.push(node.attrs.question);
    return !node.isTextblock;
  });
  return result;
}

function copyFragment(fragment: Fragment): Fragment {
  const children: PMNode[] = [];
  fragment.forEach((node) =>
    children.push(
      node.type.name === 'homeworkAnswer'
        ? node.type.create({ question: duplicateQuestion(node.attrs.question) })
        : node.isLeaf
          ? node
          : node.copy(copyFragment(node.content)),
    ),
  );
  return Fragment.fromArray(children);
}

export const Answer = Node.create<{ warn: (reason: 'answerLimit' | 'optionLimit') => void }>({
  name: 'homeworkAnswer',
  group: 'block',
  atom: true,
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
    return ['div', { 'data-hw-answer': JSON.stringify(node.attrs.question) }];
  },
  addNodeView() {
    return ReactNodeViewRenderer(QuestionCard);
  },
  addProseMirrorPlugins() {
    const warn = this.options.warn;
    const editor = this.editor;
    return [
      new Plugin({
        filterTransaction(tr, state) {
          if (!tr.docChanged) return true;
          if (!editor.isEditable) return false;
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
