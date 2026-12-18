import { type ReactNode } from 'react';
import { renderLatexHtml } from '../../utils/renderLatex';
import { isDocumentEmpty } from '../model/document';
import type { PersonalDocument } from '../model/types';

type PreviewNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type?: string }[];
  content?: PreviewNode[];
};

type PersonalStatementPreviewProps = {
  document: PersonalDocument;
  className?: string;
};

const latexOf = (node: PreviewNode): string =>
  typeof node.attrs?.latex === 'string' ? node.attrs.latex : '';

const withMarks = (node: ReactNode, marks: PreviewNode['marks']): ReactNode =>
  (marks ?? []).reduce<ReactNode>((current, mark) => {
    if (mark.type === 'bold') {
      return <strong>{current}</strong>;
    }
    if (mark.type === 'italic') {
      return <em>{current}</em>;
    }
    if (mark.type === 'underline') {
      return <u>{current}</u>;
    }
    if (mark.type === 'strike') {
      return <s>{current}</s>;
    }
    if (mark.type === 'code') {
      return <code>{current}</code>;
    }
    return current;
  }, node);

const renderNodes = (nodes: PreviewNode[] | undefined, keyPrefix: string): ReactNode[] =>
  (nodes ?? []).flatMap((node, index): ReactNode[] => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === 'text') {
      return [<span key={key}>{withMarks(node.text ?? '', node.marks)}</span>];
    }
    if (node.type === 'inlineMath' || node.type === 'blockMath') {
      const latex = latexOf(node);
      if (!latex) {
        return [];
      }
      return [
        <span
          key={key}
          className={node.type === 'blockMath' ? 'my-1 block overflow-x-auto' : 'inline'}
          dangerouslySetInnerHTML={{
            __html: renderLatexHtml(latex, node.type === 'blockMath'),
          }}
        />,
      ];
    }
    if (node.type === 'hardBreak') {
      return [<br key={key} />];
    }
    if (node.type === 'bulletList' || node.type === 'orderedList') {
      const items = node.content ?? [];
      return items.map((item, itemIndex) => (
        <span key={`${key}-${itemIndex}`}>
          {itemIndex > 0 || index > 0 ? <br /> : null}
          {node.type === 'orderedList' ? `${itemIndex + 1}. ` : '• '}
          {renderNodes(item.content, `${key}-${itemIndex}`)}
        </span>
      ));
    }
    const children = renderNodes(node.content, key);
    if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem') {
      return [
        <span key={key}>
          {index > 0 ? <br /> : null}
          {children}
        </span>,
      ];
    }
    return children;
  });

export const PersonalStatementPreview = ({
  document,
  className,
}: PersonalStatementPreviewProps) => {
  if (isDocumentEmpty(document)) {
    return null;
  }

  return <span className={className}>{renderNodes([document as PreviewNode], 'statement')}</span>;
};
