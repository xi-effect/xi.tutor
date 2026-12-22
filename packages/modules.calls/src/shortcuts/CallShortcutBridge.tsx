import { useCallback, useEffect, useRef } from 'react';
import {
  useConnectionState,
  useLocalParticipant,
  useRoomContext,
  useTrackToggle,
} from '@livekit/components-react';
import {
  useCallBackNavigation,
  useCannotUseDevice,
  usePersistentUserChoices,
} from '@xipkg/calls-hooks';
import { useRaisedHands } from '@xipkg/calls-risehand';
import { useChatStore } from '@xipkg/calls-chat';
import { useCallStore, useFocusModeStore } from '@xipkg/calls-store';
import { ConnectionState, Track } from 'livekit-client';
import { toast } from 'sonner';
import { getSovliumDesktop, isDesktopNative } from 'common.platform';
import { useCallsRuntimeConfig } from '@xipkg/calls-providers';
import {
  bindingText,
  canonicalBinding,
  detectPlatform,
  getResolvedShortcuts,
  runSystemShortcut,
  setSystemOwnedChords,
  toElectronAccelerator,
  trackShortcutBindingEvent,
  useShortcutRevision,
  useShortcutScope,
} from 'modules.shortcuts';
import { toggleFloatingCallWindow } from '../useNativeCallPip';
import type { CallCommandId, ManagedCallShortcutHost } from './callShortcutHost';

const COMMAND_LABELS: Record<string, CallCommandId> = {
  'call.microphone.toggle': 'microphone.toggle',
  'call.camera.toggle': 'camera.toggle',
  'call.screenShare.toggle': 'screenShare.toggle',
  'call.hand.toggle': 'hand.toggle',
  'call.chat.toggle': 'chat.toggle',
  'call.layout.toggle': 'layout.toggle',
  'call.leave': 'leave',
  'call.microphone.pushToTalk': 'microphone.pushToTalk',
};

function plainShortcutText(key: string): string {
  if (key === 'keys.primary' || key === 'keys.control') return 'Ctrl';
  if (key === 'keys.alt') return 'Alt';
  if (key === 'keys.shift') return 'Shift';
  if (key === 'keys.meta') return 'Win';
  if (key.startsWith('mouse.')) {
    const button = Number(key.slice('mouse.'.length));
    return Number.isFinite(button) ? `Mouse${button + 1}` : key;
  }
  return key;
}

function useCallShortcutHost(): ManagedCallShortcutHost | null {
  const config = useCallsRuntimeConfig() as { shortcuts?: ManagedCallShortcutHost };
  return config.shortcuts ?? null;
}

const GLOBAL_ACTIONS = new Set([
  'call.microphone.toggle',
  'call.camera.toggle',
  'call.hand.toggle',
  'call.window.float',
]);

export function CallShortcutBridge() {
  const connection = useConnectionState();
  const connected = connection === ConnectionState.Connected;
  const { isMicrophoneEnabled } = useLocalParticipant();
  const microphoneBlocked = useCannotUseDevice('audioinput');
  const cameraBlocked = useCannotUseDevice('videoinput');
  const { saveAudioInputEnabled, saveVideoInputEnabled } = usePersistentUserChoices();
  const microphoneToggle = useTrackToggle({
    source: Track.Source.Microphone,
    onChange: (enabled, isUserInitiated) => {
      if (isUserInitiated) saveAudioInputEnabled(enabled);
    },
  });
  const cameraToggle = useTrackToggle({
    source: Track.Source.Camera,
    onChange: (enabled, isUserInitiated) => {
      if (isUserInitiated) saveVideoInputEnabled(enabled);
    },
  });
  const room = useRoomContext();
  const screenShareToggle = useTrackToggle({
    source: Track.Source.ScreenShare,
    captureOptions: { audio: true, selfBrowserSurface: 'include' },
  });
  const { toggleHand, isPending: handPending } = useRaisedHands();
  const { leaveToClassroom } = useCallBackNavigation();
  const updateChat = useChatStore((state) => state.updateStore);
  const carouselType = useCallStore((state) => state.carouselType);
  const preferredFocusLayout = useCallStore((state) => state.preferredFocusLayout);
  const updateCall = useCallStore((state) => state.updateStore);
  const focusMode = useFocusModeStore((state) => state.focusMode);
  const setFocusMode = useFocusModeStore((state) => state.setFocusMode);
  const revision = useShortcutRevision();
  const host = useCallShortcutHost();

  const micChain = useRef(Promise.resolve());
  const cameraChain = useRef(Promise.resolve());
  const shareChain = useRef(Promise.resolve());
  const micEpoch = useRef(0);
  const talkEpoch = useRef<number | null>(null);
  const micEnabledRef = useRef(isMicrophoneEnabled);
  const expectedMic = useRef<boolean | null>(null);
  micEnabledRef.current = isMicrophoneEnabled;

  useEffect(() => {
    if (expectedMic.current !== null && isMicrophoneEnabled === expectedMic.current) {
      expectedMic.current = null;
      return;
    }
    if (talkEpoch.current !== null) {
      talkEpoch.current = null;
      micEpoch.current += 1;
    }
  }, [isMicrophoneEnabled]);

  const enqueue = (chain: { current: Promise<void> }, task: () => Promise<unknown>) => {
    chain.current = chain.current
      .then(() => task())
      .then(
        () => undefined,
        () => undefined,
      );
  };

  const toggleMicrophone = useCallback(
    (enabled?: boolean) => {
      micEpoch.current += 1;
      talkEpoch.current = null;
      enqueue(micChain, () => microphoneToggle.toggle(enabled));
    },
    [microphoneToggle],
  );

  useShortcutScope({
    kind: 'call',
    instanceId: 'call',
    focused: () => connected,
    available: (actionId) => {
      if (!connected) return false;
      if (
        (actionId === 'call.microphone.toggle' || actionId === 'call.microphone.pushToTalk') &&
        microphoneBlocked
      ) {
        return false;
      }
      if (actionId === 'call.camera.toggle' && cameraBlocked) return false;
      if (actionId === 'call.window.float' && !isDesktopNative()) return false;
      if (actionId === 'call.hand.toggle' && handPending) return false;
      return true;
    },
    handlers: {
      'call.microphone.toggle': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('microphone.toggle')) return false;
          void handlers.toggleMicrophone();
          return true;
        }
        toggleMicrophone();
        return true;
      },
      'call.camera.toggle': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('camera.toggle')) return false;
          void handlers.toggleCamera();
          return true;
        }
        enqueue(cameraChain, () => cameraToggle.toggle());
        return true;
      },
      'call.hand.toggle': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('hand.toggle')) return false;
          void handlers.toggleHand();
          return true;
        }
        if (handPending) return false;
        void toggleHand();
        return true;
      },
      'call.screenShare.toggle': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('screenShare.toggle')) return false;
          void handlers.toggleScreenShare();
          return true;
        }
        enqueue(shareChain, async () => {
          if (screenShareToggle.enabled) {
            room.localParticipant.getTrackPublications().forEach((publication) => {
              if (
                publication.source === Track.Source.ScreenShare ||
                publication.source === Track.Source.ScreenShareAudio
              ) {
                publication.track?.mediaStreamTrack.stop();
              }
            });
            await screenShareToggle.toggle(false);
            return;
          }
          await screenShareToggle.toggle();
        });
        return true;
      },
      'call.chat.toggle': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('chat.toggle')) return false;
          handlers.toggleChat();
          return true;
        }
        updateChat('isChatOpen', !useChatStore.getState().isChatOpen);
        return true;
      },
      'call.layout.toggle': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('layout.toggle')) return false;
          handlers.toggleLayout();
          return true;
        }
        if (focusMode) setFocusMode(false);
        const next = carouselType === 'grid' ? preferredFocusLayout : 'grid';
        updateCall('carouselType', next);
        return true;
      },
      'call.window.float': () => toggleFloatingCallWindow(),
      'call.fullscreen.toggle': () => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
        return true;
      },
      'call.microphone.pushToTalk': (invocation) => {
        if (invocation.phase === 'start') {
          if (micEnabledRef.current) {
            talkEpoch.current = null;
            return true;
          }
          const epoch = micEpoch.current + 1;
          micEpoch.current = epoch;
          talkEpoch.current = epoch;
          expectedMic.current = true;
          enqueue(micChain, async () => {
            if (host?.isClaimed()) {
              const handlers = host.getHandlers();
              if (handlers?.isAvailable('microphone.pushToTalk')) {
                const result = await handlers.toggleMicrophone(true);
                if (
                  result &&
                  typeof result === 'object' &&
                  'ok' in result &&
                  result.ok === false &&
                  talkEpoch.current === epoch
                ) {
                  talkEpoch.current = null;
                  expectedMic.current = null;
                }
              }
              return;
            }
            await microphoneToggle.toggle(true);
          });
          return true;
        }
        if (
          invocation.phase === 'end' &&
          talkEpoch.current !== null &&
          talkEpoch.current === micEpoch.current
        ) {
          talkEpoch.current = null;
          expectedMic.current = false;
          enqueue(micChain, async () => {
            if (host?.isClaimed()) {
              const handlers = host.getHandlers();
              if (handlers?.isAvailable('microphone.pushToTalk'))
                await handlers.toggleMicrophone(false);
              return;
            }
            await microphoneToggle.toggle(false);
          });
        }
        return true;
      },
      'call.leave': () => {
        if (host?.isClaimed()) {
          const handlers = host.getHandlers();
          if (!handlers?.isAvailable('leave')) return false;
          handlers.leave();
          return true;
        }
        leaveToClassroom();
        return true;
      },
    },
  });

  useEffect(() => {
    if (!host) return;
    const labels: Partial<Record<CallCommandId, string>> = {};
    for (const item of getResolvedShortcuts()) {
      const commandId = COMMAND_LABELS[item.action.id];
      if (!commandId) continue;
      labels[commandId] =
        item.source === 'disabled' || item.bindings.length === 0
          ? ''
          : item.bindings
              .map((itemBinding) => bindingText(itemBinding, plainShortcutText))
              .join(' / ');
    }
    host.setLabels(labels);
  }, [host, revision]);

  useEffect(() => {
    const desktop = getSovliumDesktop();
    const shortcuts = desktop && 'shortcuts' in desktop ? desktop.shortcuts : undefined;
    if (!shortcuts) return;
    if (!connected) {
      setSystemOwnedChords([]);
      void shortcuts.sync([]).catch(() => undefined);
      return;
    }
    const platform = detectPlatform();
    const entries = getResolvedShortcuts().flatMap((item) => {
      if (!item.systemGlobal || !GLOBAL_ACTIONS.has(item.action.id)) return [];
      return item.bindings.flatMap((itemBinding) => {
        const accelerator = toElectronAccelerator(itemBinding, platform);
        return accelerator ? [{ actionId: item.action.id, accelerator }] : [];
      });
    });
    let cancelled = false;
    void shortcuts
      .sync(entries)
      .then((result) => {
        if (cancelled) return;
        const owned = result.entries.filter((entry) => entry.ok).map((entry) => entry.accelerator);
        const ownedChords = getResolvedShortcuts().flatMap((item) =>
          item.bindings.flatMap((itemBinding) => {
            const accelerator = toElectronAccelerator(itemBinding, platform);
            return accelerator && owned.includes(accelerator)
              ? [canonicalBinding(itemBinding, platform)]
              : [];
          }),
        );
        setSystemOwnedChords(ownedChords);
        result.entries
          .filter((entry) => !entry.ok)
          .forEach((entry) => {
            trackShortcutBindingEvent('SHORTCUT_GLOBAL_REGISTRATION_FAILED', {
              id: entry.actionId,
              category: 'call',
            });
          });
        if (result.entries.some((entry) => !entry.ok)) {
          toast.error(
            'Системное сочетание не удалось зарегистрировать. Внутри sovlium оно продолжит работать.',
          );
        }
      })
      .catch(() => {
        setSystemOwnedChords([]);
      });
    const unsubscribe = shortcuts.onFired((actionId) => {
      runSystemShortcut(actionId);
    });
    return () => {
      cancelled = true;
      unsubscribe();
      setSystemOwnedChords([]);
      void shortcuts.sync([]).catch(() => undefined);
    };
  }, [connected, revision]);

  return null;
}
