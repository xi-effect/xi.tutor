import type { JSONContent } from '@tiptap/core';

type HomeworkNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: HomeworkNode[];
};

export const createEmptyDocument = (): JSONContent => ({
  type: 'doc',
  content: [{ type: 'paragraph' }],
});

const asNode = (value: JSONContent | HomeworkNode | null | undefined): HomeworkNode | null => {
  if (!value || typeof value !== 'object') {
    return null;
  }
  return value;
};

const latexOf = (node: HomeworkNode): string => {
  const latex = node.attrs?.latex;
  return typeof latex === 'string' ? latex : '';
};

export const documentToPlainText = (document: JSONContent | null | undefined): string => {
  const root = asNode(document);
  if (!root) {
    return '';
  }

  const parts: string[] = [];

  const walk = (node: HomeworkNode) => {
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
  'homeworkMaterial',
]);

export const documentHasMedia = (document: JSONContent | null | undefined): boolean => {
  const root = asNode(document);
  if (!root) {
    return false;
  }

  const walk = (node: HomeworkNode): boolean => {
    if (node.type && MEDIA_NODE_TYPES.has(node.type)) {
      return true;
    }
    return Boolean(node.content?.some(walk));
  };

  return walk(root);
};

export const isDocumentEmpty = (document: JSONContent | null | undefined): boolean =>
  documentToPlainText(document).length === 0 && !documentHasMedia(document);

export const cloneDocument = (document: JSONContent | null | undefined): JSONContent => {
  if (!document) {
    return createEmptyDocument();
  }
  return structuredClone(document);
};

export const htmlToDocument = (html: string): JSONContent => {
  const text = html
    .replace(/<span\b[^>]*\bdata-latex="([^"]*)"[^>]*>[\s\S]*?<\/span>/gi, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) {
    return createEmptyDocument();
  }

  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  };
};

export const isJsonDocument = (value: unknown): value is JSONContent =>
  Boolean(value && typeof value === 'object' && (value as JSONContent).type === 'doc');
