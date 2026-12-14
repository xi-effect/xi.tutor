import { Editor, type JSONContent } from '@tiptap/core';
import { toRichText } from '@ibodr/schema';
import { describe, expect, it } from 'vitest';
import {
  isEmptyTimecodeLabel,
  renderTimecodeHtml,
  replaceTimecodeLabel,
  TIMECODE_LABEL_MAX_LENGTH,
  timecodeEditorContent,
  timecodeLabelFits,
  timecodeRichTextExtensions,
} from '../timecodeRichText';

type JsonText = { type?: string; text?: string; marks?: Array<{ type: string }> };

function textNodes(doc: JSONContent): JsonText[] {
  const content = (doc.content?.[0]?.content ?? []) as JsonText[];
  return content.filter((node) => node.type === 'text');
}

describe('timecode rich text', () => {
  it('пустая строка становится пустым абзацем, а HTML-символы остаются текстом', () => {
    const empty = toRichText('');
    expect(empty.content).toEqual([{ type: 'paragraph' }]);
    expect(isEmptyTimecodeLabel(empty)).toBe(true);
    expect(() => renderTimecodeHtml(empty)).not.toThrow();

    const html = renderTimecodeHtml(toRichText('Test <b>bold</b> & "quotes"'));
    expect(html).toContain('&lt;b&gt;');
    expect(html).toContain('&amp;');
    expect(html).not.toContain('<b>bold</b>');
    expect(html).not.toContain('<script');
  });

  it('схема содержит только марки тулбара и маркированный список', () => {
    const editor = new Editor({
      element: null,
      extensions: timecodeRichTextExtensions,
      content: timecodeEditorContent(toRichText('a')),
    });

    expect(editor.schema.marks.bold).toBeDefined();
    expect(editor.schema.marks.italic).toBeDefined();
    expect(editor.schema.marks.underline).toBeDefined();
    expect(editor.schema.marks.strike).toBeDefined();
    expect(editor.schema.nodes.bulletList).toBeDefined();
    expect(editor.schema.nodes.heading).toBeUndefined();
    expect(editor.schema.marks.link).toBeUndefined();
    expect(editor.schema.nodes.codeBlock).toBeUndefined();
    editor.destroy();
  });

  it('жирный применяется только к выделенному диапазону и переживает новый экземпляр', () => {
    const first = new Editor({
      element: null,
      extensions: timecodeRichTextExtensions,
      content: timecodeEditorContent(toRichText('Hello world')),
    });

    first.commands.setTextSelection({ from: 1, to: 6 });
    expect(first.commands.toggleBold()).toBe(true);

    const nodes = textNodes(first.getJSON());
    const hello = nodes.find((node) => node.text === 'Hello');
    const rest = nodes.find((node) => node.text?.includes('world'));
    expect(hello?.marks?.some((mark) => mark.type === 'bold')).toBe(true);
    expect(rest?.marks?.some((mark) => mark.type === 'bold')).toBeFalsy();

    const saved = first.getJSON();
    first.destroy();
    expect(first.isDestroyed).toBe(true);

    const second = new Editor({
      element: null,
      extensions: timecodeRichTextExtensions,
      content: saved as JSONContent,
    });
    second.commands.setTextSelection({ from: 7, to: 12 });
    expect(second.commands.toggleItalic()).toBe(true);
    const next = textNodes(second.getJSON());
    expect(
      next.find((node) => node.text === 'Hello')?.marks?.some((mark) => mark.type === 'bold'),
    ).toBe(true);
    expect(
      next.find((node) => node.text === 'world')?.marks?.some((mark) => mark.type === 'italic'),
    ).toBe(true);
    second.destroy();
  });

  it('обновление одной заметки не затирает соседний таймкод', () => {
    const timecodes = [
      { id: 'a', time: 0, label: toRichText('alpha'), visibleToAll: true },
      { id: 'b', time: 1, label: toRichText('beta'), visibleToAll: false },
    ];
    const nextLabel = toRichText('alpha bold');

    const next = replaceTimecodeLabel(timecodes, 'a', nextLabel);

    expect(next).not.toBeNull();
    expect(next?.[0].label).toEqual(nextLabel);
    expect(next?.[1]).toBe(timecodes[1]);
    expect(replaceTimecodeLabel(next ?? timecodes, 'a', nextLabel)).toBeNull();
  });

  it('не даёт заметке вырасти больше прежних 150 символов', () => {
    expect(timecodeLabelFits(149, 0, 'a')).toBe(true);
    expect(timecodeLabelFits(150, 0, 'a')).toBe(false);
    expect(timecodeLabelFits(150, 1, 'a')).toBe(true);
    expect(TIMECODE_LABEL_MAX_LENGTH).toBe(150);
  });

  it('строковый label считается изменением и заменяется документом', () => {
    const timecodes = [{ id: 'a', label: 'legacy' }];
    const next = replaceTimecodeLabel(timecodes, 'a', toRichText('legacy'));

    expect(next?.[0].label).toEqual(toRichText('legacy'));
  });
});
