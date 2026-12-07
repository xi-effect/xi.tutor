import { lazy, Suspense, useEffect, useState } from 'react';
import { Button } from '@xipkg/button';
import { Modal, ModalBody, ModalContent, ModalTitle } from '@xipkg/modal';
import { cn } from '@xipkg/utils';
import { ModalCloseIcon, modalContentClass, modalHeaderRowClass, modalTitleClass } from 'common.ui';
import { detectPlatform } from 'modules.shortcuts';
import { useTranslation } from 'react-i18next';
import { resetCameraPreferences } from '../../../camera/runtime';
import {
  GUIDE_ROWS,
  GUIDE_SECTIONS,
  guideRowEffect,
  primaryModifierLabel,
  type GuideEffect,
  type GuideSection,
} from '../../../camera/navigationGuide';
import { POINTER_DEVICE_OPTIONS, usePointerDevice } from '../../../camera/usePointerDevice';
import { GestureSketch } from './GestureSketch';
import { navigationGuideMotionCss } from './navigationGuide.css';

const NavigationSandbox = lazy(() =>
  import('./NavigationSandbox').then((module) => ({ default: module.NavigationSandbox })),
);

const PORTAL_Z = 9999;

export function NavigationGuide({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation('board');
  const { preference, setPreference } = usePointerDevice();
  const [section, setSection] = useState<GuideSection>('mouse');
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

  const platform = detectPlatform();
  const modifier = primaryModifierLabel(platform);
  const rows = GUIDE_ROWS.filter((row) => row.section === section);

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        className={cn(modalContentClass, 'max-w-2xl')}
        portalProps={{ container: containerRef ?? undefined }}
        aria-describedby={undefined}
      >
        <style>{navigationGuideMotionCss}</style>
        <div className={cn(modalHeaderRowClass, 'px-6 pt-6')}>
          <ModalTitle className={modalTitleClass}>{t('navigation.title')}</ModalTitle>
          <ModalCloseIcon onClick={() => onOpenChange(false)} />
        </div>
        <ModalBody className="flex max-h-[min(760px,calc(100dvh-8rem))] flex-col gap-5 overflow-y-auto px-6 pt-2 pb-6">
          <div>
            <div
              role="radiogroup"
              aria-label={t('navigation.modeLabel')}
              className="bg-background-page flex rounded-lg p-0.5"
            >
              {POINTER_DEVICE_OPTIONS.map((device) => {
                const selected = preference === device;
                return (
                  <button
                    key={device}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPreference(device)}
                    data-umami-event="board-pointer-device"
                    data-umami-event-device={device}
                    className={cn(
                      'flex-1 rounded-md px-2 py-1.5 text-center text-sm',
                      selected
                        ? 'bg-background-surface text-text-primary shadow-sm'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {t(`pointerDevice.${device}`)}
                  </button>
                );
              })}
            </div>
            <p className="text-text-secondary mt-2 text-xs leading-4">
              {t(`pointerDevice.description.${preference}`)}
            </p>
          </div>

          <div>
            <div
              role="tablist"
              aria-label={t('navigation.sectionsLabel')}
              className="border-border-default flex gap-4 border-b"
            >
              {GUIDE_SECTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="tab"
                  aria-selected={section === item}
                  onClick={() => setSection(item)}
                  className={cn(
                    '-mb-px border-b py-1.5 text-sm',
                    section === item
                      ? 'text-text-primary border-current'
                      : 'text-text-secondary hover:text-text-primary border-transparent',
                  )}
                >
                  {t(`navigation.sections.${item}`)}
                </button>
              ))}
            </div>

            <ul className="mt-1 flex flex-col">
              {rows.map((row) => {
                const result = guideRowEffect(row, preference);
                const effect: GuideEffect =
                  result.kind === 'split'
                    ? section === 'trackpad'
                      ? result.trackpad
                      : result.mouse
                    : result.effect;
                return (
                  <li key={row.id} className="board-nav-card flex items-center gap-3 py-1.5">
                    <GestureSketch figure={row.figure} effect={effect} className="h-10 w-16" />
                    <span className="text-text-primary min-w-0 flex-1 text-sm leading-5">
                      {t(`navigation.rows.${row.id}`, { mod: modifier })}
                    </span>
                    <span className="text-text-secondary max-w-[46%] text-right text-xs leading-4">
                      <GuideEffectText result={result} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          {section === 'touch' ? (
            <p className="text-text-secondary text-xs leading-5">{t('navigation.penNote')}</p>
          ) : null}

          {open ? (
            <Suspense
              fallback={
                <p className="text-text-secondary text-sm">{t('navigation.sandbox.loading')}</p>
              }
            >
              <NavigationSandbox />
            </Suspense>
          ) : null}

          <div className="flex items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="none"
              size="s"
              className="text-text-secondary h-auto px-0 text-sm underline"
              onClick={() => resetCameraPreferences()}
              data-umami-event="board-pointer-device"
              data-umami-event-device="auto"
            >
              {t('navigation.reset')}
            </Button>
            <Button type="button" variant="none" size="m" onClick={() => onOpenChange(false)}>
              {t('navigation.close')}
            </Button>
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}

function GuideEffectText({ result }: { result: ReturnType<typeof guideRowEffect> }) {
  const { t } = useTranslation('board');
  if (result.kind === 'split') {
    return (
      <>
        {t('navigation.effect.split', {
          mouse: t(`navigation.effect.${result.mouse}`),
          trackpad: t(`navigation.effect.${result.trackpad}`),
        })}
      </>
    );
  }
  return <>{t(`navigation.effect.${result.effect}`)}</>;
}
