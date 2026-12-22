import { loadSnapshot } from '@ibodr/draw';
import { expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { YKeyValue } from 'y-utility/y-keyvalue';
import type { DrRecord, DrStore, SerializedSchema } from '@ibodr/draw';
import { hydrateBoardStoreFromYjs } from '../hydrateBoardStoreFromYjs';

vi.mock('@ibodr/draw', () => ({ loadSnapshot: vi.fn() }));

it.each(['tl_doc', 'tl_original'])(
  'сохраняет причину ошибки и не удаляет записи до успешной миграции %s',
  (key) => {
    const yDoc = new Y.Doc();
    const yStore = new YKeyValue<DrRecord>(yDoc.getArray<{ key: string; val: DrRecord }>('tl_doc'));
    const meta = yDoc.getMap<SerializedSchema | string>('meta');
    const schema = { schemaVersion: 2 as const, sequences: {} };
    meta.set('schema', schema);
    yDoc
      .getArray(key)
      .push([{ key: 'instance:one', val: { id: 'instance:one', typeName: 'instance' } }]);
    const store = {
      scopedTypes: { document: new Set(['page']) },
      schema: {
        serialize: () => schema,
        migrateStoreSnapshot: () => ({ type: 'error', reason: 'target-version-too-old' }),
      },
    } as unknown as DrStore;
    const before = Y.encodeStateAsUpdate(yDoc);
    expect(hydrateBoardStoreFromYjs({ store, yDoc, yStore, meta, ydocId: 'doc' })).toMatchObject({
      type: 'migration-error',
      reason: 'target-version-too-old',
    });
    expect(Y.encodeStateAsUpdate(yDoc)).toEqual(before);
    yDoc.destroy();
  },
);

it.each([true, false])(
  'дубликат не возвращает исходные поля после loadSnapshot (успех: %s)',
  (success) => {
    const yDoc = new Y.Doc();
    const yStore = new YKeyValue<DrRecord>(yDoc.getArray<{ key: string; val: DrRecord }>('tl_doc'));
    const meta = yDoc.getMap<SerializedSchema | string>('meta');
    const schema = { schemaVersion: 2 as const, sequences: {} };
    meta.set('schema', schema);
    meta.set('schemaVersion', 'draw');
    const original = { id: 'page:1', typeName: 'page', name: 'old' };
    const migrated = { ...original, name: 'new' };
    const source = yDoc.getArray('tl_original');
    source.push([{ key: original.id, val: original }]);
    const writes: unknown[] = [];
    const store = {
      scopedTypes: { document: new Set(['page']) },
      schema: {
        serialize: () => schema,
        migrateStoreSnapshot: () => ({ type: 'success', value: { [original.id]: migrated } }),
      },
      mergeRemoteChanges: (apply: () => void) => apply(),
    } as unknown as DrStore;
    vi.mocked(loadSnapshot).mockImplementationOnce((_store, snapshot) => {
      if (!success) throw new Error('invalid snapshot');
      writes.push((snapshot as { store: Record<string, unknown> }).store[original.id]);
    });
    yStore.on('change', () => writes.push(yStore.get(original.id)));
    const hydrate = () => hydrateBoardStoreFromYjs({ store, yDoc, yStore, meta, ydocId: 'doc' });
    if (success) {
      expect(hydrate()).toBe('hydrated');
      expect(writes.length).toBeGreaterThan(0);
      for (const write of writes) expect(write).toEqual(migrated);
      expect(yStore.get(original.id)).toEqual(migrated);
      expect(source.length).toBe(0);
    } else {
      expect(hydrate).toThrow('invalid snapshot');
      expect(yStore.yarray.length).toBe(0);
      expect(source.toJSON()).toEqual([{ key: original.id, val: original }]);
    }
    yDoc.destroy();
  },
);
