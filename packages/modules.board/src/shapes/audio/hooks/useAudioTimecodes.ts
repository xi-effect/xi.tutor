import { useCallback } from 'react';
import { nanoid } from 'nanoid';
import { useEditor, type DrRichText } from '@ibodr/draw';
import { audioShapeHeightAfterCountChange } from '../AudioShape';
import type { AudioShape, AudioTimecode } from '../AudioShape';
import { emptyTimecodeLabel, replaceTimecodeLabel } from '../timecodeRichText';

export function useAudioTimecodes(shape: AudioShape, isTutor: boolean) {
  const editor = useEditor();

  const addTimecode = useCallback(
    (currentTime: number) => {
      const current = editor.getShape(shape.id) as AudioShape | undefined;
      if (!current) return;

      const tc: AudioTimecode = {
        id: nanoid(8),
        time: currentTime,
        label: emptyTimecodeLabel(),
        visibleToAll: isTutor ? (current.props.timecodesVisibleByDefault ?? true) : true,
        createdByStudent: !isTutor,
      };
      const next = [...current.props.timecodes, tc].sort((a, b) => a.time - b.time);
      editor.updateShape<AudioShape>({
        id: current.id,
        type: 'audio',
        props: {
          timecodes: next,
          h: audioShapeHeightAfterCountChange(
            current.props.h,
            current.props.timecodes.length,
            next.length,
          ),
        },
      });
    },
    [editor, shape.id, isTutor],
  );

  const removeTimecode = useCallback(
    (tcId: string) => {
      const current = editor.getShape(shape.id) as AudioShape | undefined;
      if (!current) return;

      const next = current.props.timecodes.filter((t) => t.id !== tcId);
      editor.updateShape<AudioShape>({
        id: current.id,
        type: 'audio',
        props: {
          timecodes: next,
          h: audioShapeHeightAfterCountChange(
            current.props.h,
            current.props.timecodes.length,
            next.length,
          ),
        },
      });
    },
    [editor, shape.id],
  );

  const updateTimecodeLabel = useCallback(
    (tcId: string, label: DrRichText) => {
      const current = editor.getShape(shape.id) as AudioShape | undefined;
      if (!current) return;

      const next = replaceTimecodeLabel(current.props.timecodes, tcId, label);
      if (!next) return;

      editor.updateShape<AudioShape>({
        id: current.id,
        type: 'audio',
        props: { timecodes: next },
      });
    },
    [editor, shape.id],
  );

  const toggleTimecodeVisibility = useCallback(
    (tcId: string) => {
      const current = editor.getShape(shape.id) as AudioShape | undefined;
      if (!current) return;

      const next = current.props.timecodes.map((t) =>
        t.id === tcId ? { ...t, visibleToAll: !t.visibleToAll } : t,
      );
      editor.updateShape<AudioShape>({
        id: current.id,
        type: 'audio',
        props: { timecodes: next },
      });
    },
    [editor, shape.id],
  );

  return {
    addTimecode,
    removeTimecode,
    updateTimecodeLabel,
    toggleTimecodeVisibility,
  };
}
