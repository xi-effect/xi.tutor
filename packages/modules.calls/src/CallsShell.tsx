import { ReactNode, useEffect, useMemo } from 'react';
import * as CallsPackage from '@xipkg/calls';
import {
  CallsNavigationProvider,
  CallsSessionProvider,
  CallsProvider,
  CallsRuntimeConfigProvider,
  useCallsRuntimeConfig,
  RoomProvider,
  LiveKitProvider,
} from '@xipkg/calls-providers';
import { ModeSyncProvider } from '@xipkg/calls-hooks';
import { useCallStore, useFeaturesStore } from '@xipkg/calls-store';
import { useTanstackCallsNavigation } from './useTanstackCallsNavigation';
import { callsSessionPort } from './callsSession';
import { createCallsRuntimeConfig } from './createCallsRuntimeConfig';
import { useCallsDeps } from './useCallsDeps';
import { ProductCallAnalyticsTracker } from './productAnalytics/ProductCallAnalyticsTracker';
import { BoardCallStorageWarmup } from './boardWarmup/BoardCallStorageWarmup';
import { NativeShareOverlayBridge } from './useNativeShareOverlay';
import { ShareAnnotationPublisher } from './shareAnnotations/useShareAnnotationPublisher';
import { ShareAnnotationsOverlay } from './shareAnnotations/ShareAnnotationsOverlay';
import { ElectronShareAnnotations } from './shareAnnotations/ElectronShareAnnotations';
import { ElectronScreenCapturePrompt } from './shareAnnotations/ElectronScreenCapturePrompt';
import { ElectronShareSourcePicker } from './shareAnnotations/ElectronShareSourcePicker';
import { RemoteControlViewer } from './remoteControl/RemoteControlViewer';
import {
  RemoteControlHostControls,
  RemoteControlHostProvider,
} from './remoteControl/RemoteControlHost';
import { ElectronCallKeepAwake } from './ElectronCallKeepAwake';
import { ElectronPermissionsHydrate } from './ElectronPermissionsHydrate';
import { LiveKitDeadRoomGuard } from './LiveKitDeadRoomGuard';
import { NativeCallPipBridge } from './useNativeCallPip';
import { installMediaPermissionRequestAnalytics } from './productAnalytics/installMediaPermissionRequestAnalytics';
import { LessonRecordingHost } from './lessonRecording/LessonRecordingHost';
import { CallShortcutBridge } from './shortcuts/CallShortcutBridge';
import { createCallShortcutHost } from './shortcuts/callShortcutHost';
import { installNativeWebApiBridges } from 'common.platform';

import '@xipkg/calls-ui/video-security.css';
import '@xipkg/calls-ui/driver.css';
import '@xipkg/calls-ui/grid.css';

// Native OS permission preflight, then analytics around getUserMedia.
installNativeWebApiBridges();
installMediaPermissionRequestAnalytics();

const CallCommandsProvider = (
  CallsPackage as {
    CallCommandsProvider?: (props: { children?: ReactNode }) => ReactNode;
  }
).CallCommandsProvider;

type CallsShellPropsT = {
  children: ReactNode;
};

const CallsShellInit = () => {
  const navigation = useTanstackCallsNavigation();
  const {
    liveKit: { isDevMode, devToken },
  } = useCallsRuntimeConfig();

  useEffect(() => {
    useFeaturesStore.getState().setFeatures({
      chat: true,
      raiseHand: true,
      whiteboard: true,
    });
  }, []);

  useEffect(() => {
    if (!isDevMode || !devToken) return;

    const { updateStore } = useCallStore.getState();
    updateStore('token', devToken);

    const callId = navigation.getCallId();
    if (callId) {
      updateStore('activeClassroom', callId);
    }
  }, [navigation, isDevMode, devToken]);

  return null;
};

const CallsShellProviders = ({ children }: CallsShellPropsT) => {
  const deps = useCallsDeps();

  return (
    <CallsProvider deps={deps}>
      <RoomProvider>
        <LiveKitProvider>
          <ModeSyncProvider>
            <ProductCallAnalyticsTracker />
            <ElectronCallKeepAwake />
            <ElectronPermissionsHydrate />
            <LiveKitDeadRoomGuard />
            <NativeCallPipBridge />
            <NativeShareOverlayBridge />
            <ShareAnnotationPublisher />
            <ShareAnnotationsOverlay />
            <RemoteControlHostProvider>
              <ElectronShareAnnotations />
              <RemoteControlHostControls />
            </RemoteControlHostProvider>
            <ElectronShareSourcePicker />
            <ElectronScreenCapturePrompt />
            <RemoteControlViewer />
            <BoardCallStorageWarmup />
            <LessonRecordingHost />
            <CallShortcutBridge />
            {CallCommandsProvider ? (
              <CallCommandsProvider>{children}</CallCommandsProvider>
            ) : (
              children
            )}
            <CallsShellInit />
          </ModeSyncProvider>
        </LiveKitProvider>
      </RoomProvider>
    </CallsProvider>
  );
};

export const CallsShell = ({ children }: CallsShellPropsT) => {
  const shortcutHost = useMemo(() => createCallShortcutHost('call'), []);
  const runtimeConfig = useMemo(
    () => ({ ...createCallsRuntimeConfig(), shortcuts: shortcutHost }),
    [shortcutHost],
  );

  return (
    <CallsRuntimeConfigProvider config={runtimeConfig}>
      <CallsNavigationProvider useNavigation={useTanstackCallsNavigation}>
        <CallsSessionProvider session={callsSessionPort}>
          <CallsShellProviders>{children}</CallsShellProviders>
        </CallsSessionProvider>
      </CallsNavigationProvider>
    </CallsRuntimeConfigProvider>
  );
};
