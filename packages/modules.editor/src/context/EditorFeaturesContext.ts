import { createContext, useContext } from 'react';

export type EditorFeatures = {
  exercise: boolean;
  mathBank: boolean;
};

export const DEFAULT_EDITOR_FEATURES: EditorFeatures = {
  exercise: true,
  mathBank: true,
};

export const EditorFeaturesContext = createContext<EditorFeatures>(DEFAULT_EDITOR_FEATURES);

export const useEditorFeatures = (): EditorFeatures => useContext(EditorFeaturesContext);
