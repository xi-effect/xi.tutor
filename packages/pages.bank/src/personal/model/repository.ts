import { TAG_MAX_COUNT, TAG_NAME_MAX_LENGTH, type TagSchema } from 'common.api';
import {
  isDraftValid,
  normalizeCheckMode,
  normalizeChoices,
  uniqueTagIds,
  withCopySuffix,
} from './draft';
import { createEmptyDocument } from './document';
import { createSeedPersonalBank } from './seed';
import type { PersonalBankStorage } from './storage';
import type {
  PersonalBankPersisted,
  PersonalBankSnapshot,
  PersonalBankStatus,
  PersonalMutationResult,
  PersonalSaveResult,
  PersonalTagDraft,
  PersonalTagResult,
  PersonalTask,
} from './types';

const LOADING_SNAPSHOT: PersonalBankSnapshot = { status: 'loading', tasks: [], tags: [] };

export const createPersonalId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `personal-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

type PersonalBankRepositoryOptions = {
  storage: PersonalBankStorage;
  now?: () => string;
  createId?: () => string;
  seed?: () => PersonalBankPersisted;
};

/**
 * Изолированное хранилище личного банка.
 * Компоненты зависят от этого интерфейса, а не от IndexedDB: позже чтение и запись
 * можно заменить запросами API, не переписывая формы и карточки.
 */
export class PersonalBankRepository {
  private readonly storage: PersonalBankStorage;
  private readonly now: () => string;
  private readonly createId: () => string;
  private readonly seed: () => PersonalBankPersisted;
  private data: PersonalBankPersisted = { tasks: [], tags: [] };
  private status: PersonalBankStatus = 'loading';
  private snapshot: PersonalBankSnapshot = LOADING_SNAPSHOT;
  private readonly listeners = new Set<() => void>();
  private loadPromise: Promise<void> | null = null;
  private readyPromise: Promise<void>;
  private resolveReady: () => void = () => undefined;

  constructor(options: PersonalBankRepositoryOptions) {
    this.storage = options.storage;
    this.now = options.now ?? (() => new Date().toISOString());
    this.createId = options.createId ?? createPersonalId;
    this.seed = options.seed ?? createSeedPersonalBank;
    this.readyPromise = new Promise((resolve) => {
      this.resolveReady = resolve;
    });
  }

  getSnapshot = (): PersonalBankSnapshot => {
    this.ensureLoaded();
    return this.snapshot;
  };

  getServerSnapshot = (): PersonalBankSnapshot => LOADING_SNAPSHOT;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    this.ensureLoaded();
    return () => {
      this.listeners.delete(listener);
    };
  };

  whenReady(): Promise<void> {
    this.ensureLoaded();
    return this.readyPromise;
  }

  async save(task: PersonalTask): Promise<PersonalSaveResult> {
    await this.whenReady();
    if (this.status !== 'ready') {
      return { ok: false, reason: 'unavailable' };
    }
    if (!isDraftValid(task)) {
      return { ok: false, reason: 'invalid' };
    }

    const existing = this.data.tasks.find((item) => item.id === task.id);
    const timestamp = this.now();
    const nextTask: PersonalTask = {
      ...structuredClone(task),
      title: task.title.trim(),
      icon: task.icon?.trim() ? task.icon : null,
      cover: task.cover ?? null,
      tagIds: uniqueTagIds(task.tagIds).filter((id) => this.data.tags.some((tag) => tag.id === id)),
      statement: task.statement ?? createEmptyDocument(),
      answer: task.answer ?? createEmptyDocument(),
      solution: task.solution ?? createEmptyDocument(),
      hints: task.hints ?? createEmptyDocument(),
      choices: normalizeChoices(task.answerKind, task.choices),
      checkMode: normalizeCheckMode(task.answerKind, task.checkMode),
      createdAt: existing?.createdAt ?? task.createdAt ?? timestamp,
      updatedAt: timestamp,
    };
    const tasks = existing
      ? this.data.tasks.map((item) => (item.id === nextTask.id ? nextTask : item))
      : [nextTask, ...this.data.tasks];
    const saved = await this.commit({ ...this.data, tasks });
    return saved ? { ok: true, task: nextTask } : { ok: false, reason: 'quota' };
  }

  async duplicate(id: string, copySuffix: string): Promise<PersonalSaveResult> {
    await this.whenReady();
    if (this.status !== 'ready') {
      return { ok: false, reason: 'unavailable' };
    }
    const source = this.data.tasks.find((item) => item.id === id);
    if (!source) {
      return { ok: false, reason: 'invalid' };
    }

    const timestamp = this.now();
    const copy: PersonalTask = {
      ...structuredClone(source),
      id: this.createId(),
      title: withCopySuffix(source.title, copySuffix),
      favorite: false,
      statementFiles: source.statementFiles.map((file) => ({ ...file, id: this.createId() })),
      answerFiles: source.answerFiles.map((file) => ({ ...file, id: this.createId() })),
      choices: source.choices.map((choice) => ({ ...choice, id: this.createId() })),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const saved = await this.commit({ ...this.data, tasks: [copy, ...this.data.tasks] });
    return saved ? { ok: true, task: copy } : { ok: false, reason: 'quota' };
  }

  async remove(id: string): Promise<PersonalMutationResult> {
    await this.whenReady();
    if (this.status !== 'ready') {
      return { ok: false, reason: 'unavailable' };
    }
    if (!this.data.tasks.some((item) => item.id === id)) {
      return { ok: false, reason: 'missing' };
    }
    const saved = await this.commit({
      ...this.data,
      tasks: this.data.tasks.filter((item) => item.id !== id),
    });
    return saved ? { ok: true } : { ok: false, reason: 'quota' };
  }

  async toggleFavorite(id: string): Promise<PersonalSaveResult> {
    await this.whenReady();
    if (this.status !== 'ready') {
      return { ok: false, reason: 'unavailable' };
    }
    const source = this.data.tasks.find((item) => item.id === id);
    if (!source) {
      return { ok: false, reason: 'invalid' };
    }
    const nextTask: PersonalTask = { ...source, favorite: !source.favorite };
    const saved = await this.commit({
      ...this.data,
      tasks: this.data.tasks.map((item) => (item.id === id ? nextTask : item)),
    });
    return saved ? { ok: true, task: nextTask } : { ok: false, reason: 'quota' };
  }

  async createTag(draft: PersonalTagDraft): Promise<PersonalTagResult> {
    await this.whenReady();
    if (this.status !== 'ready') {
      return { ok: false, reason: 'unavailable' };
    }
    const name = draft.name.trim();
    if (!name) {
      return { ok: false, reason: 'empty' };
    }
    if (name.length > TAG_NAME_MAX_LENGTH) {
      return { ok: false, reason: 'tooLong' };
    }
    if (this.data.tags.some((tag) => tag.name.trim() === name)) {
      return { ok: false, reason: 'duplicate' };
    }
    if (this.data.tags.length >= TAG_MAX_COUNT) {
      return { ok: false, reason: 'limit' };
    }

    const nextId = this.data.tags.reduce((max, tag) => Math.max(max, tag.id), 0) + 1;
    const tag: TagSchema = { id: nextId, name, color: draft.color };
    const saved = await this.commit({ ...this.data, tags: [...this.data.tags, tag] });
    return saved ? { ok: true, tag } : { ok: false, reason: 'quota' };
  }

  private ensureLoaded() {
    if (this.loadPromise) {
      return;
    }
    this.loadPromise = this.load().finally(() => {
      this.resolveReady();
    });
  }

  private async load() {
    try {
      const stored = await this.storage.read();
      const data = stored ?? this.seed();
      if (!stored) {
        await this.storage.write(structuredClone(data));
      }
      this.data = {
        ...data,
        tasks: data.tasks.map((task) => ({
          ...task,
          icon: task.icon ?? null,
          cover: task.cover ?? null,
        })),
      };
      this.status = 'ready';
    } catch {
      this.status = 'error';
    }
    this.publish();
  }

  private async commit(next: PersonalBankPersisted): Promise<boolean> {
    try {
      await this.storage.write(structuredClone(next));
      this.data = next;
      this.publish();
      return true;
    } catch {
      return false;
    }
  }

  private publish() {
    this.snapshot = {
      status: this.status,
      tasks: this.data.tasks,
      tags: this.data.tags,
    };
    this.listeners.forEach((listener) => listener());
  }
}

let sharedRepository: PersonalBankRepository | null = null;

export const getSharedPersonalBankRepository = (
  createStorage: () => PersonalBankStorage,
): PersonalBankRepository => {
  if (!sharedRepository) {
    sharedRepository = new PersonalBankRepository({ storage: createStorage() });
  }
  return sharedRepository;
};
