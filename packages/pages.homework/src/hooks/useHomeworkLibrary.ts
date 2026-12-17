import { useEffect, useState } from 'react';
import { cloneHomeworkContent, emptyHomeworkContent, type HomeworkDraft } from 'modules.homework';
import { STORAGE_KEY, readHomeworkLibrary, writeHomeworkLibrary } from '../storage';
import { MAX_HOMEWORK_TITLE_LENGTH, type HomeworkItem } from '../types';

const copySuffix = ' (копия)';

const withCopySuffix = (title: string) => {
  const maxBase = Math.max(1, MAX_HOMEWORK_TITLE_LENGTH - copySuffix.length);
  return `${title.trim().slice(0, maxBase).trim()}${copySuffix}`;
};

const nowIso = () => new Date().toISOString();

const readLibrary = () => {
  try {
    return { items: readHomeworkLibrary(), isError: false };
  } catch {
    return { items: [] as HomeworkItem[], isError: true };
  }
};

export const useHomeworkLibrary = () => {
  const [snapshot, setSnapshot] = useState(readLibrary);
  const [isLoading, setIsLoading] = useState(false);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setSnapshot(readLibrary());
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);
  const commit = (updater: (current: HomeworkItem[]) => HomeworkItem[]) => {
    const next = updater(readHomeworkLibrary(true));
    writeHomeworkLibrary(next, true);
    setSnapshot({ items: next, isError: false });
  };
  const change = (id: string, update: (item: HomeworkItem) => Partial<HomeworkItem>) => {
    commit((items) => {
      if (!items.some((i) => i.id === id)) throw new Error('Missing homework');
      return items.map((i) => (i.id === id ? { ...i, ...update(i), updatedAt: nowIso() } : i));
    });
  };
  const saveDraft = (id: string, draft: HomeworkDraft) =>
    change(id, (item) => {
      if (item.attempts.length || item.archived)
        throw Object.assign(new Error('Read only'), { status: 409 });
      return { title: draft.title, description: draft.description, content: draft.content };
    });
  const createAssignment = (
    title: string,
    description: string,
    copy?: HomeworkDraft,
    kind: HomeworkItem['kind'] = 'assignment',
  ) => {
    const timestamp = nowIso();
    const next: HomeworkItem = {
      id: crypto.randomUUID(),
      kind,
      archived: false,
      title,
      description,
      students: [],
      classrooms: [],
      targets: [],
      attempts: [],
      tagIds: [],
      content: copy ? cloneHomeworkContent(copy.content) : emptyHomeworkContent(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    commit((current) => [next, ...current]);
    return next.id;
  };

  const duplicateItem = (id: string) => {
    commit((current) => {
      const source = current.find((item) => item.id === id);
      if (!source) return current;

      const timestamp = nowIso();
      const copy: HomeworkItem = {
        ...source,
        id: crypto.randomUUID(),
        archived: false,
        title: withCopySuffix(source.title),
        content: cloneHomeworkContent(source.content),
        classrooms: [],
        students: [],
        targets: [],
        attempts: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return [copy, ...current];
    });
  };

  const archiveItem = (id: string) => {
    commit((current) =>
      current.map((item) => {
        if (item.id !== id || item.archived || item.kind !== 'assignment') return item;
        return { ...item, archived: true, updatedAt: nowIso() };
      }),
    );
  };

  const restoreItem = (id: string) => {
    commit((current) =>
      current.map((item) => {
        if (item.id !== id || !item.archived) return item;
        return { ...item, archived: false, updatedAt: nowIso() };
      }),
    );
  };

  const deleteItem = (id: string) => {
    commit((current) => current.filter((item) => item.id !== id));
  };

  const setTags = (id: string, tagIds: number[]) => {
    const unique = [
      ...new Set(tagIds.filter((tagId) => Number.isInteger(tagId) && tagId > 0)),
    ].slice(0, 5);
    commit((current) =>
      current.map((item) =>
        item.id === id && item.kind === 'template'
          ? { ...item, tagIds: unique, updatedAt: nowIso() }
          : item,
      ),
    );
  };

  const saveAsTemplate = (id: string) => {
    let created = false;
    commit((current) => {
      const source = current.find((item) => item.id === id && item.kind === 'assignment');
      if (!source) return current;

      const timestamp = nowIso();
      const template: HomeworkItem = {
        id: crypto.randomUUID(),
        kind: 'template',
        archived: false,
        title: source.title,
        description: source.description,
        content: cloneHomeworkContent(source.content),
        classrooms: [],
        students: [],
        targets: [],
        attempts: [],
        tagIds: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      created = true;
      return [template, ...current];
    });
    return created;
  };

  const reload = () => {
    setIsLoading(true);
    window.setTimeout(() => {
      const next = readLibrary();

      setSnapshot(next);
      setIsLoading(false);
    }, 240);
  };

  return {
    items: snapshot.items,
    isLoading,
    isError: snapshot.isError,
    change,
    saveDraft,
    createAssignment,
    copyDraft: (draft: HomeworkDraft) =>
      createAssignment(withCopySuffix(draft.title), draft.description, draft),
    duplicateItem,
    archiveItem,
    restoreItem,
    deleteItem,
    setTags,
    saveAsTemplate,
    reload,
  };
};
