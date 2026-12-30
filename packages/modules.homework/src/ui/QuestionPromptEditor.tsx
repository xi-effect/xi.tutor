import type { EditorState } from '@tiptap/pm/state';
import { TextSelection } from '@tiptap/pm/state';
import { EditorContent, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import {
  Add,
  AlignCentre,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Formula,
  H1,
  H2,
  H3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  Ol,
  Stroke,
  Text,
  Ul,
  Underline as UnderlineIcon,
} from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import katex from 'katex';
import { useEffect } from 'react';
import { File, Code, Undo } from '@xipkg/icons';
import {
  addRowAfter,
  addColumnAfter,
  deleteRow,
  deleteColumn,
  deleteTable,
  isInTable,
} from '@tiptap/pm/tables';
import type { Editor } from '@tiptap/core';
import { answerNode, answers } from '../document';
import { emptyTable } from '../tables';
import { QUESTION_TYPES, MAX_ANSWERS } from '../types';
import { QUESTION_TYPE_ICONS } from './questionTypeIcons';
import { createQuestion } from '../model';
import { insertBlock, blockContent, type PromptBlockKind } from './promptBlocks';
import './promptEditor.css';

function MathPreview({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (ref.current) katex.render(value, ref.current, { throwOnError: false, trust: false });
  }, [value]);
  return <span className="block max-w-full overflow-auto py-1" ref={ref} />;
}

const BLOCKS: { kind: PromptBlockKind; labelKey: string; Icon: typeof Text }[] = [
  { kind: 'paragraph', labelKey: 'blocks.text', Icon: Text },
  { kind: 'heading1', labelKey: 'blocks.heading1', Icon: H1 },
  { kind: 'heading2', labelKey: 'blocks.heading2', Icon: H2 },
  { kind: 'heading3', labelKey: 'blocks.heading3', Icon: H3 },
  { kind: 'bulletList', labelKey: 'toolbar.bullet', Icon: Ul },
  { kind: 'orderedList', labelKey: 'toolbar.ordered', Icon: Ol },
];

const ALIGNS = [
  { value: 'left', labelKey: 'align.left', Icon: AlignLeft },
  { value: 'center', labelKey: 'align.center', Icon: AlignCentre },
  { value: 'right', labelKey: 'align.right', Icon: AlignRight },
  { value: 'justify', labelKey: 'align.justify', Icon: AlignJustify },
] as const;

const menuItemClass =
  'text-text-primary hover:bg-background-page focus:text-text-primary h-7 gap-2 rounded p-1 text-sm [&_svg]:fill-icon-primary';

const menuContentClass =
  'border-border-default bg-background-surface text-text-primary flex w-auto flex-col gap-1 rounded-lg border p-2';

const keepFocus = (event: MouseEvent) => {
  event.preventDefault();
};

const canShowBubble = (state: EditorState) => {
  const { selection } = state;
  if (!(selection instanceof TextSelection) || selection.empty) return false;
  try {
    const $from = state.doc.resolve(selection.from);
    const $to = state.doc.resolve(selection.to);
    return $from.parent.isTextblock && $to.parent.isTextblock;
  } catch {
    return false;
  }
};

const normalizeLink = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const FormatButton = ({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <Button
    type="button"
    variant="none"
    aria-label={label}
    aria-pressed={active}
    className={cn(
      '[&_svg]:fill-icon-primary h-6 w-6 rounded-[2px] p-1 [&_svg]:size-4',
      active && 'bg-status-info-background [&_svg]:fill-icon-brand',
    )}
    onMouseDown={keepFocus}
    onClick={onClick}
  >
    {children}
  </Button>
);

export function QuestionPromptEditor({ editor, editable }: { editor: Editor; editable: boolean }) {
  const { t } = useTranslation('homeworkEditor');
  const imageRef = useRef<HTMLInputElement>(null);
  const materialRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [formula, setFormula] = useState<string | null>(null);
  const editAt = useRef<number | null>(null);
  useEffect(() => {
    if (editor.isDestroyed) return;
    let root: HTMLElement | undefined;
    const click = (event: globalThis.MouseEvent) => {
      if (!editor.isEditable || !(event.target instanceof Element)) return;
      const el = event.target.closest('.tiptap-mathematics-render');
      if (!el) return;
      const pos = editor.view.posAtDOM(el, 0);
      const node = editor.state.doc.nodeAt(pos);
      if (node?.type.name === 'inlineMath') {
        editAt.current = pos;
        setFormula(node.attrs.latex);
      }
    };
    const attach = () => {
      if (editor.isDestroyed || root) return;
      try {
        root = editor.view.dom;
      } catch {
        return;
      }
      root.addEventListener('click', click);
    };
    attach();
    editor.on('create', attach);
    return () => {
      editor.off('create', attach);
      root?.removeEventListener('click', click);
    };
  }, [editor]);
  const inTable = useEditorState({ editor, selector: ({ editor: e }) => isInTable(e.state) });
  const limitReached = open && answers(editor.state.doc).length >= MAX_ANSWERS;
  useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e.state.selection.empty
        ? null
        : ['bold', 'italic', 'underline', 'strike', 'link', ...ALIGNS.map((a) => a.value)].map(
            (key, i) => (i < 5 ? e.isActive(key) : e.isActive({ textAlign: key })),
          ),
  });
  const currentAlign = () => {
    const heading = editor.getAttributes('heading').textAlign;
    const paragraph = editor.getAttributes('paragraph').textAlign;
    return ALIGNS.some((item) => item.value === heading)
      ? heading
      : ALIGNS.some((item) => item.value === paragraph)
        ? paragraph
        : 'left';
  };

  const toggleLink = () => {
    if (editor.isActive('link')) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const previous = String(editor.getAttributes('link').href ?? '');
    const url = window.prompt(t('toolbar.link'), previous || 'https://');
    if (url === null) return;
    if (!url.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: normalizeLink(url) })
      .run();
  };

  const onImage = (file: globalThis.File | undefined, material = false) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onerror = () => toast.error(t('readError'));
    reader.onload = () => {
      if (editor.isDestroyed || typeof reader.result !== 'string') return;
      insertBlock(
        editor,
        material
          ? {
              type: 'homeworkMaterial',
              attrs: {
                filename: file.name,
                data: 'data:application/octet-stream;base64,' + reader.result.split(',')[1],
              },
            }
          : { type: 'image', attrs: { src: reader.result } },
      );
    };
    reader.readAsDataURL(file);
  };

  const align = currentAlign();
  const AlignIcon = ALIGNS.find((item) => item.value === align)?.Icon ?? AlignLeft;

  return (
    <div>
      {editable && (
        <>
          <div className="bg-background-surface border-border-default sticky top-0 z-10 mb-5 flex flex-wrap items-center gap-1 border-b py-3">
            <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
              <DropdownMenuTrigger asChild>
                <button className="text-text-link bg-status-info-background flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium">
                  <Add className="fill-icon-brand size-5" />
                  {t('addBlock')}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className={cn(
                  menuContentClass,
                  'max-h-[min(70vh,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto',
                )}
                onCloseAutoFocus={(e) => e.preventDefault()}
              >
                <DropdownMenuLabel>{t('responses')}</DropdownMenuLabel>
                {QUESTION_TYPES.map((type) => {
                  const Icon = QUESTION_TYPE_ICONS[type];
                  return (
                    <DropdownMenuItem
                      key={type}
                      className={menuItemClass}
                      disabled={limitReached}
                      onSelect={() => insertBlock(editor, answerNode(createQuestion(type)))}
                    >
                      <Icon className="size-5" />
                      {t('types.' + type)}
                    </DropdownMenuItem>
                  );
                })}
                {limitReached && <small className="max-w-56">{t('answerLimit')}</small>}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>{t('content')}</DropdownMenuLabel>
                {BLOCKS.map(({ kind, labelKey, Icon }) => (
                  <DropdownMenuItem
                    key={kind}
                    className={menuItemClass}
                    onSelect={() => insertBlock(editor, blockContent(kind))}
                  >
                    <Icon className="size-5" />
                    {t(labelKey)}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem
                  className={menuItemClass}
                  onSelect={() => imageRef.current?.click()}
                >
                  <ImageIcon className="size-5" />
                  {t('toolbar.image')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClass}
                  onSelect={() => {
                    editAt.current = null;
                    setFormula('');
                  }}
                >
                  <Formula className="size-5" />
                  {t('toolbar.formula')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClass}
                  onSelect={() => materialRef.current?.click()}
                >
                  <File className="size-5" />
                  {t('material')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClass}
                  onSelect={() => insertBlock(editor, emptyTable)}
                >
                  <span className="w-5 text-center">▦</span>
                  {t('table')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClass}
                  onSelect={() => insertBlock(editor, blockContent('codeBlock'))}
                >
                  <Code className="size-5" />
                  {t('code')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className={menuItemClass}
                  onSelect={() => insertBlock(editor, blockContent('blockquote'))}
                >
                  <span className="w-5 text-center">❝</span>
                  {t('quote')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="ml-auto flex gap-1">
              <button
                className="hw-icon"
                aria-label={t('toolbar.image')}
                title={t('toolbar.image')}
                onClick={() => imageRef.current?.click()}
              >
                <ImageIcon className="size-5" />
              </button>
              <button
                className="hw-icon"
                aria-label={t('toolbar.formula')}
                title={t('toolbar.formula')}
                onClick={() => {
                  editAt.current = null;
                  setFormula('');
                }}
              >
                <Formula className="size-5" />
              </button>
              <button
                className="hw-icon"
                aria-label={t('undo')}
                title={t('undo')}
                onClick={() => editor.chain().focus().undo().run()}
              >
                <Undo className="size-4" />
              </button>
              <button
                className="hw-icon"
                aria-label={t('redo')}
                title={t('redo')}
                onClick={() => editor.chain().focus().redo().run()}
              >
                <Undo className="size-4 -scale-x-100" />
              </button>
            </div>
            {inTable &&
              Object.entries({
                addRowAfter,
                addColumnAfter,
                deleteRow,
                deleteColumn,
                deleteTable,
              }).map(([key, cmd]) => (
                <button
                  key={key}
                  className="text-text-link text-xs"
                  onClick={() => {
                    cmd(editor.state, editor.view.dispatch);
                    editor.view.focus();
                  }}
                >
                  {t(key)}
                </button>
              ))}
            {formula !== null && (
              <form
                className="flex min-w-0 basis-full items-center gap-2 text-sm"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!formula.trim()) return;
                  try {
                    katex.renderToString(formula, { throwOnError: true, trust: false });
                  } catch {
                    toast.error(t('mathError'));
                    return;
                  }
                  const pos = editAt.current;
                  if (pos !== null && editor.state.doc.nodeAt(pos)?.type.name === 'inlineMath')
                    editor.chain().focus().updateInlineMath({ pos, latex: formula.trim() }).run();
                  else editor.chain().focus().insertInlineMath({ latex: formula.trim() }).run();
                  setFormula(null);
                }}
              >
                <input
                  autoFocus
                  className="hw-field min-w-0 flex-1"
                  aria-label={t('toolbar.formula')}
                  placeholder={t('toolbar.formulaPlaceholder')}
                  value={formula}
                  onChange={(event) => setFormula(event.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setFormula(null);
                  }}
                />
                <button className="text-text-link">{t('toolbar.apply')}</button>
                <button type="button" aria-label={t('cancel')} onClick={() => setFormula(null)}>
                  ×
                </button>
              </form>
            )}
            {formula && <MathPreview value={formula} />}
          </div>
          <BubbleMenu
            editor={editor}
            className="border-border-default bg-background-surface flex gap-1 rounded-lg border p-2 shadow-sm"
            shouldShow={({ state }) => canShowBubble(state)}
            options={{ placement: 'top' }}
          >
            <FormatButton
              label={t('toolbar.bold')}
              active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold />
            </FormatButton>
            <FormatButton
              label={t('toolbar.italic')}
              active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic />
            </FormatButton>
            <FormatButton
              label={t('toolbar.underline')}
              active={editor.isActive('underline')}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon />
            </FormatButton>
            <FormatButton
              label={t('toolbar.strike')}
              active={editor.isActive('strike')}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Stroke />
            </FormatButton>
            <FormatButton
              label={t('toolbar.link')}
              active={editor.isActive('link')}
              onClick={toggleLink}
            >
              <LinkIcon />
            </FormatButton>
            <span className="bg-border-default mx-0.5 w-px self-stretch" />
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="none"
                  aria-label={t('align.menu')}
                  className="[&_svg]:fill-icon-primary h-6 w-6 rounded-[2px] p-1 [&_svg]:size-4"
                  onMouseDown={keepFocus}
                >
                  <AlignIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className={menuContentClass}
                onCloseAutoFocus={(event) => event.preventDefault()}
              >
                {ALIGNS.map(({ value, labelKey, Icon }) => (
                  <DropdownMenuItem
                    key={value}
                    className={menuItemClass}
                    onSelect={() => editor.chain().focus().setTextAlign(value).run()}
                  >
                    <Icon size="sm" className="size-5" />
                    <span>{t(labelKey)}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </BubbleMenu>

          <input
            type="file"
            hidden
            ref={materialRef}
            onChange={(event) => {
              onImage(event.target.files?.[0], true);
              event.target.value = '';
            }}
          />
          <input
            ref={imageRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              onImage(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </>
      )}
      <EditorContent editor={editor} className="homework-prompt" />
    </div>
  );
}
