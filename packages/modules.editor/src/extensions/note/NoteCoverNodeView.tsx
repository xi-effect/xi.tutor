import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { coverFromNodeAttrs } from '../../note/coverAttrs';
import { useYjsContext } from '../../hooks/useYjsContext';
import { NoteCoverView } from '../../ui/components/note/NoteCoverView';
import { useNoteCoverUiStore } from '../../store/noteCoverUiStore';
import { removeEditorCover, setEditorCover } from '../../utils/noteCoverCommands';

export const NoteCoverNodeView = ({ node }: NodeViewProps) => {
  const { editor, isReadOnly } = useYjsContext();
  const cover = coverFromNodeAttrs(node.attrs);
  const setPickerOpen = useNoteCoverUiStore((state) => state.setPickerOpen);

  if (!cover || !editor) {
    return <NodeViewWrapper className="node-noteCover" />;
  }

  return (
    <NodeViewWrapper className="node-noteCover" contentEditable={false}>
      <NoteCoverView
        cover={cover}
        editable={!isReadOnly}
        onChange={(next) => setEditorCover(editor, next)}
        onReplace={() => setPickerOpen(true)}
        onRemove={() => removeEditorCover(editor)}
      />
    </NodeViewWrapper>
  );
};
