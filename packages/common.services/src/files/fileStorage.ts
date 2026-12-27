const DB_NAME = 'file-upload-db';
const STORE_NAME = 'files';
const VERSION = 1;

type FileShape = {
  file: File;
  token: string;
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error('File storage upgrade blocked'));
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => {
      const db = request.result;
      // После onblocked запрос всё ещё может завершиться в другой вкладке.
      if (blocked) db.close();
      else resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('Cannot open file storage'));
  });
}

async function transact<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDB();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = operation(tx.objectStore(STORE_NAME));
      // Успех запроса ещё не означает, что транзакция зафиксирована.
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(request.error ?? tx.error ?? new Error('File storage error'));
      tx.onabort = () => reject(tx.error ?? new Error('File storage transaction aborted'));
    });
  } finally {
    db.close();
  }
}

export async function saveFileToDB(key: string, { file, token }: FileShape) {
  await transact('readwrite', (store) => store.put({ file, token }, key));
}

// Доску могли закрыть, пока сервер отвечал. Для восстановления карточки
// нужен только полученный идентификатор, без содержимого файла и токена.
export async function saveUploadedFileId(key: string, fileId: string) {
  try {
    await transact('readwrite', (store) => store.put({ fileId }, key));
  } catch {
    console.warn('Не удалось сохранить результат отправки после закрытия доски');
  }
}

export function getFileFromDB(key: string): Promise<FileShape | { fileId: string } | undefined> {
  return transact('readonly', (store) => store.get(key));
}

export async function deleteFileFromDB(key: string) {
  await transact('readwrite', (store) => store.delete(key));
}

export async function getAllFileKeys(): Promise<string[]> {
  const keys = await transact('readonly', (store) => store.getAllKeys());
  return keys.filter((key): key is string => typeof key === 'string');
}
