import Image from '@tiptap/extension-image';
import { Mathematics } from '@tiptap/extension-mathematics';
import { TextAlign } from '@tiptap/extension-text-align';
import { Placeholder } from '@tiptap/extensions';
import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { MoveBlockKeyboard } from 'modules.editor/blocks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Answer, Material, initialDocument } from './document';
import { tables } from './tables';
import type { HomeworkContent } from './types';
export function useHomeworkDocument(
  content: HomeworkContent,
  editable: boolean,
  onChange: () => void,
) {
  const { t } = useTranslation('homeworkEditor');
  const [extensions] = useState(() => [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },

      horizontalRule: false,
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      },
    }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Image.configure({ allowBase64: true }),
    Placeholder.configure({ placeholder: t('promptPlaceholder') }),
    Mathematics.configure({ katexOptions: { throwOnError: false } }),
    MoveBlockKeyboard,
    Material,
    ...tables,
    Answer.configure({ warn: (key) => toast.error(t(key)) }),
  ]);
  const [value] = useState(() => initialDocument(content, extensions));
  return useEditor({
    extensions,
    editable,
    content: value,
    autofocus:
      editable && !content.document && !content.descriptionHtml && !content.questions.length
        ? 'start'
        : false,
    editorProps: { attributes: { class: 'homework-rich' } },
    shouldRerenderOnTransaction: false,
    onUpdate: onChange,
  });
}
