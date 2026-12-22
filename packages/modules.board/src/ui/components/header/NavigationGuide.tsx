import { useEffect, useState } from 'react';
import { Button } from '@xipkg/button';
import { Modal, ModalBody, ModalContent, ModalTitle } from '@xipkg/modal';
import { SwitcherAnimate } from '@xipkg/switcher-animate';
import { cn } from '@xipkg/utils';
import { ModalCloseIcon, modalContentClass, modalTitleClass, switcherTabClass } from 'common.ui';
import { detectPlatform } from 'modules.shortcuts';
import { useTranslation } from 'react-i18next';
import { resetCameraPreferences } from '../../../camera/runtime';
import type { GuideEffect, GuideFigure } from '../../../camera/navigationGuide';
import { primaryModifierLabel } from '../../../camera/navigationGuide';
import type { PointerDevicePreference } from '../../../camera/preferences';
import { usePointerDevice } from '../../../camera/usePointerDevice';
import { GestureSketch } from './GestureSketch';
import { navigationGuideMotionCss } from './navigationGuide.css';

const PORTAL_Z = 9999;

const CHOICES = ['mouse', 'trackpad', 'auto'] as const satisfies readonly PointerDevicePreference[];

type Highlight = {
  figure: GuideFigure;
  effect: GuideEffect;
  viewBox: string;
  caption: string;
};

const MOUSE_DRAG: Highlight = {
  figure: 'drag-right',
  effect: 'pan',
  viewBox: '10 4 32 48',
  caption: 'navigation.highlight.mouseDrag',
};
const MOUSE_WHEEL: Highlight = {
  figure: 'wheel',
  effect: 'zoom',
  viewBox: '10 4 32 48',
  caption: 'navigation.highlight.mouseWheel',
};
const TRACKPAD_MOVE: Highlight = {
  figure: 'two-finger',
  effect: 'pan-free',
  viewBox: '2 8 44 40',
  caption: 'navigation.highlight.trackpadMove',
};
const TRACKPAD_PINCH: Highlight = {
  figure: 'pinch',
  effect: 'zoom',
  viewBox: '0 10 48 32',
  caption: 'navigation.highlight.trackpadPinch',
};

const HIGHLIGHTS: Record<PointerDevicePreference, readonly Highlight[]> = {
  mouse: [MOUSE_DRAG, MOUSE_WHEEL],
  trackpad: [TRACKPAD_MOVE, TRACKPAD_PINCH],
  auto: [MOUSE_DRAG, MOUSE_WHEEL, TRACKPAD_MOVE, TRACKPAD_PINCH],
};

export function NavigationGuide({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation('board');
  const { preference, setPreference } = usePointerDevice();
  const containerRef = useState(() => {
    if (typeof document === 'undefined') return null;
    const el = document.createElement('div');
    el.style.position = 'relative';
    el.style.zIndex = String(PORTAL_Z);
    return el;
  })[0];

  useEffect(() => {
    if (!containerRef) return;
    document.body.appendChild(containerRef);
    return () => {
      containerRef.remove();
    };
  }, [containerRef]);

  const modifier = primaryModifierLabel(detectPlatform());
  const highlights = HIGHLIGHTS[preference];
  const choices = CHOICES.map((device) => ({
    id: device,
    label: t(`navigation.choice.${device}`),
  }));

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        className={cn(modalContentClass, 'max-w-[560px]')}
        portalProps={{ container: containerRef ?? undefined }}
        aria-describedby={undefined}
      >
        <style>{navigationGuideMotionCss}</style>
        <ModalBody className="relative flex max-h-[min(760px,calc(100dvh-4rem))] flex-col items-center overflow-y-auto px-8 pt-8 pb-8">
          <div className="absolute top-6 right-6">
            <ModalCloseIcon onClick={() => onOpenChange(false)} />
          </div>
          <ModalTitle className={cn(modalTitleClass, 'w-full flex-none text-center')}>
            {t('navigation.title')}
          </ModalTitle>

          <SwitcherAnimate
            layoutId="board-navigation-mode"
            tabs={choices}
            activeTab={preference}
            onChange={(next) => setPreference(next as PointerDevicePreference)}
            className="bg-background-subtle mt-6 flex h-10 w-full max-w-md flex-row rounded-lg p-1"
            tabClassName={cn(switcherTabClass, 'w-full text-sm font-medium')}
            indicatorClassName="w-full rounded-md bg-action-primary-background-default"
          />

          <ul
            className={cn(
              'mt-10 grid w-full max-w-md grid-cols-2',
              highlights.length > 2 ? 'gap-x-4 gap-y-8' : 'gap-8',
            )}
          >
            {highlights.map((item) => (
              <li key={item.caption} className="board-nav-card flex flex-col items-center gap-3">
                <GestureSketch
                  figure={item.figure}
                  effect={item.effect}
                  viewBox={item.viewBox}
                  className="h-16 w-16"
                />
                <p className="text-text-primary max-w-[12rem] text-center text-sm leading-5">
                  {t(item.caption)}
                </p>
              </li>
            ))}
          </ul>

          <p className="text-text-secondary mt-8 max-w-md text-center text-sm leading-5">
            {t(`navigation.note.${preference}`, { mod: modifier })}
          </p>

          <Button
            type="button"
            variant="primary"
            size="m"
            className="mt-8 min-w-28"
            onClick={() => onOpenChange(false)}
          >
            {t('navigation.done')}
          </Button>
          <button
            type="button"
            className="text-text-secondary mt-5 bg-transparent! p-0 text-sm underline shadow-none hover:bg-transparent!"
            onClick={() => resetCameraPreferences()}
            data-umami-event="board-pointer-device"
            data-umami-event-device="auto"
          >
            {t('navigation.reset')}
          </button>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
