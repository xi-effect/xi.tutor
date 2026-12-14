import { createContext } from 'react';
export const PreviewContext = createContext<null | {
  report: (id: string, filled: boolean) => void;
  reset: number;
}>(null);
