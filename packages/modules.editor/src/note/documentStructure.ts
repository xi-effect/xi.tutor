import type { Node as ProseMirrorNode, Schema } from '@tiptap/pm/model';
import { Fragment } from '@tiptap/pm/model';
import type { Transaction } from '@tiptap/pm/state';
import { NOTE_CHROME_NODE, NOTE_COVER_NODE } from './types';

export const isNoteChromeNode = (node: ProseMirrorNode | null | undefined) =>
  node?.type.name === NOTE_CHROME_NODE;

export const isNoteCoverNode = (node: ProseMirrorNode | null | undefined) =>
  node?.type.name === NOTE_COVER_NODE;

export const isNoteMetaNode = (node: ProseMirrorNode | null | undefined) =>
  isNoteChromeNode(node) || isNoteCoverNode(node);

const childrenOf = (doc: ProseMirrorNode) => {
  const children: ProseMirrorNode[] = [];
  doc.forEach((node) => children.push(node));
  return children;
};

export const findNoteCover = (
  doc: ProseMirrorNode,
): { node: ProseMirrorNode; pos: number } | null => {
  let found: { node: ProseMirrorNode; pos: number } | null = null;
  doc.forEach((node, pos) => {
    if (!found && isNoteCoverNode(node)) {
      found = { node, pos };
    }
  });
  return found;
};

export const noteDocumentNeedsChrome = (schema: Schema) => Boolean(schema.nodes[NOTE_CHROME_NODE]);

export const buildNormalizedNoteContent = (doc: ProseMirrorNode, schema: Schema) => {
  const chromeType = schema.nodes[NOTE_CHROME_NODE];
  if (!chromeType) {
    return null;
  }

  const children = childrenOf(doc);
  const covers = children.filter(isNoteCoverNode);
  const chromes = children.filter(isNoteChromeNode);
  const rest = children.filter((node) => !isNoteMetaNode(node));
  const next = [
    ...(covers[0] ? [covers[0]] : []),
    chromes[0] ?? chromeType.create(),
    ...(rest.length > 0 ? rest : [schema.nodes.paragraph.create()]),
  ];

  const unchanged =
    next.length === children.length && next.every((node, index) => node === children[index]);

  return unchanged ? null : Fragment.fromArray(next);
};

export const ensureNoteDocumentStructure = (tr: Transaction, schema: Schema) => {
  const next = buildNormalizedNoteContent(tr.doc, schema);
  if (!next) {
    return null;
  }

  tr.replaceWith(0, tr.doc.content.size, next);
  tr.setMeta('addToHistory', false);
  tr.setMeta('noteStructure', true);
  return tr;
};
