import { ReactNode, useId, useMemo } from 'react';
import type { JSONContent } from '@tiptap/core';
import { YjsContext } from '../context/YjsContext';
import { EditorInstanceContext } from '../context/EditorInstanceContext';
import {
  DEFAULT_EDITOR_FEATURES,
  EditorFeaturesContext,
  type EditorFeatures,
} from '../context/EditorFeaturesContext';
import { useLocalEditorStore } from '../hooks/useLocalEditorStore';

type LocalEditorProviderProps = {
  children: ReactNode;
  content: JSONContent;
  editable?: boolean;
  placeholder?: string;
  onChange?: (value: JSONContent) => void;
  features?: Partial<EditorFeatures>;
};

export const LocalEditorProvider = ({
  children,
  content,
  editable = true,
  placeholder,
  onChange,
  features,
}: LocalEditorProviderProps) => {
  const instanceId = useId();
  const store = useLocalEditorStore({
    instanceId,
    content,
    editable,
    placeholder,
    onChange,
  });
  const resolvedFeatures = useMemo(() => ({ ...DEFAULT_EDITOR_FEATURES, ...features }), [features]);

  return (
    <EditorInstanceContext.Provider value={instanceId}>
      <EditorFeaturesContext.Provider value={resolvedFeatures}>
        <YjsContext.Provider value={store}>{children}</YjsContext.Provider>
      </EditorFeaturesContext.Provider>
    </EditorInstanceContext.Provider>
  );
};
