import type { HomeworkItem } from '../types';

export type HomeworkActions = {
  edit: (id: string) => void;
  duplicate: (id: string) => void;
  archive: (id: string) => void;
  restore: (id: string) => void;
  remove: (item: HomeworkItem) => void;
  saveAsTemplate: (id: string) => void;
  unavailable: () => void;
};
