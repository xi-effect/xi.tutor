import {
  LocalDocumentEditor,
  getCurrentBlock,
  insertContentRelativeToBlock,
  type EditorFeatures,
} from 'modules.editor';
import type { JSONContent } from '@tiptap/core';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Answer, Material, Option, answerNode, homeworkDocumentFromContent } from '../document';
import { createQuestion } from '../model';
import { MAX_ANSWERS, QUESTION_TYPES, type HomeworkContent } from '../types';
import { QUESTION_TYPE_ICONS } from './questionTypeIcons';
import './homeworkEditor.css';
import './promptEditor.css';

type HomeworkDocumentEditorProps = {
  content: HomeworkContent;
  onChange?: (value: JSONContent) => void;
  editable?: boolean;
};

export const HomeworkDocumentEditor = ({
  content,
  onChange,
  editable = true,
}: HomeworkDocumentEditorProps) => {
  const { t } = useTranslation('homeworkEditor');
  const initialValue = useMemo(() => homeworkDocumentFromContent(content), [content]);
  const extensions = useMemo(
    () => [Answer.configure({ warn: (key) => toast.error(t(key)) }), Option, Material],
    [t],
  );
  const features = useMemo<Partial<EditorFeatures>>(
    () => ({
      extraInsert: {
        label: t('responses'),
        items: QUESTION_TYPES.map((type) => ({
          id: type,
          label: t('types.' + type),
          Icon: QUESTION_TYPE_ICONS[type],
          onSelect: (editor, activeBlock) => {
            let answers = 0;
            editor.state.doc.descendants((node) => {
              if (node.type.name === 'homeworkAnswer') answers += 1;
              return true;
            });
            if (answers >= MAX_ANSWERS) {
              toast.error(t('answerLimit'));
              return;
            }
            insertContentRelativeToBlock(
              editor,
              answerNode(createQuestion(type)),
              getCurrentBlock(editor, activeBlock),
            );
          },
        })),
      },
    }),
    [t],
  );

  return (
    <div className={editable ? 'homework-task-editor is-editable' : 'homework-task-editor'}>
      <LocalDocumentEditor
        initialValue={initialValue}
        onChange={onChange}
        editable={editable}
        features={features}
        extensions={extensions}
      />
    </div>
  );
};
