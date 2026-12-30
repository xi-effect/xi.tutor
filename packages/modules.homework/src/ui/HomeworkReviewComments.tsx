import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@xipkg/button';
import { Popover, PopoverContent, PopoverTrigger } from '@xipkg/popover';
import { Textarea } from '@xipkg/textarea';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import type { HomeworkReviewCommentThread, HomeworkReviewContext } from '../previewContext';

const formatTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export function HomeworkCommentThreadView({
  thread,
  canReply,
  onReply,
}: {
  thread: HomeworkReviewCommentThread;
  canReply: boolean;
  onReply: (text: string) => void;
}) {
  const { t } = useTranslation('homeworkEditor');
  const [draft, setDraft] = useState('');

  return (
    <div className="flex w-72 flex-col gap-2">
      {thread.quote ? (
        <p className="bg-background-subtle text-text-secondary m-0 rounded-lg px-2 py-1 text-xs">
          {thread.quote}
        </p>
      ) : null}
      {thread.messages.map((message) => (
        <div key={message.id} className="flex flex-col gap-0.5">
          <p className="text-text-secondary m-0 text-xs">
            {message.authorName} · {formatTime(message.createdAt)}
          </p>
          <p className="text-text-primary m-0 text-sm whitespace-pre-wrap">{message.text}</p>
        </div>
      ))}
      {canReply ? (
        <div className="flex flex-col gap-2">
          <Textarea
            rows={2}
            value={draft}
            placeholder={t('grading.commentPlaceholder')}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button
            type="button"
            size="s"
            disabled={!draft.trim()}
            onClick={() => {
              onReply(draft.trim());
              setDraft('');
            }}
          >
            {t('grading.send')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function HomeworkReviewAnswerText({
  questionId,
  text,
  review,
}: {
  questionId: string;
  text: string;
  review: HomeworkReviewContext;
}) {
  const { t } = useTranslation('homeworkEditor');
  const rootRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<{ start: number; end: number; quote: string } | null>(
    null,
  );
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [openThread, setOpenThread] = useState<string | null>(null);
  const threads = review.questions[questionId]?.threads ?? [];
  const ranges = threads.filter(
    (thread) => thread.start != null && thread.end != null && thread.end > thread.start,
  );

  const parts = useMemo(() => {
    const marks = [...ranges].sort((left, right) => (left.start ?? 0) - (right.start ?? 0));
    const nodes: Array<{ text: string; threadId?: string }> = [];
    let cursor = 0;
    marks.forEach((thread) => {
      const start = Math.max(cursor, thread.start ?? 0);
      const end = Math.min(text.length, thread.end ?? 0);
      if (start > cursor) nodes.push({ text: text.slice(cursor, start) });
      if (end > start) nodes.push({ text: text.slice(start, end), threadId: thread.id });
      cursor = Math.max(cursor, end);
    });
    if (cursor < text.length) nodes.push({ text: text.slice(cursor) });
    return nodes.length ? nodes : [{ text }];
  }, [ranges, text]);

  useEffect(() => {
    const onSelect = () => {
      if (composing) return;
      const root = rootRef.current;
      const current = window.getSelection();
      if (!root || !current || current.isCollapsed || !review.canGrade) {
        setSelection(null);
        return;
      }
      if (!root.contains(current.anchorNode) || !root.contains(current.focusNode)) {
        setSelection(null);
        return;
      }
      const range = current.getRangeAt(0);
      const pre = range.cloneRange();
      pre.selectNodeContents(root);
      pre.setEnd(range.startContainer, range.startOffset);
      const start = pre.toString().length;
      const quote = range.toString();
      if (!quote.trim()) {
        setSelection(null);
        return;
      }
      setSelection({ start, end: start + quote.length, quote });
    };
    document.addEventListener('selectionchange', onSelect);
    return () => document.removeEventListener('selectionchange', onSelect);
  }, [composing, review.canGrade]);

  return (
    <div className="relative">
      <div
        ref={rootRef}
        className="text-text-primary text-sm leading-6 whitespace-pre-wrap"
        data-review-answer={questionId}
      >
        {parts.map((part, index) =>
          part.threadId ? (
            <Popover
              key={`${part.threadId}-${index}`}
              open={openThread === part.threadId}
              onOpenChange={(open) => setOpenThread(open ? part.threadId! : null)}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="bg-status-info-background text-text-primary cursor-pointer rounded-sm px-0.5"
                >
                  {part.text}
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="p-3">
                <HomeworkCommentThreadView
                  thread={threads.find((thread) => thread.id === part.threadId)!}
                  canReply={review.canGrade}
                  onReply={(reply) =>
                    review.onAddComment({
                      questionId,
                      threadId: part.threadId,
                      text: reply,
                    })
                  }
                />
              </PopoverContent>
            </Popover>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </div>
      {selection && review.canGrade && !composing ? (
        <Button
          type="button"
          size="s"
          className="mt-2 h-8 px-2 text-xs"
          onClick={() => setComposing(true)}
        >
          {t('grading.comment')}
        </Button>
      ) : null}
      {composing && selection ? (
        <div className="border-border-default bg-background-surface mt-2 flex flex-col gap-2 rounded-xl border p-2">
          <p className="text-text-secondary m-0 text-xs">{selection.quote}</p>
          <Textarea
            rows={2}
            value={draft}
            placeholder={t('grading.commentPlaceholder')}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="s"
              variant="none"
              onClick={() => {
                setDraft('');
                setComposing(false);
                setSelection(null);
              }}
            >
              {t('grading.cancel')}
            </Button>
            <Button
              type="button"
              size="s"
              disabled={!draft.trim()}
              onClick={() => {
                review.onAddComment({
                  questionId,
                  text: draft.trim(),
                  quote: selection.quote,
                  start: selection.start,
                  end: selection.end,
                });
                setDraft('');
                setComposing(false);
                setSelection(null);
                window.getSelection()?.removeAllRanges();
              }}
            >
              {t('grading.send')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function HomeworkQuestionCommentButton({
  questionId,
  review,
}: {
  questionId: string;
  review: HomeworkReviewContext;
}) {
  const { t } = useTranslation('homeworkEditor');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const threads = (review.questions[questionId]?.threads ?? []).filter(
    (thread) => thread.start == null,
  );
  const count = threads.reduce((sum, thread) => sum + thread.messages.length, 0);

  if (!review.canGrade && count === 0) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'text-text-secondary hover:text-text-primary inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs',
            count > 0 && 'text-text-link',
          )}
        >
          {t('grading.questionComment')}
          {count > 0 ? <span>{count}</span> : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-72 flex-col gap-2 p-3">
        {threads.map((thread) => (
          <HomeworkCommentThreadView
            key={thread.id}
            thread={thread}
            canReply={review.canGrade}
            onReply={(text) => review.onAddComment({ questionId, threadId: thread.id, text })}
          />
        ))}
        {review.canGrade ? (
          <>
            <Textarea
              rows={2}
              value={draft}
              placeholder={t('grading.commentPlaceholder')}
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button
              type="button"
              size="s"
              disabled={!draft.trim()}
              onClick={() => {
                review.onAddComment({ questionId, text: draft.trim() });
                setDraft('');
              }}
            >
              {t('grading.send')}
            </Button>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
