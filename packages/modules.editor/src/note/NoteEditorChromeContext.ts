import { createContext, useContext } from 'react';

export type NoteEditorChrome = {
  title: string;
  canEditTitle: boolean;
  onTitleCommit: (title: string) => Promise<void> | void;
};

export const NoteEditorChromeContext = createContext<NoteEditorChrome | null>(null);

export const useNoteEditorChrome = () => useContext(NoteEditorChromeContext);
