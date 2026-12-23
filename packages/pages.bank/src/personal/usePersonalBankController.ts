import { useMemo, useState, useSyncExternalStore } from 'react';
import type { TagColor } from 'common.api';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { useDebouncedValue } from 'modules.bank';
import { createEmptyDocument } from './model/document';
import { filterPersonalTasks, DEFAULT_PERSONAL_TASK_FILTERS } from './model/filter';
import { createPersonalId, getSharedPersonalBankRepository } from './model/repository';
import { createIndexedDbPersonalBankStorage } from './model/storage';
import type {
  PersonalTagCreateResult,
  PersonalTask,
  PersonalTaskDraft,
  PersonalTaskFilters,
} from './model/types';

const repository = () => getSharedPersonalBankRepository(createIndexedDbPersonalBankStorage);

export const usePersonalBank = () => {
  const store = useMemo(() => repository(), []);
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  return { snapshot, repository: store };
};

export const usePersonalBankController = () => {
  const { t } = useTranslation('mathBank');
  const { snapshot, repository: store } = usePersonalBank();
  const [filters, setFilters] = useState<PersonalTaskFilters>(DEFAULT_PERSONAL_TASK_FILTERS);
  const debouncedSearch = useDebouncedValue(filters.search);
  const [form, setForm] = useState<{ key: number; task: PersonalTask | null } | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const appliedFilters = useMemo(
    () => ({ ...filters, search: debouncedSearch }),
    [debouncedSearch, filters],
  );
  const visible = useMemo(
    () => filterPersonalTasks(snapshot.tasks, appliedFilters),
    [appliedFilters, snapshot.tasks],
  );
  const viewing = snapshot.tasks.find((task) => task.id === viewId) ?? null;
  const deleting = snapshot.tasks.find((task) => task.id === deleteId) ?? null;

  const notifyFailure = () => {
    toast.error(t('personal.saveError'));
  };

  const toggleFavorite = async (task: PersonalTask) => {
    const result = await store.toggleFavorite(task.id);
    if (!result.ok) {
      notifyFailure();
    }
  };

  const duplicate = async (task: PersonalTask) => {
    const result = await store.duplicate(task.id, t('personal.copySuffix'));
    if (!result.ok) {
      notifyFailure();
      return;
    }
    toast.success(t('personal.duplicated'));
    setViewId(result.task.id);
  };

  const save = async (
    draft: PersonalTaskDraft,
    source: PersonalTask | null = form?.task ?? null,
  ) => {
    const now = new Date().toISOString();
    const task: PersonalTask = {
      id: source?.id ?? createPersonalId(),
      title: draft.title,
      icon: draft.icon,
      cover: draft.cover,
      tagIds: draft.tagIds,
      statement: draft.statement,
      statementFiles: draft.statementFiles,
      answerKind: draft.answerKind,
      choices: draft.choices,
      shortAnswer: draft.shortAnswer,
      answer: draft.answer ?? createEmptyDocument(),
      answerFiles: draft.answerFiles,
      solution: draft.solution ?? createEmptyDocument(),
      hints: draft.hints ?? createEmptyDocument(),
      checkMode: draft.checkMode,
      favorite: source?.favorite ?? false,
      createdAt: source?.createdAt ?? now,
      updatedAt: source?.updatedAt ?? now,
    };
    const result = await store.save(task);
    if (!result.ok) {
      toast.error(
        result.reason === 'invalid' ? t('personal.form.invalid') : t('personal.saveError'),
      );
      return false;
    }
    toast.success(source ? t('personal.updated') : t('personal.created'));
    return true;
  };

  const setTaskTags = async (task: PersonalTask, tagIds: number[]) => {
    const result = await store.save({ ...task, tagIds });
    if (!result.ok) {
      notifyFailure();
    }
  };

  const createTag = async (name: string, color: TagColor): Promise<PersonalTagCreateResult> => {
    const result = await store.createTag({ name, color });
    if (!result.ok) {
      if (result.reason === 'quota' || result.reason === 'unavailable') {
        notifyFailure();
        return { ok: false, reason: 'failed' };
      }
      return { ok: false, reason: result.reason };
    }
    return { ok: true, id: result.tag.id };
  };

  const removeTask = async (task: PersonalTask) => {
    const result = await store.remove(task.id);
    if (!result.ok) {
      notifyFailure();
      return false;
    }
    toast.success(t('personal.deleted'));
    return true;
  };

  const confirmDelete = async () => {
    if (!deleteId) {
      return;
    }
    const result = await store.remove(deleteId);
    if (!result.ok) {
      notifyFailure();
      return;
    }
    if (viewId === deleteId) {
      setViewId(null);
    }
    toast.success(t('personal.deleted'));
  };

  return {
    status: snapshot.status,
    tasks: snapshot.tasks,
    tags: snapshot.tags,
    filters,
    setFilters,
    resetFilters: () => setFilters(DEFAULT_PERSONAL_TASK_FILTERS),
    visible,
    viewing,
    deleting,
    form,
    openCreate: () => setForm({ key: Date.now(), task: null }),
    openEdit: (task: PersonalTask) => {
      setViewId(null);
      setForm({ key: Date.now(), task });
    },
    openView: (task: PersonalTask) => setViewId(task.id),
    closeView: () => setViewId(null),
    closeForm: () => setForm(null),
    requestDelete: (task: PersonalTask) => setDeleteId(task.id),
    cancelDelete: () => setDeleteId(null),
    confirmDelete,
    removeTask,
    toggleFavorite,
    duplicate,
    save,
    setTaskTags,
    createTag,
  };
};
