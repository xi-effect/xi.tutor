import * as IbodrEditor from '@ibodr/editor';
import type { PointerDevicePreference } from './preferences';
import {
  describeNavigationWheel,
  type NavigationFeedback,
  type NavigationModel,
} from './navigation';

export type GuideSection = 'mouse' | 'trackpad' | 'touch';

export type GuideFigure =
  | 'wheel'
  | 'drag-right'
  | 'drag-middle'
  | 'drag-space'
  | 'click'
  | 'menu'
  | 'two-finger'
  | 'pinch'
  | 'finger'
  | 'stylus';

export type GuideEffect = NavigationFeedback | 'tool' | 'menu' | 'stylus' | 'finger' | 'touch-pan';

export interface GuideSample {
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  deltaX: number;
  deltaY: number;
  pinch?: boolean;
}

export interface GuideRow {
  id: string;
  section: GuideSection;
  figure: GuideFigure;
  /** Клавиша в подписи. primary зависит от системы. */
  modifier?: 'primary' | 'shift' | 'space';
  sample?: GuideSample;
  fixed?: GuideEffect;
}

export const GUIDE_SECTIONS: readonly GuideSection[] = ['mouse', 'trackpad', 'touch'];

export const GUIDE_ROWS: readonly GuideRow[] = [
  { id: 'mouse-wheel', section: 'mouse', figure: 'wheel', sample: { deltaX: 0, deltaY: 100 } },
  {
    id: 'mouse-primary',
    section: 'mouse',
    figure: 'wheel',
    modifier: 'primary',
    sample: { ctrlKey: true, deltaX: 0, deltaY: 100 },
  },
  {
    id: 'mouse-shift',
    section: 'mouse',
    figure: 'wheel',
    modifier: 'shift',
    sample: { shiftKey: true, deltaX: 0, deltaY: 100 },
  },
  { id: 'mouse-right-drag', section: 'mouse', figure: 'drag-right', fixed: 'pan' },
  { id: 'mouse-middle-drag', section: 'mouse', figure: 'drag-middle', fixed: 'pan' },
  { id: 'mouse-space', section: 'mouse', figure: 'drag-space', modifier: 'space', fixed: 'pan' },
  { id: 'mouse-menu', section: 'mouse', figure: 'menu', fixed: 'menu' },
  { id: 'mouse-click', section: 'mouse', figure: 'click', fixed: 'tool' },
  {
    id: 'trackpad-move',
    section: 'trackpad',
    figure: 'two-finger',
    sample: { deltaX: 4, deltaY: 6 },
  },
  {
    id: 'trackpad-pinch',
    section: 'trackpad',
    figure: 'pinch',
    sample: { ctrlKey: true, deltaX: 0, deltaY: 4, pinch: true },
  },
  {
    id: 'trackpad-shift',
    section: 'trackpad',
    figure: 'two-finger',
    modifier: 'shift',
    sample: { shiftKey: true, deltaX: 0, deltaY: 8 },
  },
  {
    id: 'trackpad-primary',
    section: 'trackpad',
    figure: 'two-finger',
    modifier: 'primary',
    sample: { ctrlKey: true, deltaX: 3, deltaY: 5 },
  },
  { id: 'touch-move', section: 'touch', figure: 'two-finger', fixed: 'touch-pan' },
  { id: 'touch-pinch', section: 'touch', figure: 'pinch', fixed: 'zoom' },
  { id: 'touch-finger', section: 'touch', figure: 'finger', fixed: 'finger' },
  { id: 'touch-stylus', section: 'touch', figure: 'stylus', fixed: 'stylus' },
];

export type GuideEffectResult =
  | { kind: 'fixed'; effect: GuideEffect }
  | { kind: 'same'; effect: NavigationFeedback }
  | { kind: 'split'; mouse: NavigationFeedback; trackpad: NavigationFeedback };

type CameraWheelDescribe = (input: {
  inputMode: NavigationModel | null;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  deltaX: number;
  deltaY: number;
  pinch?: boolean;
}) => { feedback: NavigationFeedback };

function editorDescribe(): CameraWheelDescribe | null {
  const candidate = (IbodrEditor as { describeCameraWheel?: CameraWheelDescribe })
    .describeCameraWheel;
  return typeof candidate === 'function' ? candidate : null;
}

function effectFor(sample: GuideSample, model: NavigationModel): NavigationFeedback {
  const describe = editorDescribe();
  if (describe) {
    return describe({
      inputMode: model,
      ctrlKey: sample.ctrlKey,
      metaKey: sample.metaKey,
      shiftKey: sample.shiftKey,
      deltaX: sample.deltaX,
      deltaY: sample.deltaY,
      pinch: sample.pinch,
    }).feedback;
  }
  return describeNavigationWheel({
    model,
    ctrlKey: sample.ctrlKey ?? false,
    metaKey: sample.metaKey ?? false,
    shiftKey: sample.shiftKey ?? false,
    deltaX: sample.deltaX,
    deltaY: sample.deltaY,
    pinch: sample.pinch ?? false,
  }).feedback;
}

/** Подпись строки справочника. В «Авто» показывает оба исхода, если они различаются. */
export function guideRowEffect(
  row: GuideRow,
  preference: PointerDevicePreference,
): GuideEffectResult {
  if (row.fixed) return { kind: 'fixed', effect: row.fixed };
  const sample = row.sample;
  if (!sample) return { kind: 'fixed', effect: 'tool' };
  if (preference === 'auto') {
    const mouse = effectFor(sample, 'mouse');
    const trackpad = effectFor(sample, 'trackpad');
    if (mouse === trackpad) return { kind: 'same', effect: mouse };
    return { kind: 'split', mouse, trackpad };
  }
  return { kind: 'same', effect: effectFor(sample, preference) };
}

export function primaryModifierLabel(platform: 'macos' | 'windows' | 'linux' | 'unknown'): string {
  return platform === 'macos' ? 'Cmd' : 'Ctrl';
}
