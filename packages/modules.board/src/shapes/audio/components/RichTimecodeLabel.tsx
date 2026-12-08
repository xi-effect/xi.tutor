import { useEditor, type DrRichText } from '@ibodr/draw';
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { Bold, Italic, Stroke, Ul, Underline } from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useTranslation } from 'react-i18next';
import { NavbarButton } from '../../../ui/components/shared/NavbarButton';
import { boardTextToolbarClass } from '../../../ui/boardTheme';
import { stopEvent } from '../constants';
import {
  coerceTimecodeLabel,
  isEmptyTimecodeLabel,
  readTimecodeMarks,
  renderTimecodeHtml,
  timecodeEditorContent,
  timecodeLabelFits,
  timecodeLabelJson,
  timecodeRichTextEquals,
  timecodeRichTextExtensions,
  toggleTimecodeMark,
  type TimecodeMark,
} from '../timecodeRichText';

const MARK_ICONS: Record<TimecodeMark, ReactNode> = {
  bold: <Bold className="size-3.5" />,
  italic: <Italic className="size-3.5" />,
  underline: <Underline className="size-3.5" />,
  strike: <Stroke className="size-3.5" />,
  bulletList: <Ul className="size-3.5" />,
};

const MARK_LABEL_KEYS: Record<TimecodeMark, string> = {
  bold: 'audio.formatBold',
  italic: 'audio.formatItalic',
  underline: 'audio.formatUnderline',
  strike: 'audio.formatStrike',
  bulletList: 'audio.formatBulletList',
};

const noteTextClass =
  'text-text-primary h-full min-h-0 min-w-0 flex-1 overflow-y-auto p-1 text-[10px] leading-[1.35] wrap-break-word [&_p]:m-0 [&_p]:text-[10px] [&_p]:leading-[1.35] [&_ul]:my-0 [&_ul]:list-disc [&_ul]:pl-4';

type RichTimecodeLabelProps = {
  richText: DrRichText;
  editable: boolean;
  placeholder?: string;
  onChange?: (richText: DrRichText) => void;
  className?: string;
};

export function RichTimecodeLabel({
  richText,
  editable,
  placeholder,
  onChange,
  className,
}: RichTimecodeLabelProps) {
  const label = coerceTimecodeLabel(richText);

  if (!editable) {
    return <TimecodeRichTextView label={label} className={className} />;
  }

  return (
    <TimecodeRichTextEditor
      label={label}
      placeholder={placeholder}
      onChange={onChange}
      className={className}
    />
  );
}

function TimecodeRichTextView({ label, className }: { label: DrRichText; className?: string }) {
  if (isEmptyTimecodeLabel(label)) {
    return <div className={cn(noteTextClass, className)}>—</div>;
  }

  return (
    <div
      className={cn(noteTextClass, className)}
      dangerouslySetInnerHTML={{ __html: renderTimecodeHtml(label) }}
    />
  );
}

function TimecodeFormatToolbar({
  anchorRef,
  marks,
  onToggle,
}: {
  anchorRef: RefObject<HTMLDivElement | null>;
  marks: Record<TimecodeMark, boolean> | null;
  onToggle: (mark: TimecodeMark) => void;
}) {
  const { t } = useTranslation('board');
  const editor = useEditor();
  const [style, setStyle] = useState<{
    host: HTMLElement;
    left: number;
    top: number;
    below: boolean;
  } | null>(null);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const container = editor.getContainer();
    const overlay = container.querySelector('.dr-canvas__in-front');
    const host = overlay instanceof HTMLElement ? overlay : container;
    if (!anchor) return;

    let frame = 0;
    let left = Number.NaN;
    let top = Number.NaN;
    let below = false;

    const update = () => {
      const box = anchor.getBoundingClientRect();
      const hostBox = host.getBoundingClientRect();
      const nextBelow = box.top - hostBox.top < 44;
      const nextTop = Math.round(
        nextBelow ? box.bottom - hostBox.top + 4 : box.top - hostBox.top - 4,
      );
      const nextLeft = Math.round(box.left - hostBox.left);
      if (nextLeft !== left || nextTop !== top || nextBelow !== below) {
        left = nextLeft;
        top = nextTop;
        below = nextBelow;
        setStyle({ host, left, top, below });
      }
      frame = requestAnimationFrame(update);
    };

    update();
    return () => cancelAnimationFrame(frame);
  }, [anchorRef, editor]);

  if (!style) return null;

  return createPortal(
    <div
      className={cn(boardTextToolbarClass, 'w-fit items-center px-1 py-0.5')}
      style={{
        position: 'absolute',
        left: style.left,
        top: style.top,
        transform: style.below ? undefined : 'translateY(-100%)',
        transformOrigin: 'left bottom',
        zIndex: 30,
        zoom: 1,
        pointerEvents: 'auto',
      }}
      data-audio-control=""
      onPointerDown={(event) => {
        event.preventDefault();
        stopEvent(event);
      }}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
    >
      {(Object.keys(MARK_LABEL_KEYS) as TimecodeMark[]).map((mark) => (
        <NavbarButton
          key={mark}
          title={t(MARK_LABEL_KEYS[mark])}
          icon={MARK_ICONS[mark]}
          isActive={!!marks?.[mark]}
          aria-pressed={!!marks?.[mark]}
          tabIndex={-1}
          className="size-6"
          onPointerDown={(event) => {
            event.preventDefault();
            stopEvent(event);
            onToggle(mark);
          }}
        />
      ))}
    </div>,
    style.host,
  );
}

function TimecodeRichTextEditor({
  label,
  placeholder,
  onChange,
  className,
}: {
  label: DrRichText;
  placeholder?: string;
  onChange?: (richText: DrRichText) => void;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const onChangeRef = useRef(onChange);
  const labelRef = useRef(label);
  onChangeRef.current = onChange;
  labelRef.current = label;

  const [textEditor, setTextEditor] = useState<Editor | null>(null);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [empty, setEmpty] = useState(() => isEmptyTimecodeLabel(label));

  const marks = useEditorState({
    editor: textEditor,
    selector: ({ editor }) => (editor ? readTimecodeMarks(editor) : null),
  });

  // Экземпляр создаётся внутри эффекта: StrictMode делает mount → cleanup → mount,
  // и повторно монтировать уже destroy()-нутый редактор нельзя.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let ready = false;
    let edited = false;

    const persist = (editor: Editor) => {
      const json = timecodeLabelJson(editor);
      if (timecodeRichTextEquals(json, labelRef.current)) return;
      labelRef.current = json;
      onChangeRef.current?.(json);
    };

    const instance = new Editor({
      element: host,
      extensions: timecodeRichTextExtensions,
      content: timecodeEditorContent(labelRef.current),
      editable: true,
      autofocus: false,
      injectCSS: false,
      editorProps: {
        handleTextInput(view, from, to, text) {
          return !timecodeLabelFits(view.state.doc.textContent.length, to - from, text);
        },
        handlePaste(view, event) {
          const text = event.clipboardData?.getData('text/plain') ?? '';
          const { from, to } = view.state.selection;
          if (timecodeLabelFits(view.state.doc.textContent.length, to - from, text)) return false;
          event.preventDefault();
          return true;
        },
      },
      onFocus: () => setToolbarOpen(true),
      onBlur: () => {
        setToolbarOpen(false);
        if (instance.isDestroyed) return;
        if (edited) {
          persist(instance);
          return;
        }
        if (!timecodeRichTextEquals(timecodeLabelJson(instance), labelRef.current)) {
          instance.commands.setContent(timecodeEditorContent(labelRef.current), {
            emitUpdate: false,
          });
          setEmpty(instance.isEmpty);
        }
      },
      onUpdate: ({ editor }) => {
        if (!ready) return;
        edited = true;
        persist(editor);
        setEmpty(editor.isEmpty);
      },
    });

    ready = true;
    editorRef.current = instance;
    setTextEditor(instance);
    setEmpty(instance.isEmpty);

    return () => {
      if (!instance.isDestroyed && edited) persist(instance);
      editorRef.current = null;
      setTextEditor(null);
      instance.destroy();
    };
  }, []);

  useLayoutEffect(() => {
    const instance = editorRef.current;
    if (!instance || instance.isDestroyed || instance.isFocused) return;
    if (timecodeRichTextEquals(timecodeLabelJson(instance), label)) return;

    instance.commands.setContent(timecodeEditorContent(label), { emitUpdate: false });
    labelRef.current = label;
    setEmpty(instance.isEmpty);
  }, [label]);

  return (
    <div className={cn('relative h-full min-h-0 min-w-0 flex-1', className)}>
      {toolbarOpen && textEditor && (
        <TimecodeFormatToolbar
          anchorRef={hostRef}
          marks={marks}
          onToggle={(mark) => {
            const current = editorRef.current;
            if (!current || current.isDestroyed) return;
            toggleTimecodeMark(current, mark);
          }}
        />
      )}

      {empty && placeholder && (
        <span className="text-text-disabled pointer-events-none absolute inset-0 p-1 text-[10px] leading-[1.35]">
          {placeholder}
        </span>
      )}
      <div
        ref={hostRef}
        className={cn(
          noteTextClass,
          'p-0 [&_.ProseMirror]:min-h-[1.35em] [&_.ProseMirror]:px-1 [&_.ProseMirror]:py-1 [&_.ProseMirror]:text-[10px] [&_.ProseMirror]:leading-[1.35] [&_.ProseMirror]:text-inherit [&_.ProseMirror]:outline-none [&_.ProseMirror_p]:text-[10px] [&_.ProseMirror_p]:leading-[1.35]',
        )}
        data-audio-control=""
        onPointerDown={(event) => stopEvent(event)}
        onClick={(event) => stopEvent(event)}
      />
    </div>
  );
}
