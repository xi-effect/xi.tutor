import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NOTE_TITLE_MAX } from '../../../note/types';
import { useNoteEditorChrome } from '../../../note/NoteEditorChromeContext';

export const NoteTitleField = () => {
  const { t } = useTranslation('editor');
  const chrome = useNoteEditorChrome();
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(chrome?.title ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(chrome?.title ?? '');
  }, [chrome?.title]);

  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [draft]);

  if (!chrome) {
    return null;
  }

  const commit = async () => {
    const next = draft.trim();
    if (!next) {
      setError(t('cover.titleRequired'));
      setDraft(chrome.title);
      return;
    }
    if (next.length > NOTE_TITLE_MAX) {
      setError(t('cover.titleMax'));
      return;
    }
    setError(null);
    if (next !== chrome.title) {
      await chrome.onTitleCommit(next);
    }
  };

  if (!chrome.canEditTitle) {
    return (
      <h1 className="text-text-primary mt-4 mb-5 text-[32px] leading-tight font-semibold">
        {chrome.title || t('cover.titlePlaceholder')}
      </h1>
    );
  }

  return (
    <>
      <label className="sr-only" htmlFor="note-title">
        {t('cover.titlePlaceholder')}
      </label>
      <textarea
        id="note-title"
        ref={titleRef}
        rows={1}
        maxLength={NOTE_TITLE_MAX}
        value={draft}
        placeholder={t('cover.titlePlaceholder')}
        className="text-text-primary placeholder:text-text-disabled mt-4 mb-5 w-full resize-none overflow-hidden bg-transparent text-[32px] leading-tight font-semibold outline-none"
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onBlur={() => {
          void commit();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      {error ? <p className="text-text-danger -mt-4 mb-4 text-xs leading-4">{error}</p> : null}
    </>
  );
};
