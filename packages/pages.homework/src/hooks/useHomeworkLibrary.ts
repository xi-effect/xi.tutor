import { useRef, useState } from 'react';
import { cloneHomeworkContent, emptyHomeworkContent, type HomeworkDraft } from 'modules.homework';
import { readHomeworkLibrary, writeHomeworkLibrary } from '../storage';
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
  const itemsRef = useRef(snapshot.items);
  itemsRef.current = snapshot.items;

  const commit = (updater: (current: HomeworkItem[]) => HomeworkItem[], strict = false) => {
    const next = updater(strict ? readHomeworkLibrary(true) : itemsRef.current);
    writeHomeworkLibrary(next, strict);
    itemsRef.current = next;
    setSnapshot({ items: next, isError: false });
    return next;
  };

  const updateItem = (id: string, patch: Partial<HomeworkItem>) => {
    commit((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: nowIso() } : item)),
    );
  };

  const saveDraft = (id: string, draft: HomeworkDraft) => {
    commit((current) => {
      const source = current.find((item) => item.id === id);
      if (!source) throw new Error('Homework no longer exists');
      if (source.attempts.length)
        throw Object.assign(new Error('Submission exists'), { status: 409 });
      return current.map((item) =>
        item === source ? { ...item, ...draft, updatedAt: nowIso() } : item,
      );
    }, true);
  };

  const createAssignment = (title: string, description: string, copy?: HomeworkDraft) => {
    const timestamp = nowIso();
    const next: HomeworkItem = {
      id: crypto.randomUUID(),
      kind: 'assignment',
      archived: false,
      title,
      description,
      students: [],
      classrooms: [],
      targets: [],
      attempts: [],
      content: copy ? cloneHomeworkContent(copy.content) : emptyHomeworkContent(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    commit((current) => [next, ...current], Boolean(copy));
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
        classrooms: source.classrooms.map((classroom) => ({
          ...classroom,
          memberIds: [...classroom.memberIds],
        })),
        students: source.students.map((student) => ({ ...student })),
        targets: source.targets.map((target) => ({
          ...target,
          studentIds: [...target.studentIds],
        })),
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
      itemsRef.current = next.items;
      setSnapshot(next);
      setIsLoading(false);
    }, 240);
  };

  return {
    items: snapshot.items,
    isLoading,
    isError: snapshot.isError,
    updateItem,
    saveDraft,
    createAssignment,
    copyDraft: (draft: HomeworkDraft) =>
      createAssignment(withCopySuffix(draft.title), draft.description, draft),
    duplicateItem,
    archiveItem,
    restoreItem,
    deleteItem,
    saveAsTemplate,
    reload,
  };
};
