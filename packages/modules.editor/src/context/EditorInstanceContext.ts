import { createContext, useContext } from 'react';

export const EditorInstanceContext = createContext<string | null>(null);

export const useEditorInstanceId = (): string | null => useContext(EditorInstanceContext);
