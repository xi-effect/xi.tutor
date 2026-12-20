import { afterEach, expect, it, vi } from 'vitest';
import { deleteFileFromDB, getAllFileKeys, getFileFromDB, saveFileToDB } from '../fileStorage';

afterEach(() => vi.unstubAllGlobals());

const data = { file: new File(['abc'], 'a.txt'), token: 'test' };

function setup() {
  const request = { result: data, error: null };
  const operation = vi.fn(() => request);
  const tx = {
    objectStore: () => ({
      get: operation,
      put: operation,
      delete: operation,
      getAllKeys: operation,
    }),
  } as unknown as IDBTransaction;
  const close = vi.fn();
  const open = { result: { transaction: () => tx, close } } as unknown as IDBOpenDBRequest;
  vi.stubGlobal('indexedDB', { open: () => open });
  return { open, tx, close, operation };
}

it.each([
  ['put', () => saveFileToDB('key', data)],
  ['get', () => getFileFromDB('key')],
  ['delete', () => deleteFileFromDB('key')],
  ['keys', getAllFileKeys],
] as const)('прерывание %s отклоняет операцию и закрывает соединение', async (_, run) => {
  const { open, tx, close } = setup();
  const pending = run();
  open.onsuccess!(new Event('success'));
  await Promise.resolve();
  tx.onabort!(new Event('abort'));
  await expect(pending).rejects.toThrow('aborted');
  expect(close).toHaveBeenCalledOnce();
});

it('чтение возвращает данные после завершения транзакции', async () => {
  const { open, tx, close } = setup();
  const pending = getFileFromDB('key');
  open.onsuccess!(new Event('success'));
  await Promise.resolve();
  expect(close).not.toHaveBeenCalled();
  tx.oncomplete!(new Event('complete'));
  await expect(pending).resolves.toEqual(data);
  expect(close).toHaveBeenCalledOnce();
});

it('блокировка открытия не оставляет запрос висеть и закрывает позднее соединение', async () => {
  const { open, close } = setup();
  const pending = getAllFileKeys();
  open.onblocked!({} as IDBVersionChangeEvent);
  await expect(pending).rejects.toThrow('blocked');
  open.onsuccess!(new Event('success'));
  expect(close).toHaveBeenCalledOnce();
});

it('при синхронном отказе записи соединение тоже закрывается', async () => {
  const { open, close, operation } = setup();
  operation.mockImplementation(() => {
    throw new DOMException('quota', 'QuotaExceededError');
  });
  const pending = saveFileToDB('key', data);
  open.onsuccess!(new Event('success'));
  await expect(pending).rejects.toMatchObject({ name: 'QuotaExceededError' });
  expect(close).toHaveBeenCalledOnce();
});
