import type { Editor, JSONContent } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Mathematics } from '@tiptap/extension-mathematics';
import { TextAlign } from '@tiptap/extension-text-align';
import { Underline } from '@tiptap/extension-underline';
import { Placeholder } from '@tiptap/extensions';
import type { EditorState } from '@tiptap/pm/state';
import { TextSelection } from '@tiptap/pm/state';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu, FloatingMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import {
  AlignCentre,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Formula,
  H2,
  Italic,
  Link as LinkIcon,
  Ol,
  Plus,
  Stroke,
  Task,
  Ul,
  Underline as UnderlineIcon,
} from '@xipkg/icons';
import { cn, useMediaQuery } from '@xipkg/utils';
import { collectDroppedFiles } from 'common.services';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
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

const isValidTextSelection = (state: EditorState): boolean => {
  const { doc, selection } = state;
  if (!(selection instanceof TextSelection) || selection.empty) {
    return false;
  }
  try {
    const $from = doc.resolve(selection.from);
    const $to = doc.resolve(selection.to);
    return $from.parent.isTextblock && $to.parent.isTextblock;
  } catch {
    return false;
  }
};

const findScrollParent = (element: HTMLElement | null): HTMLElement | Window => {
  let node = element?.parentElement ?? null;
  while (node) {
    const overflowY = getComputedStyle(node).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return node;
    }
    node = node.parentElement;
  }
  return window;
};

export const PersonalRichEditor = ({
  initialValue,
  onChange,
  onAttachFiles,
  placeholder = '',
  editable = true,
  className,
}: PersonalRichEditorProps) => {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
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
          class: cn(editable ? 'min-h-6 py-0.5' : 'min-h-0 px-0 py-0'),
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
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const [menuTick, setMenuTick] = useState(0);
  const refreshMenus = () => setMenuTick((tick) => tick + 1);

  return (
    <div
      ref={rootRef}
      className={cn('personal-task-editor relative min-w-0', editable && 'is-editable', className)}
      onMouseEnter={() => {
        hoveredRef.current = true;
        refreshMenus();
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        refreshMenus();
      }}
      onFocusCapture={() => {
        focusedRef.current = true;
        refreshMenus();
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          focusedRef.current = false;
          refreshMenus();
        }
      }}
    >
      <EditorContent editor={editor} />
      {editable && editor ? (
        <PersonalEditorMenus
          editor={editor}
          menuId={menuId}
          rootRef={rootRef}
          hoveredRef={hoveredRef}
          focusedRef={focusedRef}
          menuTick={menuTick}
        />
      ) : null}
    </div>
  );
};

const menuButtonClass =
  '[&_svg]:fill-icon-primary h-6 w-6 rounded-[2px] p-1 hover:bg-background-page';

const MenuButton = ({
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
    className={cn(menuButtonClass, pressed && 'bg-status-info-background [&_svg]:fill-icon-brand')}
    onMouseDown={(event) => event.preventDefault()}
    onClick={onClick}
  >
    {children}
  </Button>
);

const PersonalEditorMenus = ({
  editor,
  menuId,
  rootRef,
  hoveredRef,
  focusedRef,
  menuTick,
}: {
  editor: Editor;
  menuId: string;
  rootRef: RefObject<HTMLDivElement | null>;
  hoveredRef: RefObject<boolean>;
  focusedRef: RefObject<boolean>;
  menuTick: number;
}) => {
  const { t } = useTranslation('mathBank');
  const isMobile = useMediaQuery('(max-width: 960px)');
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [latex, setLatex] = useState('');

  useEffect(() => {
    if (editor.isDestroyed || !editor.view) {
      return;
    }
    editor.view.dispatch(editor.state.tr);
  }, [editor, menuTick]);
  const active = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      focused: current.isFocused,
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      underline: current.isActive('underline'),
      strike: current.isActive('strike'),
      link: current.isActive('link'),
      left: current.isActive({ textAlign: 'left' }),
      center: current.isActive({ textAlign: 'center' }),
      right: current.isActive({ textAlign: 'right' }),
    }),
  });

  const scrollTarget = findScrollParent(rootRef.current);
  const menuSurface =
    'border-border-default bg-background-surface z-50 flex items-center gap-1 rounded-lg border p-2 shadow-lg';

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
    setFormulaOpen(false);
  };

  const toggleLink = () => {
    if (editor.isActive('link')) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('URL', previous || 'https://');
    if (url === null) {
      return;
    }
    if (!url.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
  };

  const formatButtons = (
    <>
      <MenuButton
        label={t('personal.editor.bold')}
        pressed={active?.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-4" />
      </MenuButton>
      <MenuButton
        label={t('personal.editor.italic')}
        pressed={active?.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-4" />
      </MenuButton>
      <MenuButton
        label={t('personal.editor.underline')}
        pressed={active?.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon className="size-4" />
      </MenuButton>
      <MenuButton
        label={t('personal.editor.strike')}
        pressed={active?.strike}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Stroke className="size-4" />
      </MenuButton>
      <MenuButton label={t('personal.editor.link')} pressed={active?.link} onClick={toggleLink}>
        <LinkIcon className="size-4" />
      </MenuButton>
      <span className="bg-border-default mx-0.5 w-px self-stretch" />
      <MenuButton
        label={t('personal.editor.alignLeft')}
        pressed={active?.left}
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
      >
        <AlignLeft className="size-4" />
      </MenuButton>
      <MenuButton
        label={t('personal.editor.alignCenter')}
        pressed={active?.center}
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
      >
        <AlignCentre className="size-4" />
      </MenuButton>
      <MenuButton
        label={t('personal.editor.alignRight')}
        pressed={active?.right}
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
      >
        <AlignRight className="size-4" />
      </MenuButton>
      <span className="bg-border-default mx-0.5 w-px self-stretch" />
      <MenuButton
        label={t('personal.editor.formula')}
        pressed={formulaOpen}
        onClick={() => setFormulaOpen((open) => !open)}
      >
        <Formula className="size-4" />
      </MenuButton>
    </>
  );

  const formulaFields = formulaOpen ? (
    <div className="flex items-center gap-1">
      <input
        value={latex}
        onChange={(event) => setLatex(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            insertMath(event.shiftKey);
          }
          if (event.key === 'Escape') {
            setFormulaOpen(false);
          }
        }}
        placeholder={t('personal.editor.formulaPlaceholder')}
        aria-label={t('personal.editor.formulaPlaceholder')}
        className="text-s-base text-text-primary placeholder:text-text-secondary h-7 w-32 bg-transparent px-1 outline-none"
      />
      <MenuButton label={t('personal.editor.formula')} onClick={() => insertMath(false)}>
        <Formula className="size-4" />
      </MenuButton>
      <MenuButton label={t('personal.editor.formulaBlock')} onClick={() => insertMath(true)}>
        <Formula className="size-5" />
      </MenuButton>
    </div>
  ) : null;

  return (
    <>
      <BubbleMenu
        editor={editor}
        pluginKey={`personal-bubble-${menuId}`}
        appendTo={() => document.body}
        className={cn(menuSurface, 'flex-col items-stretch')}
        shouldShow={({ editor: current, state }) =>
          current.isFocused && (formulaOpen || isValidTextSelection(state))
        }
        options={{
          placement: 'top',
          strategy: 'fixed',
          scrollTarget,
        }}
      >
        <div className="flex items-center gap-1">{formatButtons}</div>
        {formulaFields}
      </BubbleMenu>

      <FloatingMenu
        editor={editor}
        pluginKey={`personal-insert-${menuId}`}
        appendTo={() => document.body}
        className={menuSurface}
        shouldShow={({ editor: current, state }) => {
          const rootActive = Boolean(rootRef.current?.contains(document.activeElement));
          if (
            !current.isEditable ||
            (!hoveredRef.current && !focusedRef.current && !rootActive && !current.isFocused) ||
            !state.selection.empty
          ) {
            return false;
          }
          const { $from } = state.selection;
          return $from.parent.isTextblock && $from.parent.content.size === 0;
        }}
        options={{
          placement: 'left-start',
          strategy: 'fixed',
          scrollTarget,
        }}
      >
        <InsertMenu editor={editor} />
      </FloatingMenu>

      {isMobile && active?.focused ? (
        <div className={cn(menuSurface, 'mt-2 flex-wrap')}>
          {formatButtons}
          {formulaFields}
          <InsertMenu editor={editor} />
        </div>
      ) : null}
    </>
  );
};

const InsertMenu = ({ editor }: { editor: Editor }) => {
  const { t } = useTranslation('mathBank');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="none"
          aria-label={t('personal.editor.insert')}
          className="text-text-secondary hover:bg-background-page h-6 gap-1 rounded-md px-1.5"
          onMouseDown={(event) => event.preventDefault()}
        >
          <Plus className="fill-icon-secondary size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="z-50 min-w-48">
        <DropdownMenuItem onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          <H2 className="size-4" />
          {t('personal.editor.heading')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <Ul className="size-4" />
          {t('personal.editor.bulletList')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <Ol className="size-4" />
          {t('personal.editor.orderedList')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => editor.chain().focus().toggleTaskList().run()}>
          <Task className="size-4" />
          {t('personal.editor.taskList')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
          <Code className="size-4" />
          {t('personal.editor.code')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            const latex = window.prompt(t('personal.editor.formulaPlaceholder'), '');
            if (latex?.trim()) {
              editor.chain().focus().insertInlineMath({ latex: latex.trim() }).run();
            }
          }}
        >
          <Formula className="size-4" />
          {t('personal.editor.formula')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            const latex = window.prompt(t('personal.editor.formulaPlaceholder'), '');
            if (latex?.trim()) {
              editor.chain().focus().insertBlockMath({ latex: latex.trim() }).run();
            }
          }}
        >
          <Formula className="size-5" />
          {t('personal.editor.formulaBlock')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
