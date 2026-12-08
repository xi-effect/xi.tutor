/**
 * «Передать управление» in the call window: the header button, the dialog that
 * walks the sharer through the checks, the choice of a participant and the
 * confirmation, and the bar that stays on screen while someone is in control.
 */

import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocalParticipant } from '@livekit/components-react';
import { Button } from '@xipkg/button';
import { useCallStore } from '@xipkg/calls-store';
import { Laptop } from '@xipkg/icons';
import { toast } from 'sonner';
import { getNativeOs, isElectronShell, isNativeShell, openUrl } from 'common.platform';
import { useCurrentUser } from 'common.services';
import type { DesktopRemoteControlAction } from 'common.utils';
import { registerShortcutContext } from 'modules.shortcuts';
import { trackDesktopRemoteControl } from '../desktopAnalytics';
import { useCallHeaderSlot } from '../callHeaderSlot';
import { useShareToolbarPresent } from '../shareAnnotations/toolbarPresence';
import {
  RemoteControlHostContext,
  useRemoteControlHost,
  useRemoteControlHostController,
  type RemoteControlHost,
} from './useRemoteControlHost';
import {
  DESKTOP_DOWNLOAD_URL,
  TEXT,
  asksForControl,
  blockerText,
  confirmTitle,
  confirmWarning,
  controlledBy,
  hostEndText,
  stopShortcutHint,
  waitingFor,
} from './texts';

export function RemoteControlHostProvider({ children }: { children: ReactNode }): ReactElement {
  const host = useRemoteControlHostController();
  return (
    <RemoteControlHostContext.Provider value={host}>
      <RemoteControlShortcutBlock phase={host.snapshot.phase} />
      {children}
    </RemoteControlHostContext.Provider>
  );
}

function RemoteControlShortcutBlock({ phase }: { phase: string }) {
  useEffect(() => {
    if (phase === 'idle') return;
    return registerShortcutContext({
      id: 'remote-control-host',
      kind: 'remote-control',
      instanceId: 'host',
      blocking: true,
    });
  }, [phase]);
  return null;
}

function useIsTutor(): boolean {
  const { data: user } = useCurrentUser();
  return user?.default_layout === 'tutor';
}

function isShareCancel(err: unknown): boolean {
  const message = err instanceof Error ? err.message : '';
  return message.includes('Screen share was cancelled');
}

/**
 * `h-auto` lets the padding set the height of `@xipkg/button`.
 * `appearance-none` drops the macOS button control: its hit target is the label,
 * and the painted padding does not receive clicks.
 */
const modalButtonClass = 'h-auto appearance-none px-5 py-2.5';
const secondaryButtonClass =
  'bg-background-page text-text-secondary hover:bg-background-subtle hover:text-text-secondary focus:bg-background-subtle focus:text-text-secondary active:bg-background-subtle active:text-text-secondary h-auto appearance-none px-5 py-2.5';

type DialogProps = {
  host: RemoteControlHost;
  tutor: boolean;
  onClose(): void;
};

type DialogView = {
  title: string;
  body: ReactNode;
  actions: ReactNode;
};

function HostDialog({ host, tutor, onClose }: DialogProps): ReactElement {
  const { localParticipant } = useLocalParticipant();
  const { blocker, checking, people, snapshot } = host;
  const [selected, setSelected] = useState<string | null>(null);
  const [choosingScreen, setChoosingScreen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The «what to share» dialog on top handles its own Escape.
      if (event.key === 'Escape' && !choosingScreen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choosingScreen, onClose]);

  const chooseScreen = () => {
    setChoosingScreen(true);
    void (async () => {
      try {
        // A shared window is replaced: control only works on a whole screen.
        if (localParticipant.isScreenShareEnabled) {
          await localParticipant.setScreenShareEnabled(false);
        }
        // The same gate as the conference share button: screen-recording dialog, then the picker.
        await localParticipant.setScreenShareEnabled(true, { audio: true });
      } catch (err) {
        if (!isShareCancel(err)) {
          console.warn('[modules.calls] screen share for remote control was not started', err);
        }
      } finally {
        setChoosingScreen(false);
      }
    })();
  };

  const role = tutor ? 'tutor' : 'unknown';
  const track = (action: DesktopRemoteControlAction) =>
    trackDesktopRemoteControl({ action, surface: 'dialog', role });

  const cancel = (
    <Button
      type="button"
      variant="none"
      size="m"
      className={secondaryButtonClass}
      onClick={onClose}
    >
      {TEXT.cancel}
    </Button>
  );
  const text = (value: string) => <p className="text-text-secondary text-s-base">{value}</p>;

  const view = ((): DialogView => {
    if (checking) {
      return { title: TEXT.action, body: text(TEXT.checking), actions: cancel };
    }

    if (blocker) {
      const { title, text: description } = blockerText(blocker, tutor);
      let actions: ReactNode;
      if (blocker === 'desktop') {
        actions = (
          <>
            {cancel}
            <Button
              type="button"
              variant="primary"
              size="m"
              className={modalButtonClass}
              onClick={() => {
                track('download');
                void openUrl(DESKTOP_DOWNLOAD_URL);
              }}
            >
              {TEXT.download}
            </Button>
          </>
        );
      } else if (blocker === 'unsupported') {
        actions = (
          <Button
            type="button"
            variant="none"
            size="m"
            className={secondaryButtonClass}
            onClick={onClose}
          >
            {TEXT.close}
          </Button>
        );
      } else if (blocker === 'permission') {
        actions = (
          <>
            {cancel}
            <Button
              type="button"
              variant="primary"
              size="m"
              className={modalButtonClass}
              onClick={() => {
                track('settings');
                host.requestAccess();
              }}
            >
              {TEXT.openSettings}
            </Button>
          </>
        );
      } else {
        actions = (
          <>
            {cancel}
            <Button
              type="button"
              variant="primary"
              size="m"
              className={modalButtonClass}
              disabled={choosingScreen}
              onClick={() => {
                track('choose_screen');
                chooseScreen();
              }}
            >
              {TEXT.chooseScreen}
            </Button>
          </>
        );
      }
      return { title, body: text(description), actions };
    }

    if (people.length === 0) {
      return { title: TEXT.action, body: text(TEXT.noPeople), actions: cancel };
    }

    const controller = snapshot.phase === 'idle' ? null : snapshot.controller;
    // In a one-to-one lesson there is nobody to choose from.
    const chosen = people.find((person) => person.identity === selected) ?? null;
    const target = chosen ?? (people.length === 1 ? people[0] : null);

    if (target && target.identity === controller) {
      return {
        title: TEXT.activeTitle,
        body: text(controlledBy(target.name)),
        actions: (
          <>
            <Button
              type="button"
              variant="none"
              size="m"
              className={secondaryButtonClass}
              onClick={onClose}
            >
              {TEXT.close}
            </Button>
            <Button
              type="button"
              variant="error"
              size="m"
              className={modalButtonClass}
              onClick={() => {
                track('revoke');
                host.revoke();
                onClose();
              }}
            >
              {TEXT.takeBack}
            </Button>
          </>
        ),
      };
    }

    if (target) {
      return {
        title: confirmTitle(target.name),
        body: (
          <>
            {text(confirmWarning(tutor))}
            {getNativeOs() === 'windows' ? text(TEXT.windowsNote) : null}
          </>
        ),
        actions: (
          <>
            {people.length > 1 ? (
              <Button
                type="button"
                variant="none"
                size="m"
                className={secondaryButtonClass}
                onClick={() => setSelected(null)}
              >
                {TEXT.back}
              </Button>
            ) : (
              cancel
            )}
            <Button
              type="button"
              variant="primary"
              size="m"
              className={modalButtonClass}
              onClick={() => {
                track('grant');
                if (host.grant(target.identity)) onClose();
              }}
            >
              {TEXT.action}
            </Button>
          </>
        ),
      };
    }

    return {
      title: TEXT.chooseTitle,
      body: (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {people.map((person) => (
            <li
              key={person.identity}
              className="hover:bg-background-page flex items-center gap-3 rounded-xl py-1.5 pr-1.5 pl-3"
            >
              <span className="text-text-primary text-s-base min-w-0 flex-1 truncate">
                {person.name}
              </span>
              {person.identity === controller ? (
                <span className="text-text-secondary text-xs-base px-2">{TEXT.current}</span>
              ) : (
                <Button
                  type="button"
                  variant="none"
                  size="m"
                  className={secondaryButtonClass}
                  onClick={() => {
                    track('choose');
                    setSelected(person.identity);
                  }}
                >
                  {TEXT.choose}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ),
      actions: cancel,
    };
  })();

  return (
    <div
      className="fixed inset-0 z-[900] flex items-center justify-center bg-black/50 p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={TEXT.action}
        className="bg-background-surface border-border-default flex max-h-full w-full max-w-md flex-col gap-4 overflow-hidden rounded-2xl border p-6 shadow-2xl"
      >
        <h2 className="text-text-primary text-l-base font-semibold">{view.title}</h2>
        <div className="flex min-h-0 flex-col gap-3">{view.body}</div>
        <div className="flex justify-end gap-2">{view.actions}</div>
      </div>
    </div>
  );
}

function HostBar({
  host,
  tutor,
}: {
  host: RemoteControlHost;
  tutor: boolean;
}): ReactElement | null {
  // The share toolbar is on top of the screen and has the same controls.
  const toolbarPresent = useShareToolbarPresent();
  const { snapshot, stopShortcut } = host;
  const { phase, controller, pending, quiet } = snapshot;

  let dot = 'bg-green-500';
  let title: string;
  let detail: string | null = null;
  let actions: ReactNode;

  const role = tutor ? 'tutor' : 'unknown';
  const track = (action: DesktopRemoteControlAction) =>
    trackDesktopRemoteControl({ action, surface: 'bar', role });

  const takeBack = (
    <Button
      type="button"
      variant="error"
      size="m"
      className={modalButtonClass}
      onClick={() => {
        track('revoke');
        host.revoke();
      }}
    >
      {TEXT.takeBack}
    </Button>
  );

  if (phase !== 'idle' && controller) {
    const name = host.nameOf(controller);
    if (phase === 'connecting') {
      dot = 'bg-amber-500 animate-pulse';
      title = TEXT.connectingTitle;
      detail = waitingFor(name);
      actions = (
        <Button
          type="button"
          variant="none"
          size="m"
          className={secondaryButtonClass}
          onClick={() => {
            track('cancel');
            host.revoke();
          }}
        >
          {TEXT.cancel}
        </Button>
      );
    } else if (phase === 'paused') {
      dot = 'bg-amber-500';
      title = TEXT.pausedTitle;
      detail = name;
      actions = (
        <>
          <Button
            type="button"
            variant="none"
            size="m"
            className={secondaryButtonClass}
            onClick={() => {
              track('resume');
              host.resume();
            }}
          >
            {TEXT.resume}
          </Button>
          {takeBack}
        </>
      );
    } else {
      title = TEXT.activeTitle;
      detail = quiet ? `${controlledBy(name)} · ${TEXT.quiet}` : controlledBy(name);
      actions = (
        <>
          <Button
            type="button"
            variant="none"
            size="m"
            className={secondaryButtonClass}
            onClick={() => {
              track('pause');
              host.pause();
            }}
          >
            {TEXT.pause}
          </Button>
          {takeBack}
        </>
      );
    }
  } else if (pending) {
    dot = 'bg-amber-500 animate-pulse';
    title = asksForControl(host.nameOf(pending));
    actions = (
      <>
        <Button
          type="button"
          variant="none"
          size="m"
          className={secondaryButtonClass}
          onClick={() => {
            track('deny');
            host.deny();
          }}
        >
          {TEXT.decline}
        </Button>
        <Button
          type="button"
          variant="primary"
          size="m"
          className={modalButtonClass}
          onClick={() => {
            track('allow');
            host.grant(pending);
          }}
        >
          {TEXT.allow}
        </Button>
      </>
    );
  } else {
    return null;
  }

  if (toolbarPresent) return null;

  return (
    <div className="pointer-events-none fixed top-16 left-1/2 z-[205] flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col items-center gap-1.5">
      <div
        role="status"
        className="bg-background-surface border-border-default pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-3 rounded-2xl border px-3 py-2 shadow-lg"
      >
        <span className={`size-2.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
        <span className="flex min-w-0 flex-col">
          <span className="text-text-primary text-s-base font-medium">{title}</span>
          {detail ? (
            <span className="text-text-secondary text-xs-base truncate">{detail}</span>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-2">{actions}</span>
      </div>
      {phase === 'active' && stopShortcut ? (
        <p className="bg-background-surface border-border-default text-text-secondary text-xs-base pointer-events-auto rounded-xl border px-3 py-1 shadow-lg">
          {stopShortcutHint(stopShortcut)}
        </p>
      ) : null}
    </div>
  );
}

/** Tells the sharer why control ended when it was not their own click. */
function useEndNotices(host: RemoteControlHost, tutor: boolean): void {
  const { ended } = host.snapshot;
  const { nameOf } = host;

  useEffect(() => {
    if (!ended) return;
    trackDesktopRemoteControl({
      action: 'ended',
      reason: ended.reason,
      role: tutor ? 'tutor' : 'unknown',
    });
    if (ended.reason === 'revoked') return;
    const message = hostEndText(ended.reason, nameOf(ended.controller));
    if (message) toast(message);
  }, [ended, nameOf, tutor]);
}

export function RemoteControlHostControls(): ReactElement | null {
  const host = useRemoteControlHost();
  const token = useCallStore((state) => state.token);
  const mode = useCallStore((state) => state.mode);
  const tutor = useIsTutor();
  const [open, setOpen] = useState(false);
  useEndNotices(host, tutor);

  const inCall = Boolean(token);
  // In a browser the button only explains where the feature lives — to the
  // tutor, on a computer; a phone or the mobile app cannot be controlled.
  const offered =
    inCall &&
    (isElectronShell() ||
      (tutor && !isNativeShell() && window.matchMedia('(pointer: fine)').matches));
  const headerSlot = useCallHeaderSlot(offered && mode === 'full');

  useEffect(() => {
    if (!offered) setOpen(false);
  }, [offered]);

  const live = host.snapshot.phase !== 'idle';

  return (
    <>
      {headerSlot
        ? createPortal(
            <button
              type="button"
              onClick={() => {
                trackDesktopRemoteControl({
                  action: 'open',
                  surface: 'header',
                  role: tutor ? 'tutor' : 'unknown',
                });
                setOpen(true);
              }}
              title={tutor ? TEXT.action : TEXT.actionToTutor}
              aria-label={tutor ? TEXT.action : TEXT.actionToTutor}
              aria-haspopup="dialog"
              className={`flex h-10 w-10 appearance-none flex-row items-center justify-center rounded-xl p-0 ${
                live ? 'bg-status-success-background' : 'hover:bg-background-page bg-transparent'
              }`}
            >
              <Laptop className={live ? 'fill-status-success-text' : 'fill-icon-primary'} />
            </button>,
            headerSlot,
          )
        : null}
      {open && offered ? (
        <HostDialog host={host} tutor={tutor} onClose={() => setOpen(false)} />
      ) : null}
      <HostBar host={host} tutor={tutor} />
    </>
  );
}
