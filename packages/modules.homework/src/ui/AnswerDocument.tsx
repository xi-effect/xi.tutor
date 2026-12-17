import { EditorContent } from '@tiptap/react';
import { useMemo, type ReactNode } from 'react';
import { useHomeworkDocument } from '../useHomeworkDocument';
import { PreviewContext } from '../previewContext';
import type { HomeworkContent, HomeworkQuestion } from '../types';

export function AnswerDocument({
  content,
  values,
  report,
  render,
}: {
  content: HomeworkContent;
  values: Record<string, string | string[]>;
  report?: (id: string, filled: boolean) => void;
  render?: (q: HomeworkQuestion) => ReactNode;
}) {
  const editor = useHomeworkDocument(content, false, () => {});
  const context = useMemo(
    () => ({ values, report: report ?? (() => {}), render, reset: 0 }),
    [values, report, render],
  );
  return (
    <PreviewContext.Provider value={context}>
      <EditorContent editor={editor} className="homework-prompt" />
    </PreviewContext.Provider>
  );
}
