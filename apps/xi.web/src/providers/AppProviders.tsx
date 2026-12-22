import { QueryProvider } from 'common.config';
import { CameraPreferencesProvider } from 'modules.board/camera';
import { ShortcutsProvider } from 'modules.shortcuts';
import { lazy, StrictMode, Suspense } from 'react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { RouterWithAuth } from './RouterWithAuth';

const DesktopBootReady = lazy(() => import('./DesktopBootReady'));

export const AppProviders = () => {
  return (
    <StrictMode>
      <ErrorBoundary>
        <QueryProvider>
          <ShortcutsProvider>
            <CameraPreferencesProvider>
              <RouterWithAuth />
              {import.meta.env.MODE === 'electron' && (
                <Suspense fallback={null}>
                  <DesktopBootReady />
                </Suspense>
              )}
            </CameraPreferencesProvider>
          </ShortcutsProvider>
        </QueryProvider>
      </ErrorBoundary>
    </StrictMode>
  );
};
