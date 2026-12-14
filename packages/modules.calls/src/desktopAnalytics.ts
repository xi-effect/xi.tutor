/**
 * Product analytics for sovlium Desktop features.
 *
 * Clicks in the annotation toolbar live in a popup that does not load Umami,
 * and a session can end without a click (shortcut, timeout, disconnect).
 * Everything goes through `trackProductEvent`, which calls `umami.track`.
 */

import { isElectronShell } from 'common.platform';
import {
  PRODUCT_ANALYTICS_EVENTS,
  trackProductEvent,
  type DesktopAnnotationAction,
  type DesktopAnnotationTool,
  type DesktopAppAction,
  type DesktopCallWindowAction,
  type DesktopCallWindowSource,
  type DesktopRemoteControlAction,
  type DesktopRemoteControlBlocker,
  type DesktopRemoteControlEndReason,
  type DesktopRemoteControlSurface,
  type DesktopScreenShareAction,
  type DesktopScreenShareKind,
  type DesktopScreenShareSurface,
  type ProductAnalyticsRole,
} from 'common.utils';

function shell(): 'electron' | 'browser' {
  return isElectronShell() ? 'electron' : 'browser';
}

export function trackDesktopRemoteControl(input: {
  action: DesktopRemoteControlAction;
  surface?: DesktopRemoteControlSurface;
  reason?: DesktopRemoteControlEndReason;
  blocker?: DesktopRemoteControlBlocker;
  role?: ProductAnalyticsRole;
}): void {
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.DESKTOP_REMOTE_CONTROL, {
    ...input,
    shell: shell(),
  });
}

export function trackDesktopCallWindow(input: {
  action: DesktopCallWindowAction;
  source: DesktopCallWindowSource;
}): void {
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.DESKTOP_CALL_WINDOW, {
    ...input,
    shell: shell(),
  });
}

export function trackDesktopScreenShare(input: {
  action: DesktopScreenShareAction;
  kind?: DesktopScreenShareKind;
  surface?: DesktopScreenShareSurface;
}): void {
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.DESKTOP_SCREEN_SHARE, {
    ...input,
    shell: shell(),
  });
}

export function trackDesktopAnnotation(input: {
  action: DesktopAnnotationAction;
  tool?: DesktopAnnotationTool;
}): void {
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.DESKTOP_ANNOTATION, {
    ...input,
    shell: shell(),
  });
}

export function trackDesktopApp(action: DesktopAppAction): void {
  trackProductEvent(PRODUCT_ANALYTICS_EVENTS.DESKTOP_APP, {
    action,
    shell: shell(),
  });
}
