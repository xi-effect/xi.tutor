import type { PersonalBankPersisted } from './types';

export type PersonalBankStorage = {
  read: () => Promise<PersonalBankPersisted | null>;
  write: (state: PersonalBankPersisted) => Promise<void>;
};

const DB_NAME = 'sovlium.personal-task-bank';
const STORE = 'snapshot';
const KEY = 'current';

let databasePromise: Promise<IDBDatabase> | null = null;

const openDatabase = (): Promise<IDBDatabase> => {
  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      databasePromise = null;
      reject(request.error ?? new Error('indexedDB'));
    };
  });

  return databasePromise;
};

export const createMemoryPersonalBankStorage = (
  initial: PersonalBankPersisted | null = null,
): PersonalBankStorage => {
  let state = initial ? structuredClone(initial) : null;

  return {
    async read() {
      return state ? structuredClone(state) : null;
    },
    async write(next) {
      state = structuredClone(next);
    },
  };
};

export const createIndexedDbPersonalBankStorage = (): PersonalBankStorage => ({
  async read() {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readonly');
      const request = transaction.objectStore(STORE).get(KEY);
      request.onsuccess = () => {
        const value = request.result as PersonalBankPersisted | undefined;
        resolve(value ?? null);
      };
      request.onerror = () => reject(request.error ?? new Error('indexedDB-read'));
    });
  },
  async write(state) {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      transaction.objectStore(STORE).put(state, KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('indexedDB-write'));
      transaction.onabort = () => reject(transaction.error ?? new Error('indexedDB-abort'));
    });
  },
});
