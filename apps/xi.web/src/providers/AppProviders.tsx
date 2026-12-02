import { QueryProvider } from 'common.config';
import { ShortcutsProvider } from 'modules.shortcuts';
import { StrictMode } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { RouterWithAuth } from './RouterWithAuth';

export const AppProviders = () => {
  return (
    <StrictMode>
      <ErrorBoundary>
        <QueryProvider>
          <ShortcutsProvider>
            <RouterWithAuth />
          </ShortcutsProvider>
        </QueryProvider>
      </ErrorBoundary>
    </StrictMode>
  );
};
