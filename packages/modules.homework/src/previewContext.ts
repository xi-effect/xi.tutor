import { createContext } from 'react';
export const PreviewContext = createContext<null | {
  report: (id: string, filled: boolean) => void;
  reset: number;
  values?: Record<string, string | string[]>;
  render?: (q: import('./types').HomeworkQuestion) => import('react').ReactNode;
}>(null);
