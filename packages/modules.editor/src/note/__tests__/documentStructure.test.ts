import { getSchema, Node as TiptapNode } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { buildNormalizedNoteContent, ensureNoteDocumentStructure } from '../documentStructure';
import { coverFromLibrary, resolveCoverBackground, COVER_GRADIENTS } from '../coverLibrary';
import { isNoteStickerIcon } from '../stickers';

const NoteCoverNode = TiptapNode.create({
  name: 'noteCover',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      kind: { default: 'gradient' },
      coverId: { default: '' },
      url: { default: '' },
      position: { default: 50 },
    };
  },
});

const NoteChromeNode = TiptapNode.create({
  name: 'noteChrome',
  group: 'block',
  atom: true,
});

const schema = getSchema([
  StarterKit.configure({
    undoRedo: false,
    horizontalRule: false,
  }),
  NoteCoverNode,
  NoteChromeNode,
]);

describe('структура документа заметки', () => {
  it('добавляет блок заголовка в начало обычного документа', () => {
    const doc = ProseMirrorNode.fromJSON(schema, {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Текст' }] }],
    });

    const next = buildNormalizedNoteContent(doc, schema);
    expect(next).not.toBeNull();
    expect(next?.child(0).type.name).toBe('noteChrome');
    expect(next?.child(1).textContent).toBe('Текст');
  });

  it('держит обложку первым блоком, а заголовок сразу после неё', () => {
    const doc = ProseMirrorNode.fromJSON(schema, {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Текст' }] },
        { type: 'noteCover', attrs: { kind: 'gradient', coverId: 'mist', position: 50 } },
        { type: 'noteChrome' },
      ],
    });

    const next = buildNormalizedNoteContent(doc, schema);
    expect(next?.child(0).type.name).toBe('noteCover');
    expect(next?.child(1).type.name).toBe('noteChrome');
    expect(next?.child(2).textContent).toBe('Текст');
  });

  it('не трогает уже нормализованный документ', () => {
    const state = EditorState.create({
      schema,
      doc: ProseMirrorNode.fromJSON(schema, {
        type: 'doc',
        content: [{ type: 'noteChrome' }, { type: 'paragraph' }],
      }),
    });

    expect(ensureNoteDocumentStructure(state.tr, schema)).toBeNull();
  });
});

describe('обложка и стикер заметки', () => {
  it('собирает фон из библиотеки градиентов', () => {
    const cover = coverFromLibrary(COVER_GRADIENTS[0]);
    expect(resolveCoverBackground(cover).background).toContain('linear-gradient');
  });

  it('распознаёт стикер по пути к файлу', () => {
    expect(isNoteStickerIcon('/stickers/3.webp')).toBe(true);
    expect(isNoteStickerIcon('📘')).toBe(false);
  });
});
