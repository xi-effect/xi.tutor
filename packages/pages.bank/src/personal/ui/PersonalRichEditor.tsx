import type { Editor, JSONContent } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Mathematics } from '@tiptap/extension-mathematics';
import { TextAlign } from '@tiptap/extension-text-align';
import { Underline } from '@tiptap/extension-underline';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Button } from '@xipkg/button';
import {
  AlignCentre,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Formula,
  H2,
  Italic,
  Ol,
  Stroke,
  Ul,
  Underline as UnderlineIcon,
} from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { collectDroppedFiles } from 'common.services';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { PersonalDocument } from '../model/types';
import './personalEditor.css';

type PersonalRichEditorProps = {
  initialValue: PersonalDocument;
  onChange?: (value: PersonalDocument) => void;
  onAttachFiles?: (files: File[]) => void;
  placeholder?: string;
  editable?: boolean;
  className?: string;
};

const createExtensions = (placeholder: string) => [
  StarterKit.configure({
    link: {
      HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' },
      openOnClick: true,
      autolink: true,
      linkOnPaste: true,
      defaultProtocol: 'https',
    },
    underline: false,
    dropcursor: { width: 2, color: '#3b82f6' },
  }),
  Underline,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Mathematics.configure({
    katexOptions: { throwOnError: false, output: 'html' },
  }),
  Placeholder.configure({
    placeholder,
    emptyEditorClass: 'is-editor-empty',
    showOnlyWhenEditable: true,
  }),
];

const filesFromClipboard = (data: DataTransfer | null): File[] => {
  if (!data) {
    return [];
  }
  return Array.from(data.files);
};

export const PersonalRichEditor = ({
  initialValue,
  onChange,
  onAttachFiles,
  placeholder = '',
  editable = true,
  className,
}: PersonalRichEditorProps) => {
  const onChangeRef = useRef(onChange);
  const onAttachRef = useRef(onAttachFiles);
  onChangeRef.current = onChange;
  onAttachRef.current = onAttachFiles;
  const initialContentRef = useRef(initialValue);
  const extensions = useMemo(() => createExtensions(placeholder), [placeholder]);
  const options = useMemo(
    () => ({
      extensions,
      content: initialContentRef.current,
      editable,
      immediatelyRender: true,
      editorProps: {
        attributes: {
          class: cn('px-3 py-2', editable ? 'min-h-40' : 'min-h-0 px-0 py-0'),
        },
        handlePaste: (_view: unknown, event: ClipboardEvent) => {
          const files = filesFromClipboard(event.clipboardData);
          if (!editable || files.length === 0) {
            return false;
          }
          event.preventDefault();
          onAttachRef.current?.(files);
          return true;
        },
        handleDrop: (_view: unknown, event: DragEvent) => {
          const files = collectDroppedFiles(event.dataTransfer);
          if (!editable || files.length === 0) {
            return false;
          }
          event.preventDefault();
          onAttachRef.current?.(files);
          return true;
        },
      },
      onUpdate: ({ editor: current }: { editor: { getJSON: () => JSONContent } }) => {
        onChangeRef.current?.(current.getJSON());
      },
    }),
    [editable, extensions],
  );

  const editor = useEditor(options);

  return (
    <div className={cn('personal-task-editor min-w-0', className)}>
      {editable && editor ? <PersonalEditorToolbar editor={editor} /> : null}
      <EditorContent editor={editor} />
    </div>
  );
};

const toolbarButtonClass =
  'size-8 shrink-0 rounded-lg p-0 hover:bg-background-page active:bg-background-subtle';

const ToolbarButton = ({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button
    type="button"
    variant="none"
    aria-label={label}
    aria-pressed={pressed}
    className={cn(toolbarButtonClass, pressed && 'bg-status-info-background')}
    onClick={onClick}
  >
    {children}
  </Button>
);

const PersonalEditorToolbar = ({ editor }: { editor: Editor }) => {
  const { t } = useTranslation('mathBank');
  const [latex, setLatex] = useState('');
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      underline: current.isActive('underline'),
      strike: current.isActive('strike'),
      bullet: current.isActive('bulletList'),
      ordered: current.isActive('orderedList'),
      heading: current.isActive('heading', { level: 2 }),
      code: current.isActive('codeBlock'),
      left: current.isActive({ textAlign: 'left' }),
      center: current.isActive({ textAlign: 'center' }),
      right: current.isActive({ textAlign: 'right' }),
    }),
  });

  if (!active) {
    return null;
  }

  const iconClass = (pressed?: boolean) =>
    cn('size-4', pressed ? 'fill-icon-brand' : 'fill-icon-primary');

  const insertMath = (block: boolean) => {
    const value = latex.trim();
    if (!value) {
      return;
    }
    const chain = editor.chain().focus();
    if (block) {
      chain.insertBlockMath({ latex: value }).run();
    } else {
      chain.insertInlineMath({ latex: value }).run();
    }
    setLatex('');
  };

  return (
    <div
      className="border-border-default flex items-center gap-1 overflow-x-auto border-b px-2 py-1.5"
      onMouseDown={(event) => {
        const target = event.target;
        if (target instanceof HTMLElement && target.closest('input')) {
          return;
        }
        event.preventDefault();
      }}
    >
      <ToolbarButton
        label={t('personal.editor.bold')}
        pressed={active.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className={iconClass(active.bold)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.italic')}
        pressed={active.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className={iconClass(active.italic)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.underline')}
        pressed={active.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon className={iconClass(active.underline)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.strike')}
        pressed={active.strike}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Stroke className={iconClass(active.strike)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.bulletList')}
        pressed={active.bullet}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <Ul className={iconClass(active.bullet)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.orderedList')}
        pressed={active.ordered}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <Ol className={iconClass(active.ordered)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.heading')}
        pressed={active.heading}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <H2 className={iconClass(active.heading)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.code')}
        pressed={active.code}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
      >
        <Code className={iconClass(active.code)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.alignLeft')}
        pressed={active.left}
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
      >
        <AlignLeft className={iconClass(active.left)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.alignCenter')}
        pressed={active.center}
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
      >
        <AlignCentre className={iconClass(active.center)} />
      </ToolbarButton>
      <ToolbarButton
        label={t('personal.editor.alignRight')}
        pressed={active.right}
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
      >
        <AlignRight className={iconClass(active.right)} />
      </ToolbarButton>
      <div className="bg-border-default mx-1 h-5 w-px shrink-0" />
      <input
        value={latex}
        onChange={(event) => setLatex(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            insertMath(event.shiftKey);
          }
        }}
        placeholder={t('personal.editor.formulaPlaceholder')}
        aria-label={t('personal.editor.formulaPlaceholder')}
        className="text-s-base text-text-primary placeholder:text-text-secondary h-8 w-36 shrink-0 bg-transparent px-1 outline-none"
      />
      <ToolbarButton label={t('personal.editor.formula')} onClick={() => insertMath(false)}>
        <Formula className={iconClass()} />
      </ToolbarButton>
      <ToolbarButton label={t('personal.editor.formulaBlock')} onClick={() => insertMath(true)}>
        <Formula className={cn(iconClass(), 'size-5')} />
      </ToolbarButton>
    </div>
  );
};
