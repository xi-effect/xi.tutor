import type { PersonalDocument } from './types';

type PersonalMark = { type?: string };

type PersonalNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: PersonalMark[];
  content?: PersonalNode[];
};

export const createEmptyDocument = (): PersonalDocument => ({
  type: 'doc',
  content: [{ type: 'paragraph' }],
});

const asNode = (value: PersonalDocument | PersonalNode | null | undefined): PersonalNode | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }
  return value;
};

const latexOf = (node: PersonalNode): string => {
  const latex = node.attrs?.latex;
  return typeof latex === 'string' ? latex : '';
};

export const documentToPlainText = (document: PersonalDocument | null | undefined): string => {
  const root = asNode(document);
  if (!root) {
    return '';
  }

  const parts: string[] = [];

  const walk = (node: PersonalNode) => {
    if (node.type === 'text' && node.text) {
      parts.push(node.text);
    }

    if (node.type === 'inlineMath' || node.type === 'blockMath') {
      const latex = latexOf(node);
      if (latex) {
        parts.push(latex);
      }
    }

    if (node.type === 'hardBreak') {
      parts.push('\n');
    }

    node.content?.forEach(walk);

    if (
      node.type === 'paragraph' ||
      node.type === 'heading' ||
      node.type === 'listItem' ||
      node.type === 'blockquote' ||
      node.type === 'codeBlock'
    ) {
      parts.push('\n');
    }
  };

  walk(root);
  return parts
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

const MEDIA_NODE_TYPES = new Set([
  'image',
  'file',
  'pdf',
  'audio',
  'presentation',
  'embed',
  'activity',
]);

export const documentHasMedia = (document: PersonalDocument | null | undefined): boolean => {
  const root = asNode(document);
  if (!root) {
    return false;
  }

  const walk = (node: PersonalNode): boolean => {
    if (node.type && MEDIA_NODE_TYPES.has(node.type)) {
      return true;
    }
    return Boolean(node.content?.some(walk));
  };

  return walk(root);
};

export const isDocumentEmpty = (document: PersonalDocument | null | undefined): boolean =>
  documentToPlainText(document).length === 0 && !documentHasMedia(document);

export const cloneDocument = (document: PersonalDocument | null | undefined): PersonalDocument => {
  if (!document) {
    return createEmptyDocument();
  }
  return structuredClone(document);
};
