import { QueryProvider } from 'common.config';
import { CameraPreferencesProvider } from 'modules.board/camera';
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
            <CameraPreferencesProvider>
              <RouterWithAuth />
            </CameraPreferencesProvider>
          </ShortcutsProvider>
        </QueryProvider>
      </ErrorBoundary>
    </StrictMode>
  );
};
