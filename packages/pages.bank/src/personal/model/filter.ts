import { documentToPlainText } from './document';
import type { PersonalTask, PersonalTaskFilters } from './types';

export const DEFAULT_PERSONAL_TASK_FILTERS: PersonalTaskFilters = {
  search: '',
  tagIds: [],
  favoritesOnly: false,
};

export const hasActivePersonalFilters = (filters: PersonalTaskFilters): boolean =>
  Boolean(filters.search.trim()) || filters.tagIds.length > 0 || filters.favoritesOnly;

export const hasOnlyFavoritesFilter = (filters: PersonalTaskFilters): boolean =>
  filters.favoritesOnly && !filters.search.trim() && filters.tagIds.length === 0;

const byRecent = (left: PersonalTask, right: PersonalTask): number => {
  const byDate = right.updatedAt.localeCompare(left.updatedAt);
  if (byDate !== 0) {
    return byDate;
  }
  return left.title.localeCompare(right.title, 'ru');
};

export const filterPersonalTasks = (
  tasks: PersonalTask[],
  filters: PersonalTaskFilters,
): PersonalTask[] => {
  const needle = filters.search.trim().toLocaleLowerCase();

  return tasks
    .filter((task) => {
      if (filters.favoritesOnly && !task.favorite) {
        return false;
      }
      if (filters.tagIds.some((id) => !task.tagIds.includes(id))) {
        return false;
      }
      if (!needle) {
        return true;
      }
      const haystack = `${task.title}\n${documentToPlainText(task.statement)}`.toLocaleLowerCase();
      return haystack.includes(needle);
    })
    .sort(byRecent);
};
