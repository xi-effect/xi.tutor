/**
 * Sharer side of remote control (Electron shell): wires the host session to
 * the LiveKit room and to the shell, and tells the UI what stands in the way
 * of handing control over.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  useConnectionState,
  useLocalParticipant,
  useRemoteParticipants,
  useRoomContext,
} from '@livekit/components-react';
import { ConnectionState, RoomEvent, Track, type Participant } from 'livekit-client';
import {
  SHARE_SOURCE_CHANGE_EVENT,
  getLastShareSource,
  getRemoteControlStatus,
  isElectronShell,
  readSystemText,
  writeSystemText,
  onRemoteControlStopped,
  releaseRemoteInput,
  requestRemoteControlAccess,
  sendRemoteInput,
  setRemoteControlActive,
  type RemoteControlStatus,
} from 'common.platform';
import { RemoteControlHostSession, type HostSnapshot } from './hostSession';
import { REMOTE_CONTROL_TOPIC, decodeRemoteControl, encodeRemoteControl } from './protocol';
import type { HostBlocker } from './texts';

/** Picks up the Accessibility switch and a rearranged display without restarting the share. */
const STATUS_POLL_MS = 2000;
const TICK_MS = 1000;

export type RemoteControlPerson = { identity: string; name: string };

export type RemoteControlHost = {
  snapshot: HostSnapshot;
  /** What has to be fixed before control can be handed over; `null` — nothing. */
  blocker: HostBlocker | null;
  /** The shell has not answered for the current share yet. */
  checking: boolean;
  /** Everyone else in the call. */
  people: RemoteControlPerson[];
  /** System-wide shortcut that takes control back, as shown to the user. */
  stopShortcut: string | null;
  nameOf(identity: string): string;
  /** Hands control over; the caller has already asked the sharer to confirm. */
  /** @returns whether a session was started. */
  grant(identity: string): boolean;
  revoke(): void;
  pause(): void;
  resume(): void;
  deny(): void;
  /** macOS: shows the Accessibility prompt and opens its settings pane. */
  requestAccess(): void;
};

export const RemoteControlHostContext = createContext<RemoteControlHost | null>(null);

export function useRemoteControlHost(): RemoteControlHost {
  const host = useContext(RemoteControlHostContext);
  if (!host) throw new Error('RemoteControlHostProvider is missing');
  return host;
}

type CheckedStatus = { status: RemoteControlStatus; shareKey: string };

function blockerOf(status: RemoteControlStatus, sharing: boolean): HostBlocker | null {
  if (!status.supported) return 'unsupported';
  if (!status.trusted) return 'permission';
  if (!sharing) return 'share';
  if (getLastShareSource()?.kind === 'window') return 'window';
  if (status.display === 'ok') return null;
  return status.display === 'unreachable' ? 'display-unreachable' : 'display-unknown';
}

export function useRemoteControlHostController(): RemoteControlHost {
  const electron = isElectronShell();
  const room = useRoomContext();
  const { localParticipant, isScreenShareEnabled } = useLocalParticipant();
  const connectionState = useConnectionState();
  const remoteParticipants = useRemoteParticipants();
  // A signal reconnect keeps the data channels; a full one does not.
  const connected =
    connectionState === ConnectionState.Connected ||
    connectionState === ConnectionState.SignalReconnecting;

  const roomRef = useRef(room);
  roomRef.current = room;
  const localRef = useRef(localParticipant);
  localRef.current = localParticipant;

  const [stopShortcut, setStopShortcut] = useState<string | null>(null);
  const [checked, setChecked] = useState<CheckedStatus | null>(null);
  const [sourceVersion, setSourceVersion] = useState(0);

  const [session] = useState(
    () =>
      new RemoteControlHostSession({
        publish(message, to) {
          void localRef.current
            .publishData(encodeRemoteControl(message), {
              reliable: true,
              topic: REMOTE_CONTROL_TOPIC,
              destinationIdentities: to,
            })
            .catch((err) => {
              console.warn('[modules.calls] remote control message failed', err);
            });
        },
        async activate(heldOnRenew) {
          const result = await setRemoteControlActive(true, heldOnRenew);
          if (result.active) setStopShortcut(result.stopShortcut);
          return result.active;
        },
        deactivate() {
          void setRemoteControlActive(false).catch((err) => {
            console.warn('[modules.calls] remote control stop failed', err);
          });
        },
        inject: sendRemoteInput,
        releaseInput: releaseRemoteInput,
        readClipboard: readSystemText,
        writeClipboard: writeSystemText,
        isPresent: (identity) => roomRef.current.remoteParticipants.has(identity),
        now: () => performance.now(),
        createSessionId: () => crypto.randomUUID(),
      }),
  );
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);

  // The shell answers for the display that is shared right now; an answer
  // given before the share started (or for the previous one) is not used.
  const shareTrackSid = localParticipant.getTrackPublication(Track.Source.ScreenShare)?.trackSid;
  const shareKey = isScreenShareEnabled ? `${shareTrackSid ?? 'starting'}:${sourceVersion}` : 'off';
  const shareKeyRef = useRef(shareKey);
  shareKeyRef.current = shareKey;

  useEffect(() => {
    if (!electron) return;
    const onSource = () => setSourceVersion((version) => version + 1);
    window.addEventListener(SHARE_SOURCE_CHANGE_EVENT, onSource);
    return () => window.removeEventListener(SHARE_SOURCE_CHANGE_EVENT, onSource);
  }, [electron]);

  useEffect(() => {
    if (!electron || !connected) {
      setChecked(null);
      return;
    }
    let cancelled = false;
    let timer: number | undefined;
    let checkingStatus = false;
    const refresh = () => {
      if (checkingStatus) return;
      checkingStatus = true;
      window.clearTimeout(timer);
      const key = shareKeyRef.current;
      void getRemoteControlStatus()
        .then((status) => {
          if (cancelled) return;
          setChecked((current) =>
            current &&
            current.shareKey === key &&
            current.status.supported === status.supported &&
            current.status.trusted === status.trusted &&
            current.status.display === status.display
              ? current
              : { status, shareKey: key },
          );
        })
        .catch((err) => {
          console.warn('[modules.calls] remote control status failed', err);
        })
        .finally(() => {
          checkingStatus = false;
          if (!cancelled) timer = window.setTimeout(refresh, STATUS_POLL_MS);
        });
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [electron, connected, shareKey]);

  const fresh = checked !== null && checked.shareKey === shareKey;
  const checking = electron && connected && !fresh;
  let blocker: HostBlocker | null = null;
  if (!electron) blocker = 'desktop';
  else if (fresh) blocker = blockerOf(checked.status, isScreenShareEnabled);

  const available = electron && connected && fresh && blocker === null;
  useEffect(() => {
    session.setAvailable(available);
    // `snapshot.available`: the session drops it on its own when the room disconnects.
  }, [session, available, snapshot.available]);

  useEffect(() => {
    if (!electron) return;

    const onData = (
      payload: Uint8Array,
      participant?: Participant,
      _kind?: unknown,
      topic?: string,
    ) => {
      // The sender is the participant LiveKit delivered the packet from, never a field of it.
      if (topic !== REMOTE_CONTROL_TOPIC || !participant || participant.isLocal) return;
      const message = decodeRemoteControl(payload);
      if (message) session.handleMessage(participant.identity, message);
    };
    const onJoined = (participant: Participant) => session.participantJoined(participant.identity);
    const onLeft = (participant: Participant) => session.participantLeft(participant.identity);
    const onInterrupted = () => session.connectionInterrupted();
    const onDisconnected = () => session.disconnected();

    room.on(RoomEvent.DataReceived, onData);
    room.on(RoomEvent.ParticipantConnected, onJoined);
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    room.on(RoomEvent.SignalReconnecting, onInterrupted);
    room.on(RoomEvent.Reconnecting, onDisconnected);
    room.on(RoomEvent.Disconnected, onDisconnected);
    return () => {
      room.off(RoomEvent.DataReceived, onData);
      room.off(RoomEvent.ParticipantConnected, onJoined);
      room.off(RoomEvent.ParticipantDisconnected, onLeft);
      room.off(RoomEvent.SignalReconnecting, onInterrupted);
      room.off(RoomEvent.Reconnecting, onDisconnected);
      room.off(RoomEvent.Disconnected, onDisconnected);
    };
  }, [electron, room, session]);

  useEffect(() => {
    if (!electron) return;
    const timer = window.setInterval(() => session.tick(), TICK_MS);
    const unsubscribe = onRemoteControlStopped((reason) => {
      session.nativeStopped(reason === 'shortcut');
    });
    const onPageHide = () => session.shutdown();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(timer);
      unsubscribe();
      window.removeEventListener('pagehide', onPageHide);
      session.shutdown();
    };
  }, [electron, session]);

  const people = useMemo(
    () =>
      remoteParticipants.map((participant) => ({
        identity: participant.identity,
        name: participant.name || participant.identity,
      })),
    [remoteParticipants],
  );
  const peopleRef = useRef(people);
  peopleRef.current = people;
  /** Names outlive the participant: «… больше не в звонке» still needs one. */
  const names = useRef(new Map<string, string>());
  for (const person of people) names.current.set(person.identity, person.name);

  const nameOf = useCallback(
    (identity: string) =>
      peopleRef.current.find((person) => person.identity === identity)?.name ??
      names.current.get(identity) ??
      identity,
    [],
  );

  const requestAccess = useCallback(() => {
    void requestRemoteControlAccess().catch((err) => {
      console.warn('[modules.calls] remote control access request failed', err);
    });
  }, []);

  return useMemo(
    () => ({
      snapshot,
      blocker,
      checking,
      people,
      stopShortcut,
      nameOf,
      grant: (identity: string) => session.grant(identity),
      revoke: () => session.revoke(),
      pause: () => session.pause(),
      resume: () => session.resume(),
      deny: () => session.deny(),
      requestAccess,
    }),
    [snapshot, blocker, checking, people, stopShortcut, nameOf, session, requestAccess],
  );
}
