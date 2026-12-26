import { createContext, useContext, type ComponentType } from 'react';
import type { Editor } from '@tiptap/core';
import type { ActiveBlockT } from '../types/activeBlock';

export type EditorExtraInsertItem = {
  id: string;
  label: string;
  Icon?: ComponentType<{ className?: string; size?: 'sm' | 'lg' | 'default' }>;
  onSelect: (editor: Editor, activeBlock: ActiveBlockT | undefined) => void;
};

export type EditorFeatures = {
  exercise: boolean;
  mathBank: boolean;
  extraInsert?: {
    label: string;
    Icon?: ComponentType<{ className?: string; size?: 'sm' | 'lg' | 'default' }>;
    items: EditorExtraInsertItem[];
  } | null;
};

export const DEFAULT_EDITOR_FEATURES: EditorFeatures = {
  exercise: true,
  mathBank: true,
  extraInsert: null,
};

export const EditorFeaturesContext = createContext<EditorFeatures>(DEFAULT_EDITOR_FEATURES);

export const useEditorFeatures = (): EditorFeatures => useContext(EditorFeaturesContext);
