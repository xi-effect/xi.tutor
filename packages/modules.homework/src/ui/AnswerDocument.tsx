import { useMemo, type ReactNode } from 'react';
import { PreviewContext } from '../previewContext';
import type { HomeworkContent, HomeworkQuestion } from '../types';
import { HomeworkDocumentEditor } from './HomeworkDocumentEditor';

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
  const context = useMemo(
    () => ({ values, report: report ?? (() => {}), render, reset: 0 }),
    [values, report, render],
  );
  return (
    <PreviewContext.Provider value={context}>
      <HomeworkDocumentEditor content={content} editable={false} />
    </PreviewContext.Provider>
  );
}
