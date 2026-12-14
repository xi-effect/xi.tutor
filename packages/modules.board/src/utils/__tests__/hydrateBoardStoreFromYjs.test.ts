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
