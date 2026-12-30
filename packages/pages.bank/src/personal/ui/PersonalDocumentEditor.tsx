import { LocalDocumentEditor, type EditorFeatures } from 'modules.editor';
import type { PersonalDocument } from '../model/types';

const PERSONAL_EDITOR_FEATURES: Partial<EditorFeatures> = {
  exercise: false,
  mathBank: false,
};

type PersonalDocumentEditorProps = {
  initialValue: PersonalDocument;
  onChange?: (value: PersonalDocument) => void;
  placeholder?: string;
  editable?: boolean;
};

export const PersonalDocumentEditor = ({
  initialValue,
  onChange,
  placeholder,
  editable = true,
}: PersonalDocumentEditorProps) => (
  <LocalDocumentEditor
    initialValue={initialValue}
    onChange={onChange}
    placeholder={placeholder}
    editable={editable}
    features={PERSONAL_EDITOR_FEATURES}
  />
);
