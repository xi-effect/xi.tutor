import { useCallback, useEffect, useState } from 'react';
import { useYjsContext } from './useYjsContext';
import { NOTE_ICON_KEY } from '../note/types';

const readIcon = (value: unknown) => (typeof value === 'string' && value ? value : null);

export const useNoteIcon = () => {
  const { noteMetaMap, isReadOnly } = useYjsContext();
  const [icon, setIconState] = useState(() => readIcon(noteMetaMap.get(NOTE_ICON_KEY)));

  useEffect(() => {
    const sync = () => setIconState(readIcon(noteMetaMap.get(NOTE_ICON_KEY)));
    sync();
    noteMetaMap.observe(sync);
    return () => noteMetaMap.unobserve(sync);
  }, [noteMetaMap]);

  const setIcon = useCallback(
    (next: string | null) => {
      if (isReadOnly) return;
      noteMetaMap.set(NOTE_ICON_KEY, next ?? '');
      setIconState(next);
    },
    [isReadOnly, noteMetaMap],
  );

  return { icon, setIcon };
};
