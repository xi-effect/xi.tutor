/**
 * Viewer side of remote control: once the sharer hands control over, a layer
 * over the picture of their screen share streams the mouse and the keyboard
 * to them. Works in the browser app as well as in the shell.
 *
 * The layer is a separate mode of the share tile: it is only there while the
 * local participant is in control, it is framed, and a banner says whose
 * computer is being driven and how to stop.
 */

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useLocalParticipant, useRoomContext, useTracks } from '@livekit/components-react';
import { RoomEvent, Track, type Participant } from 'livekit-client';
import { ArrowBottom, ArrowUp, Hand } from '@xipkg/icons';
import { readText, writeText, type RemoteInput, type RemoteMouseButton } from 'common.platform';
import { registerShortcutContext } from 'modules.shortcuts';
import { useCurrentUser } from 'common.services';
import { trackDesktopRemoteControl } from '../desktopAnalytics';
import { useVideoElement } from '../shareAnnotations/videoElement';
import {
  normalizePoint,
  parseObjectFit,
  videoContentRect,
  visibleRect,
  type Rect,
} from './geometry';
import { InputEncoder } from './inputEncoder';
import {
  clipboardAction,
  isComposingKey,
  keyboardEventToInput,
  modifiersOf,
  remoteOrigin,
  textToInputs,
} from './keymap';
import { REMOTE_CONTROL_TOPIC, decodeRemoteControl, encodeRemoteControl } from './protocol';
import { TEXT, VIEWER_NOTICE_TEXT, controlledBy, viewerControlling } from './texts';
import { RemoteControlViewerSession, type ViewerHostView } from './viewerSession';

const TICK_MS = 1000;
/** A share whose computer has not announced remote control. */
const QUIET: ViewerHostView = {
  available: false,
  controller: null,
  controlling: false,
  paused: false,
  request: null,
  notice: null,
};
const LINE_HEIGHT_PX = 40;
const PAGE_HEIGHT_PX = 800;
/** A picture smaller than this cannot be pointed at with any precision. */
const MIN_LAYER_PX = 80;
/** Pointer moves wait for the previous one to leave, but not longer than this. */
const MAX_LOSSY_WAIT_MS = 250;

const BUTTONS: Record<number, RemoteMouseButton> = { 0: 'left', 1: 'middle', 2: 'right' };
/** Bits of `MouseEvent.buttons`. */
const BUTTON_MASK: Record<RemoteMouseButton, number> = { left: 1, right: 2, middle: 4 };

type Placement = {
  /** The whole picture; it is what coordinates are relative to. */
  content: Rect;
  /** The part of it that is on screen. */
  visible: Rect;
};

/** Read from the live layout, so zoom, resizing and a new resolution need no bookkeeping. */
function measureVideo(video: HTMLVideoElement): Placement | null {
  const view = video.ownerDocument.defaultView;
  if (!view || !video.isConnected) return null;
  const bounds = video.getBoundingClientRect();
  const element = {
    left: bounds.left,
    top: bounds.top,
    width: bounds.width,
    height: bounds.height,
  };
  const fit = parseObjectFit(view.getComputedStyle(video).objectFit);
  const content = videoContentRect(element, video.videoWidth, video.videoHeight, fit);
  return content ? { content, visible: visibleRect(content, element) } : null;
}

function wheelScale(event: WheelEvent): number {
  if (event.deltaMode === 1) return LINE_HEIGHT_PX;
  if (event.deltaMode === 2) return PAGE_HEIGHT_PX;
  return 1;
}

/** 0.00001 of the widest display is a fraction of a pixel; the message gets shorter. */
function compact(value: number): number {
  return Math.round(value * 1e5) / 1e5;
}

function block(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Streams pointer, wheel and keyboard activity while control is on.
 * Events are taken from the window, against the live picture: the overlay
 * itself moves with the layout, leaves the top layer when the video is
 * fullscreen, and loses pointer capture when the cursor walks off it.
 * `sink` is an invisible text field: it is what makes composed input
 * (dead keys, an IME, a virtual keyboard) arrive as text.
 */
function useInputCapture(
  surface: HTMLDivElement | null,
  sink: HTMLTextAreaElement | null,
  video: HTMLVideoElement,
  emit: (input: RemoteInput) => void,
  lossyBusy: () => boolean,
  clipboard: {
    /** Writes text copied on the sharer's computer into the local clipboard. */
    flush(): Promise<void>;
    /** Sends the local clipboard before a paste shortcut, and resolves once it is on the way. */
    paste(text: string): Promise<void>;
  },
): void {
  const emitRef = useRef(emit);
  emitRef.current = emit;
  const lossyBusyRef = useRef(lossyBusy);
  lossyBusyRef.current = lossyBusy;
  const clipboardRef = useRef(clipboard);
  clipboardRef.current = clipboard;
  const videoRef = useRef(video);
  videoRef.current = video;
  const view = video.ownerDocument.defaultView;

  useEffect(() => {
    if (!surface || !sink || !view) return;
    const doc = view.document;
    const origin = remoteOrigin();
    const encoder = new InputEncoder((input) => emitRef.current(input), origin);
    let cachedVideo: HTMLVideoElement | null = null;
    let cached: Placement | null = null;

    const placementOf = (element: HTMLVideoElement): Placement | null => {
      const next = measureVideo(element);
      if (next) {
        cachedVideo = element;
        cached = next;
        return next;
      }
      // A layout frame can report 0×0 before the new tile has a frame.
      return cachedVideo === element ? cached : null;
    };

    const pointOf = (event: MouseEvent, element: HTMLVideoElement) => {
      const placement = placementOf(element);
      if (!placement) return null;
      const point = normalizePoint(event.clientX, event.clientY, placement.content);
      return { x: compact(point.x), y: compact(point.y) };
    };

    const overVideo = (event: MouseEvent, element: HTMLVideoElement): boolean => {
      if (!element.isConnected) return false;
      const rect = element.getBoundingClientRect();
      return (
        event.clientX >= rect.left &&
        event.clientX <= rect.left + rect.width &&
        event.clientY >= rect.top &&
        event.clientY <= rect.top + rect.height
      );
    };

    // The banner sits in the overlay, over the picture. Its buttons must stay clickable.
    const isBanner = (event: Event): boolean => {
      const target = event.target;
      const layer = surface.parentElement;
      if (!layer || !(target instanceof Node)) return false;
      return layer.contains(target) && !surface.contains(target);
    };

    const focusSink = () => {
      // Focusing a field outside the fullscreen element would leave fullscreen.
      const fullscreen = doc.fullscreenElement;
      if (fullscreen && !fullscreen.contains(sink)) return;
      sink.focus({ preventScroll: true });
    };

    const onPointerDown = (event: PointerEvent) => {
      const element = videoRef.current;
      if (!element || isBanner(event) || !overVideo(event, element)) return;
      block(event);
      void clipboardRef.current.flush();
      focusSink();
      const button = BUTTONS[event.button];
      const point = pointOf(event, element);
      if (!button || !point) return;
      encoder.pointerDown(button, point, modifiersOf(event), event.timeStamp);
    };

    const onPointerMove = (event: PointerEvent) => {
      const element = videoRef.current;
      if (!element || isBanner(event)) return;
      const dragging = encoder.hasPressed();
      // Outside the picture a free cursor belongs to the conference (Вид, chat).
      // A held button keeps driving, clamped to the edge of the picture.
      if (!dragging && !overVideo(event, element)) return;
      const point = pointOf(event, element);
      if (!point) return;
      block(event);
      const button = BUTTONS[event.button];
      if (!button) {
        encoder.pointerMove(point);
      } else if (event.buttons & BUTTON_MASK[button]) {
        encoder.pointerDown(button, point, modifiersOf(event), event.timeStamp);
      } else {
        encoder.pointerUp(button, point, modifiersOf(event));
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!encoder.hasPressed()) return;
      const element = videoRef.current;
      block(event);
      const button = BUTTONS[event.button];
      const point = element ? pointOf(event, element) : null;
      if (button && point) encoder.pointerUp(button, point, modifiersOf(event));
      else encoder.releaseAll();
    };

    const onPointerCancel = () => {
      if (encoder.hasPressed()) encoder.releaseAll();
    };

    const onLeaveWindow = (event: PointerEvent) => {
      if (event.relatedTarget === null) encoder.releaseAll();
    };

    const onVisibility = () => {
      if (doc.visibilityState === 'hidden') encoder.releaseAll();
    };

    const onWheel = (event: WheelEvent) => {
      const element = videoRef.current;
      if (!element || isBanner(event) || !overVideo(event, element)) return;
      block(event);
      const scale = wheelScale(event);
      // Shift has already turned the scroll sideways here; it must not do so again there.
      encoder.wheel(event.deltaX * scale, event.deltaY * scale, {
        ...modifiersOf(event),
        shift: false,
      });
    };

    const keysActive = (): boolean => {
      if (doc.activeElement === sink) return true;
      // The picture itself is the top layer, so the sink cannot take focus.
      const element = videoRef.current;
      return doc.fullscreenElement === element;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!keysActive()) return;
      // Composed text and the keys of a virtual keyboard arrive through the field below.
      if (isComposingKey(event) || event.key === 'Unidentified') return;
      // The banner is not on screen while the picture itself is fullscreen.
      // Escape leaves that mode; the sharer still receives the key.
      if (doc.fullscreenElement === videoRef.current && event.key === 'Escape') {
        const input = keyboardEventToInput(event, origin);
        if (input) encoder.key(input);
        return;
      }
      block(event);
      const input = keyboardEventToInput(event, origin);
      if (!input) return;
      // Paste reads this computer and puts that text on the sharer's clipboard first.
      if (clipboardAction(input) === 'paste') {
        void clipboardRef.current
          .flush()
          .then(() => readText().catch(() => ''))
          .then(async (text) => {
            await clipboardRef.current.paste(text);
            encoder.key(input);
          });
        return;
      }
      void clipboardRef.current.flush();
      encoder.key(input);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (keysActive()) block(event);
    };

    const sendText = (text: string | null) => {
      for (const input of textToInputs(text ?? '')) encoder.key(input);
      sink.value = '';
    };
    const onCompositionEnd = (event: CompositionEvent) => sendText(event.data);
    const onInput = (event: Event) => {
      const { inputType, data, isComposing } = event as InputEvent;
      if (isComposing) return;
      if (inputType === 'insertText' || inputType === 'insertReplacementText') sendText(data);
      else if (inputType !== 'insertCompositionText') sink.value = '';
    };

    const onClipboard = (event: Event) => {
      if (event.target === sink || keysActive()) block(event);
    };

    const swallow = (event: MouseEvent) => {
      const element = videoRef.current;
      if (!element || isBanner(event) || !overVideo(event, element)) return;
      block(event);
    };

    let lastFlush = 0;
    let frame = view.requestAnimationFrame(function flush(time) {
      frame = view.requestAnimationFrame(flush);
      if (!encoder.hasPending()) return;
      // On a slow connection positions are skipped, not queued.
      if (lossyBusyRef.current() && time - lastFlush < MAX_LOSSY_WAIT_MS) return;
      lastFlush = time;
      encoder.flush();
    });

    const capture = { capture: true, passive: false } as const;
    view.addEventListener('pointerdown', onPointerDown, capture);
    view.addEventListener('pointermove', onPointerMove, capture);
    view.addEventListener('pointerup', onPointerUp, capture);
    view.addEventListener('pointercancel', onPointerCancel, true);
    view.addEventListener('wheel', onWheel, capture);
    view.addEventListener('keydown', onKeyDown, true);
    view.addEventListener('keyup', onKeyUp, true);
    for (const type of [
      'click',
      'dblclick',
      'auxclick',
      'contextmenu',
      'mousedown',
      'mouseup',
    ] as const) {
      view.addEventListener(type, swallow, true);
    }
    for (const type of ['paste', 'copy', 'cut', 'drop', 'dragover']) {
      view.addEventListener(type, onClipboard, true);
    }
    doc.addEventListener('pointerleave', onLeaveWindow);
    sink.addEventListener('compositionend', onCompositionEnd);
    sink.addEventListener('input', onInput);
    view.addEventListener('blur', onPointerCancel);
    doc.addEventListener('visibilitychange', onVisibility);

    return () => {
      view.removeEventListener('pointerdown', onPointerDown, capture);
      view.removeEventListener('pointermove', onPointerMove, capture);
      view.removeEventListener('pointerup', onPointerUp, capture);
      view.removeEventListener('pointercancel', onPointerCancel, true);
      view.removeEventListener('wheel', onWheel, capture);
      view.removeEventListener('keydown', onKeyDown, true);
      view.removeEventListener('keyup', onKeyUp, true);
      for (const type of [
        'click',
        'dblclick',
        'auxclick',
        'contextmenu',
        'mousedown',
        'mouseup',
      ] as const) {
        view.removeEventListener(type, swallow, true);
      }
      for (const type of ['paste', 'copy', 'cut', 'drop', 'dragover']) {
        view.removeEventListener(type, onClipboard, true);
      }
      doc.removeEventListener('pointerleave', onLeaveWindow);
      sink.removeEventListener('compositionend', onCompositionEnd);
      sink.removeEventListener('input', onInput);
      view.removeEventListener('blur', onPointerCancel);
      doc.removeEventListener('visibilitychange', onVisibility);
      view.cancelAnimationFrame(frame);
      // Whatever is still held is lifted while the sharer still accepts input.
      encoder.releaseAll();
    };
    // The picture element is read through a ref: swapping it (Вид, fullscreen)
    // must not lift the buttons and drop the listeners.
  }, [surface, sink, view]);
}

/**
 * A node the layer can be mounted in: the fullscreen element when the picture
 * is inside one. The video element itself cannot host the layer — its children
 * are fallback content and are not painted — so that case stays on `body` and
 * input is read from the window instead.
 */
function useLayerContainer(video: HTMLVideoElement): HTMLElement {
  const doc = video.ownerDocument;
  const [container, setContainer] = useState<HTMLElement>(doc.body);

  useEffect(() => {
    const sync = () => {
      const fullscreen = doc.fullscreenElement;
      const inside =
        fullscreen instanceof (doc.defaultView ?? window).HTMLElement &&
        fullscreen !== video &&
        fullscreen.contains(video);
      setContainer(inside ? fullscreen : doc.body);
    };
    sync();
    doc.addEventListener('fullscreenchange', sync);
    return () => doc.removeEventListener('fullscreenchange', sync);
  }, [doc, video]);

  return container;
}

/**
 * Keeps `layer` exactly over the visible picture. Done every frame and
 * straight on the node: the tile moves with the layout, the window and the
 * resolution of the share, none of which React knows about.
 */
function useLayerPlacement(
  video: HTMLVideoElement,
  layer: HTMLDivElement | null,
  /** `false` — the layer shows itself only under the pointer. */
  alwaysVisible: boolean,
): void {
  useEffect(() => {
    const view = video.ownerDocument.defaultView;
    if (!layer || !view) return;
    let pointer: { x: number; y: number } | null = null;
    const onPointer = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
    };
    const onLeave = () => {
      pointer = null;
    };

    let applied = '';
    let frame = view.requestAnimationFrame(function place() {
      frame = view.requestAnimationFrame(place);
      const rect = measureVideo(video)?.visible;
      let next = 'hidden';
      if (rect && rect.width >= MIN_LAYER_PX && rect.height >= MIN_LAYER_PX) {
        const hovered =
          pointer !== null &&
          pointer.x >= rect.left &&
          pointer.x <= rect.left + rect.width &&
          pointer.y >= rect.top &&
          pointer.y <= rect.top + rect.height;
        next = `${rect.left}|${rect.top}|${rect.width}|${rect.height}|${alwaysVisible || hovered}`;
      }
      if (next === applied) return;
      applied = next;
      if (!rect || next === 'hidden') {
        layer.style.display = 'none';
        return;
      }
      // `position: fixed` is relative to a transformed ancestor, not always the
      // viewport. Measure that origin instead of assuming left/top are viewport.
      if (layer.style.display === 'none') {
        layer.style.display = 'block';
        layer.style.left = '0px';
        layer.style.top = '0px';
      }
      const current = layer.getBoundingClientRect();
      const styleLeft = Number.parseFloat(layer.style.left) || 0;
      const styleTop = Number.parseFloat(layer.style.top) || 0;
      layer.style.display = 'block';
      layer.style.left = `${rect.left - (current.left - styleLeft)}px`;
      layer.style.top = `${rect.top - (current.top - styleTop)}px`;
      layer.style.width = `${rect.width}px`;
      layer.style.height = `${rect.height}px`;
      // Not opacity: an invisible button must not be clickable.
      layer.style.visibility = next.endsWith('true') ? 'visible' : 'hidden';
    });

    const root = view.document.documentElement;
    view.addEventListener('pointermove', onPointer, { passive: true });
    root.addEventListener('pointerleave', onLeave);
    return () => {
      view.cancelAnimationFrame(frame);
      view.removeEventListener('pointermove', onPointer);
      root.removeEventListener('pointerleave', onLeave);
    };
  }, [video, layer, alwaysVisible]);
}

const pillClass =
  'pointer-events-auto flex w-max max-w-full items-center gap-2 rounded-full bg-black/75 py-1 pl-3 text-xs-base text-white shadow-lg backdrop-blur';
const pillButtonClass =
  'bg-brand-80 hover:bg-brand-90 active:bg-brand-100 text-text-on-accent flex shrink-0 appearance-none items-center gap-1.5 rounded-full px-3 py-1 font-medium';
const pillIconButtonClass =
  'flex size-6 shrink-0 appearance-none items-center justify-center rounded-full hover:bg-white/15';

type LayerProps = {
  video: HTMLVideoElement;
  view: ViewerHostView;
  sharerName: string;
  controllerName: string | null;
  /** The local participant is a student, so the sharer is their tutor. */
  student: boolean;
  hostIdentity: string;
  /** The sharer has said whether this computer can be driven. */
  announced: boolean;
  session: RemoteControlViewerSession;
  onRequest(): void;
  onRelease(): void;
  emit(input: RemoteInput): void;
  lossyBusy(): boolean;
};

const ControlLayer = ({
  video,
  view,
  sharerName,
  controllerName,
  student,
  hostIdentity,
  announced,
  session,
  onRequest,
  onRelease,
  emit,
  lossyBusy,
}: LayerProps) => {
  const container = useLayerContainer(video);
  const [layer, setLayer] = useState<HTMLDivElement | null>(null);
  const [surface, setSurface] = useState<HTMLDivElement | null>(null);
  const [sink, setSink] = useState<HTMLTextAreaElement | null>(null);
  const [bannerAtBottom, setBannerAtBottom] = useState(false);
  const [waited, setWaited] = useState(false);
  /** Text copied on the sharer's computer, still waiting for a moment when the browser allows a write. */
  const pendingClipboard = useRef<string | null>(null);

  useEffect(() => {
    if (announced) return;
    const timer = window.setTimeout(() => setWaited(true), 2000);
    return () => window.clearTimeout(timer);
  }, [announced]);

  useEffect(() => {
    return session.subscribeClipboard((host, text) => {
      if (host !== hostIdentity) return;
      pendingClipboard.current = text;
      void writeText(text).then(
        () => {
          if (pendingClipboard.current === text) pendingClipboard.current = null;
        },
        () => undefined,
      );
    });
  }, [session, hostIdentity]);

  const capturing = view.controlling && !view.paused;
  // Asking for control is an offer, not a state: it stays out of the way of the lesson.
  const canAsk =
    !view.controlling && !view.notice && !view.controller && view.request !== 'pending';
  const showNeedsDesktop = canAsk && !view.available && (announced || waited);
  const offer = canAsk && (view.available || showNeedsDesktop);
  useLayerPlacement(video, layer, !offer);
  useInputCapture(capturing ? surface : null, capturing ? sink : null, video, emit, lossyBusy, {
    flush() {
      const text = pendingClipboard.current;
      if (text == null) return Promise.resolve();
      return writeText(text).then(
        () => {
          if (pendingClipboard.current === text) pendingClipboard.current = null;
        },
        () => undefined,
      );
    },
    paste(text) {
      return session.sendClipboard(hostIdentity, text).then(() => undefined);
    },
  });

  let banner: ReactNode = null;
  if (view.controlling) {
    let label: string;
    if (view.paused) label = student ? TEXT.viewerPausedByTutor : TEXT.viewerPaused;
    else label = student ? TEXT.viewerControllingTutor : viewerControlling(sharerName);
    const moveLabel = bannerAtBottom ? TEXT.bannerUp : TEXT.bannerDown;
    banner = (
      <div className={`${pillClass} pr-1`} role="status">
        <span className="min-w-0 truncate">{label}</span>
        <button type="button" className={pillButtonClass} onClick={onRelease}>
          {TEXT.finish}
        </button>
        <button
          type="button"
          className={pillIconButtonClass}
          title={moveLabel}
          aria-label={moveLabel}
          onClick={() => setBannerAtBottom((value) => !value)}
        >
          {bannerAtBottom ? (
            <ArrowUp className="size-3.5 fill-current" />
          ) : (
            <ArrowBottom className="size-3.5 fill-current" />
          )}
        </button>
      </div>
    );
  } else if (view.notice) {
    banner = (
      <div className={`${pillClass} pr-3`} role="status">
        {VIEWER_NOTICE_TEXT[view.notice]}
      </div>
    );
  } else if (view.controller) {
    banner = (
      <div className={`${pillClass} pr-3`}>
        <span className="min-w-0 truncate">{controlledBy(controllerName ?? view.controller)}</span>
      </div>
    );
  } else if (view.request === 'pending') {
    banner = <div className={`${pillClass} pr-3`}>{TEXT.requestPending}</div>;
  } else if (view.available) {
    banner = (
      <div className={`${pillClass} pr-1`}>
        {view.request === 'denied' ? <span>{TEXT.requestDenied}</span> : null}
        <button type="button" className={pillButtonClass} onClick={onRequest}>
          <Hand className="size-3.5 fill-current" />
          {TEXT.request}
        </button>
      </div>
    );
  } else if (showNeedsDesktop) {
    banner = (
      <div className={`${pillClass} pr-3`} role="status">
        {TEXT.needsDesktop}
      </div>
    );
  }

  if (!banner) return null;

  // Fixed on the viewport: a layer inside the tile would be clipped by it and
  // would move with its own transforms.
  return createPortal(
    <div
      ref={setLayer}
      style={{
        position: 'fixed',
        display: 'none',
        zIndex: 80,
        pointerEvents: 'none',
      }}
    >
      {capturing ? (
        <div
          ref={setSurface}
          className="ring-brand-80 absolute inset-0 cursor-default ring-2 ring-inset"
          style={{ pointerEvents: 'none', touchAction: 'none', userSelect: 'none' }}
        >
          <textarea
            ref={setSink}
            aria-label={student ? TEXT.viewerControllingTutor : viewerControlling(sharerName)}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            tabIndex={-1}
            className="pointer-events-none absolute top-0 left-0 h-px w-px resize-none overflow-hidden border-0 p-0 opacity-0 outline-none"
          />
        </div>
      ) : null}
      {view.controlling && view.paused ? (
        <div className="absolute inset-0 bg-black/30 ring-2 ring-amber-400 ring-inset" />
      ) : null}
      <div
        className={`absolute left-1/2 flex max-w-[calc(100%-16px)] -translate-x-1/2 justify-center ${
          bannerAtBottom ? 'bottom-2' : 'top-2'
        }`}
      >
        {banner}
      </div>
    </div>,
    container,
  );
};

type SharerProps = Omit<LayerProps, 'video'> & { mediaStreamTrackId: string | undefined };

const SharerControl = ({ mediaStreamTrackId, ...props }: SharerProps) => {
  const video = useVideoElement(mediaStreamTrackId);
  if (!video) return null;
  return <ControlLayer video={video} {...props} />;
};

export const RemoteControlViewer = (): ReactElement => {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const { data: user } = useCurrentUser();
  const tracks = useTracks([{ source: Track.Source.ScreenShare, withPlaceholder: false }], {
    onlySubscribed: true,
  });

  const localRef = useRef(localParticipant);
  localRef.current = localParticipant;
  /** Pointer moves on their way to the sharer. */
  const lossyInFlight = useRef(0);

  const [session] = useState(
    () =>
      new RemoteControlViewerSession({
        publish(to, message, reliable) {
          if (!reliable) lossyInFlight.current += 1;
          return localRef.current
            .publishData(encodeRemoteControl(message), {
              reliable,
              topic: REMOTE_CONTROL_TOPIC,
              destinationIdentities: [to],
            })
            .catch((err) => {
              if (reliable) console.warn('[modules.calls] remote control message failed', err);
            })
            .finally(() => {
              if (!reliable) lossyInFlight.current -= 1;
            });
        },
        now: () => performance.now(),
        localIdentity: () => localRef.current.identity,
      }),
  );
  const hosts = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const controlling = Object.values(hosts).some((host) => host.controlling);

  useEffect(() => {
    if (!controlling) return;
    return registerShortcutContext({
      id: 'remote-control-viewer',
      kind: 'remote-control',
      instanceId: 'viewer',
      blocking: true,
    });
  }, [controlling]);

  useEffect(() => {
    const onData = (
      payload: Uint8Array,
      participant?: Participant,
      _kind?: unknown,
      topic?: string,
    ) => {
      // The sender is the participant LiveKit delivered the packet from, never a field of it.
      if (topic !== REMOTE_CONTROL_TOPIC || !participant || participant.isLocal) return;
      const message = decodeRemoteControl(payload);
      if (!message) return;
      if (message.type === 'clipboard') {
        if (session.acceptsClipboard(participant.identity, message.sid)) {
          session.deliverClipboard(participant.identity, message.text);
        }
        return;
      }
      session.handleMessage(participant.identity, message);
    };
    const onLeft = (participant: Participant) => session.participantLeft(participant.identity);
    const onInterrupted = () => session.connectionInterrupted();
    const onDisconnected = () => session.reset();

    room.on(RoomEvent.DataReceived, onData);
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    room.on(RoomEvent.Reconnecting, onInterrupted);
    room.on(RoomEvent.Disconnected, onDisconnected);
    return () => {
      room.off(RoomEvent.DataReceived, onData);
      room.off(RoomEvent.ParticipantDisconnected, onLeft);
      room.off(RoomEvent.Reconnecting, onInterrupted);
      room.off(RoomEvent.Disconnected, onDisconnected);
    };
  }, [room, session]);

  useEffect(() => {
    const timer = window.setInterval(() => session.tick(), TICK_MS);
    // Leaving the page hands control back instead of letting the sharer wait for a timeout.
    const releaseAll = () => {
      for (const [identity, view] of Object.entries(session.getSnapshot())) {
        if (view.controlling) session.release(identity);
      }
    };
    window.addEventListener('pagehide', releaseAll);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', releaseAll);
      releaseAll();
    };
  }, [session]);

  const student = user?.default_layout === 'student';

  return (
    <>
      {tracks.map((trackReference) => {
        const { participant } = trackReference;
        if (participant.isLocal) return null;
        const identity = participant.identity;
        const view = hosts[identity] ?? QUIET;
        const controllerName = view.controller
          ? (room.getParticipantByIdentity(view.controller)?.name ?? null)
          : null;
        return (
          <SharerControl
            key={trackReference.publication?.trackSid ?? identity}
            mediaStreamTrackId={trackReference.publication?.track?.mediaStreamTrack?.id}
            view={view}
            hostIdentity={identity}
            announced={Boolean(hosts[identity])}
            session={session}
            sharerName={participant.name || identity}
            controllerName={controllerName}
            student={student}
            onRequest={() => {
              trackDesktopRemoteControl({
                action: 'request',
                surface: 'viewer',
                role: student ? 'student' : 'unknown',
              });
              session.request(identity);
            }}
            onRelease={() => {
              trackDesktopRemoteControl({
                action: 'release',
                surface: 'viewer',
                role: student ? 'student' : 'unknown',
              });
              session.release(identity);
            }}
            emit={(input) => {
              session.sendInput(identity, input);
            }}
            lossyBusy={() => lossyInFlight.current > 0}
          />
        );
      })}
    </>
  );
};
