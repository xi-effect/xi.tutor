import { beforeEach, describe, expect, it } from 'vitest';
import { documentToPlainText, isDocumentEmpty } from '../document';
import {
  draftsEqual,
  getTitleError,
  hasStatementContent,
  isDraftValid,
  normalizeCheckMode,
  normalizeChoices,
  taskToDraft,
  withCopySuffix,
} from '../draft';
import { getAttachmentRejectReason } from '../files';
import { filterPersonalTasks, hasOnlyFavoritesFilter } from '../filter';
import { PersonalBankRepository } from '../repository';
import { createSeedPersonalBank } from '../seed';
import { createMemoryPersonalBankStorage } from '../storage';
import { createEmptyDocument } from '../document';
import { isPersonalStickerIcon, PERSONAL_STICKERS } from '../stickers';
import { clearEditorDraft, readEditorDraft, writeEditorDraft } from '../draftStorage';
import { createEmptyDraft } from '../draft';
import type { PersonalTask } from '../types';

const createRepository = (stored: ReturnType<typeof createSeedPersonalBank> | null = null) => {
  let clock = 0;
  const repository = new PersonalBankRepository({
    storage: createMemoryPersonalBankStorage(stored),
    now: () => `2026-12-20T00:00:0${clock++}.000Z`,
    createId: (() => {
      let index = 0;
      return () => `id-${index++}`;
    })(),
    seed: createSeedPersonalBank,
  });
  return repository;
};

describe('document', () => {
  it('собирает текст, формулы и пустоту', () => {
    expect(isDocumentEmpty(createEmptyDocument())).toBe(true);
    expect(
      documentToPlainText({
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'катет ' },
              { type: 'inlineMath', attrs: { latex: 'a^2' } },
            ],
          },
        ],
      }),
    ).toBe('катет a^2');
  });
});

describe('draft', () => {
  it('требует название и условие текстом или файлом', () => {
    const task = createSeedPersonalBank().tasks[0];
    expect(task).toBeDefined();
    const draft = taskToDraft(task!);
    expect(isDraftValid(draft)).toBe(true);
    expect(getTitleError('   ')).toBe('empty');
    expect(getTitleError('я'.repeat(201))).toBe('tooLong');
    expect(
      hasStatementContent({
        statement: createEmptyDocument(),
        statementFiles: draft.statementFiles,
      }),
    ).toBe(false);
    expect(
      hasStatementContent({
        statement: createEmptyDocument(),
        statementFiles: [
          { id: '1', name: 'a.png', mime: 'image/png', size: 10, dataUrl: 'data:image/png,abc' },
        ],
      }),
    ).toBe(true);
    expect(draftsEqual(draft, taskToDraft(task!))).toBe(true);
  });

  it('оставляет один верный вариант и отключает автопроверку для развёрнутого ответа', () => {
    expect(
      normalizeChoices('choice', [
        { id: 'a', text: '1', correct: true },
        { id: 'b', text: '2', correct: true },
      ]).map((choice) => choice.correct),
    ).toEqual([true, false]);
    expect(normalizeCheckMode('rubric', 'auto')).toBe('manual');
    expect(normalizeCheckMode('text', 'auto')).toBe('auto');
    expect(withCopySuffix('я'.repeat(200), 'копия')).toHaveLength(200);
    expect(withCopySuffix('Задача', 'копия')).toBe('Задача (копия)');
  });
});

describe('filterPersonalTasks', () => {
  const { tasks } = createSeedPersonalBank();

  it('ищет по названию и условию и не смотрит в ответ', () => {
    expect(
      filterPersonalTasks(tasks, { search: 'гипотенуз', tagIds: [], favoritesOnly: false }).map(
        (task) => task.id,
      ),
    ).toEqual(['personal-pythagoras']);
    expect(
      filterPersonalTasks(tasks, { search: 'a^2+b^2', tagIds: [], favoritesOnly: false }),
    ).toHaveLength(1);
    expect(
      filterPersonalTasks(tasks, { search: 'секретныйответ', tagIds: [], favoritesOnly: false }),
    ).toHaveLength(0);
    const withSecret: PersonalTask = {
      ...tasks[0]!,
      shortAnswer: 'секретныйответ',
    };
    expect(
      filterPersonalTasks([withSecret], {
        search: 'секретныйответ',
        tagIds: [],
        favoritesOnly: false,
      }),
    ).toHaveLength(0);
  });

  it('фильтрует по всем выбранным тегам и избранному', () => {
    const filters = { search: '', tagIds: [1, 3], favoritesOnly: true };
    expect(filterPersonalTasks(tasks, filters).map((task) => task.id)).toEqual(['personal-linear']);
    expect(hasOnlyFavoritesFilter({ search: '', tagIds: [], favoritesOnly: true })).toBe(true);
    expect(hasOnlyFavoritesFilter(filters)).toBe(false);
  });
});

describe('files', () => {
  it('отклоняет пустой файл, длинное имя и лишнее количество', () => {
    const empty = new File([], 'empty.png', { type: 'image/png' });
    expect(getAttachmentRejectReason(empty, 0)).toBe('empty');
    const named = new File(['a'], `${'н'.repeat(101)}.png`, { type: 'image/png' });
    expect(getAttachmentRejectReason(named, 0)).toBe('name');
    const ok = new File(['a'], 'ok.png', { type: 'image/png' });
    expect(getAttachmentRejectReason(ok, 10)).toBe('count');
    expect(getAttachmentRejectReason(ok, 0)).toBeNull();
  });
});

describe('PersonalBankRepository', () => {
  it('записывает демонстрационные задания только в пустое хранилище', async () => {
    const repository = createRepository(null);
    await repository.whenReady();
    expect(repository.getSnapshot().tasks.length).toBeGreaterThan(0);

    const empty = createRepository({ tasks: [], tags: [] });
    await empty.whenReady();
    expect(empty.getSnapshot().tasks).toEqual([]);
  });

  it('сохраняет, копирует независимо, меняет избранное и удаляет', async () => {
    const repository = createRepository({
      tasks: [],
      tags: [{ id: 1, name: 'Алгебра', color: 'blue' }],
    });
    await repository.whenReady();
    const source = createSeedPersonalBank().tasks[0]!;
    const saved = await repository.save({ ...source, tagIds: [1, 99] });
    expect(saved.ok).toBe(true);
    if (!saved.ok) {
      return;
    }
    expect(saved.task.tagIds).toEqual([1]);

    const copy = await repository.duplicate(saved.task.id, 'копия');
    expect(copy.ok).toBe(true);
    if (!copy.ok) {
      return;
    }
    expect(copy.task.id).not.toBe(saved.task.id);
    expect(copy.task.favorite).toBe(false);
    expect(copy.task.title).toBe('Линейное уравнение (копия)');

    const renamed = await repository.save({ ...copy.task, title: 'Другое название' });
    expect(renamed.ok).toBe(true);
    const snapshot = repository.getSnapshot();
    expect(snapshot.tasks.find((task) => task.id === saved.task.id)?.title).toBe(
      'Линейное уравнение',
    );
    expect(snapshot.tasks.find((task) => task.id === copy.task.id)?.statementFiles).not.toBe(
      snapshot.tasks.find((task) => task.id === saved.task.id)?.statementFiles,
    );

    const favorite = await repository.toggleFavorite(saved.task.id);
    expect(favorite.ok && favorite.task.favorite).toBe(false);
    expect(
      repository.getSnapshot().tasks.find((task) => task.id === saved.task.id)?.updatedAt,
    ).toBe(saved.task.updatedAt);

    expect(await repository.remove(copy.task.id)).toEqual({ ok: true });
    expect(repository.getSnapshot().tasks.some((task) => task.id === copy.task.id)).toBe(false);
    expect(await repository.remove('missing')).toEqual({ ok: false, reason: 'missing' });
  });

  it('не создаёт пустой и повторяющийся тег', async () => {
    const repository = createRepository({
      tasks: [],
      tags: [{ id: 1, name: 'Алгебра', color: 'blue' }],
    });
    await repository.whenReady();
    expect(await repository.createTag({ name: '  ', color: 'green' })).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(await repository.createTag({ name: 'Алгебра', color: 'green' })).toEqual({
      ok: false,
      reason: 'duplicate',
    });
    const created = await repository.createTag({ name: 'Геометрия', color: 'green' });
    expect(created.ok && created.tag).toMatchObject({ id: 2, name: 'Геометрия', color: 'green' });
  });

  it('отклоняет задание без условия', async () => {
    const repository = createRepository({ tasks: [], tags: [] });
    await repository.whenReady();
    const source = createSeedPersonalBank().tasks[3]!;
    const saved = await repository.save({
      ...source,
      statement: createEmptyDocument(),
      statementFiles: [],
    });
    expect(saved).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('stickers', () => {
  it('отличает стикер от эмодзи', () => {
    expect(PERSONAL_STICKERS).toHaveLength(29);
    expect(isPersonalStickerIcon('/stickers/0.webp')).toBe(true);
    expect(isPersonalStickerIcon('🤓')).toBe(false);
    expect(isPersonalStickerIcon('/stickers/evil.webp')).toBe(false);
  });
});

describe('editor draft storage', () => {
  const memory = new Map<string, string>();

  beforeEach(() => {
    memory.clear();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => {
          memory.set(key, value);
        },
        removeItem: (key: string) => {
          memory.delete(key);
        },
      },
    });
  });

  it('сохраняет и читает черновик нового задания', () => {
    const draft = { ...createEmptyDraft(), title: 'Черновик' };
    writeEditorDraft(draft);
    expect(readEditorDraft()?.title).toBe('Черновик');
    clearEditorDraft();
    expect(readEditorDraft()).toBeNull();
  });
});
