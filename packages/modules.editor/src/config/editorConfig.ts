import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import type { DecorationAttrs } from '@tiptap/pm/view';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { Placeholder } from '@tiptap/extensions';
import { Underline } from '@tiptap/extension-underline';
import { TextAlign } from '@tiptap/extension-text-align';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { UniqueID } from '@tiptap/extension-unique-id';
import i18n from 'i18next';
import * as Y from 'yjs';
import {
  AudioNode,
  CustomImage,
  MoveBlockKeyboard,
  NormalizeSelection,
  StorageQuotaGuard,
  FileNode,
  PdfNode,
  PresentationNode,
  ActivityNode,
  EmbedNode,
  NoteCoverNode,
  NoteChromeNode,
  NoteDocumentGuard,
} from '../extensions';
import { ExtraShortcuts } from '../extensions/extra-keyboard-shortcuts';
import 'highlight.js/styles/base16/atelier-cave-light.min.css';
import { CustomCodeNode } from '../extensions/code';
import { CommentMark } from '../extensions/comment/CommentMark';
import { ActiveCommentHighlight } from '../extensions/comment/activeCommentHighlight';
import { CommentNodeAnchor } from '../comments/CommentNodeAnchor';

/** Курсор в стиле доски: вертикальная линия + шильдик с именем */
function collaborationCaretRender(user: { name?: string; color?: string }): HTMLElement {
  const color = user.color ?? '#6b7280';
  const name = user.name ?? i18n.t('status.participant', { ns: 'editor' });

  const cursor = document.createElement('span');
  cursor.classList.add('collaboration-carets__caret', 'collaboration-cursor--board-style');
  cursor.setAttribute('style', `--collab-color: ${color}; border-color: ${color}`);

  const label = document.createElement('div');
  label.classList.add('collaboration-carets__label');
  label.setAttribute('style', `background-color: ${color}`);
  label.textContent = name;
  cursor.appendChild(label);

  return cursor;
}

/** Выделение в стиле Notion: полупрозрачный фон (поддержка HSL и hex) */
function collaborationSelectionRender(user: { name?: string; color?: string }): DecorationAttrs {
  const color = user.color ?? '#6b7280';
  return {
    class: 'collaboration-carets__selection',
    style: `background: color-mix(in srgb, ${color} 35%, transparent);`,
  };
}

export type GetExtensionsOptions = {
  placeholder?: string;
};

export const getExtensions = (
  provider: HocuspocusProvider | undefined,
  ydoc: Y.Doc | undefined,
  userData: { name: string; color: string } = {
    name: i18n.t('status.participant', { ns: 'editor' }),
    color: '#6b7280',
  },
  options?: GetExtensionsOptions,
) => {
  const base = [
    StarterKit.configure({
      link: {
        HTMLAttributes: {
          target: '_blank',
          rel: 'noopener noreferrer nofollow',
        },
        openOnClick: true,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: 'https',
      },
      // Отключаем undoRedo при совместном Y.Doc — Collaboration приносит свою реализацию,
      // конфликт двух history-плагинов вызывает infinite update loop
      undoRedo: ydoc ? false : undefined,

      // Отключаем некоторые расширения, которые будем настраивать отдельно
      horizontalRule: false,
      underline: false, // подключаем Underline отдельно ниже — иначе дубликат имени
      dropcursor: {
        width: 2,
        color: '#3b82f6',
      },
      codeBlock: false,
    }),
    CustomImage.configure({ allowBase64: false }),
    AudioNode,
    PdfNode,
    PresentationNode,
    FileNode,
    ActivityNode,
    EmbedNode,
    NoteCoverNode,
    NoteChromeNode,
    NoteDocumentGuard,
    Underline,
    TextAlign.configure({
      types: ['heading', 'paragraph'],
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    UniqueID.configure({
      types: [
        'paragraph',
        'bulletList',
        'orderedList',
        'listItem',
        'taskList',
        'taskItem',
        'heading',
        'blockquote',
        'codeBlock',
        'image',
        'audio',
        'pdf',
        'presentation',
        'file',
        'activity',
        'embed',
        'noteCover',
        'noteChrome',
      ],
    }),
    Placeholder.configure({
      placeholder: options?.placeholder ?? i18n.t('status.placeholder', { ns: 'editor' }),
      emptyEditorClass: 'is-editor-empty',
      showOnlyWhenEditable: true,
    }),
    MoveBlockKeyboard,
    NormalizeSelection,
    StorageQuotaGuard,
    ExtraShortcuts,
    CustomCodeNode,
    CommentMark,
    ActiveCommentHighlight,
    CommentNodeAnchor,
  ];

  if (!ydoc) {
    console.warn('Y.js document не инициализирован, работаем в автономном режиме', {
      hasProvider: !!provider,
      hasYdoc: !!ydoc,
    });
    return base;
  }

  try {
    const collaborative = [
      ...base,
      Collaboration.configure({
        document: ydoc,
        // Используем поле 'default' для хранения содержимого
        // field: 'default',
      }),
    ];

    if (!provider) {
      return collaborative;
    }

    return [
      ...collaborative,
      // Временно отключаем CollaborationCursor из-за проблем с provider.doc
      CollaborationCaret.configure({
        provider,
        user: userData,
        render: collaborationCaretRender,
        selectionRender: collaborationSelectionRender,
      }),
    ];
  } catch (error) {
    console.error('Ошибка при инициализации коллаборативных расширений:', error);
    return base;
  }
};
