import type { Extensions, JSONContent } from '@tiptap/core';
import { EditorContent } from '@tiptap/react';
import { useEffect } from 'react';
import { LocalEditorProvider } from '../providers/LocalEditorProvider';
import { useYjsContext } from '../hooks/useYjsContext';
import { useEditorInstanceId } from '../context/EditorInstanceContext';
import { useInterfaceStore } from '../store/interfaceStore';
import type { EditorFeatures } from '../context/EditorFeaturesContext';
import { EditorToolkit } from './components/EditorToolkit';
import 'katex/dist/katex.min.css';
import './editor.css';

type LocalDocumentEditorProps = {
  initialValue: JSONContent;
  onChange?: (value: JSONContent) => void;
  placeholder?: string;
  editable?: boolean;
  className?: string;
  features?: Partial<EditorFeatures>;
  extensions?: Extensions;
};

const LocalDocumentEditorInner = ({
  editable,
  className,
}: {
  editable: boolean;
  className?: string;
}) => {
  const { editor, isReadOnly } = useYjsContext();
  const instanceId = useEditorInstanceId();
  const setOwnerId = useInterfaceStore((state) => state.setOwnerId);

  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }

    const handleFocus = () => {
      if (instanceId) {
        setOwnerId(instanceId);
      }
    };

    editor.on('focus', handleFocus);
    return () => {
      editor.off('focus', handleFocus);
    };
  }, [editor, instanceId, setOwnerId]);

  if (!editor) {
    return <div className="text-text-disabled min-h-16 px-2 py-3 text-sm">…</div>;
  }

  return (
    <div className={className ?? 'xi-editor relative w-full min-w-0 py-1'}>
      <EditorContent editor={editor} className="max-w-none focus:outline-none" />
      {editable ? <EditorToolkit editor={editor} isReadOnly={isReadOnly} /> : null}
    </div>
  );
};

export const LocalDocumentEditor = ({
  initialValue,
  onChange,
  placeholder,
  editable = true,
  className,
  features,
  extensions,
}: LocalDocumentEditorProps) => (
  <LocalEditorProvider
    content={initialValue}
    editable={editable}
    placeholder={placeholder}
    onChange={onChange}
    features={features}
    extensions={extensions}
  >
    <LocalDocumentEditorInner editable={editable} className={className} />
  </LocalEditorProvider>
);
