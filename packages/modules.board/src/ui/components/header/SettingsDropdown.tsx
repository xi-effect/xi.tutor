import { Button } from '@xipkg/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@xipkg/dropdown';
import {
  Check,
  ColorPicker as ColorPickerIcon,
  Cursor,
  Eraser,
  Eyeoff,
  Eyeon,
  File,
  Grid,
  InfoCircle,
  Locked,
  MoreVert,
  Pen,
  Shield,
  ShieldOff,
  Trash,
  Unlocked,
} from '@xipkg/icons';
import { cn } from '@xipkg/utils';
import { useDropdownActions } from './hooks/useDropdownActions';
import { useBoardBackgroundState } from '../../../hooks/useBoardBackground';
import { useEffect, useRef, useState } from 'react';
import { useCurrentUser } from 'common.services';
import { toast } from 'sonner';
import {
  SUBSCRIPTION_BILLING_ENABLED,
  BOARD_ELEMENTS_PERFORMANCE_NOTICE,
  getBoardElementsLimit,
  getBoardElementsWarningThreshold,
  useSubscriptionStore,
} from 'common.subscription';
import { useEditor } from '@ibodr/draw';
import { useCommentsUiStore } from '../../../comments';
import { useDrawStore, useEraserSettingsStore } from '../../../store';
import { HotkeysHelpModal } from '../shared/HotkeysHelp';
import {
  ERASER_CATEGORIES,
  INPUT_MODE_OPTIONS,
  SHAPE_CATEGORIES,
  BOARD_BACKGROUND_COLOR_OPTIONS,
  BOARD_BACKGROUND_TYPE_OPTIONS,
  getBoardBackgroundColorLabel,
  getBoardBackgroundTypeLabel,
  normalizeBoardBackgroundType,
} from '../../../config';
import { areAllEraserCategoriesEnabled } from '../../../utils/areAllEraserCategoriesEnabled';
import { showBoardElementsLimitToast } from '../../../utils/boardElementLimit';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from 'common.ui';
import {
  boardIconClass,
  boardDropdownZClass,
  boardMenuCheckboxItemClass,
  boardMenuItemClass,
  boardMenuSubTriggerClass,
  boardMenuSurfaceClass,
} from '../../boardTheme';
import { useBoardIsMobile } from '../shared/useBoardIsMobile';
import { PointerDeviceOption } from '../../../camera/PointerDeviceField';
import { POINTER_DEVICE_OPTIONS, usePointerDevice } from '../../../camera/usePointerDevice';
import { InputSettingsHelpModal, type InputSettingsHelpTopic } from './InputSettingsHelpModal';
import { NavigationGuide } from './NavigationGuide';
import { SettingsMobileDrawer } from './SettingsMobileDrawer';
import { useBoardChrome } from '../../useBoardChrome';

type ActionPropsT = {
  onClick: () => void;
};

const BlockBoardAction = ({ onClick, isReadonly }: ActionPropsT & { isReadonly: boolean }) => {
  const { t } = useTranslation('board');
  return (
    <DropdownMenuItem
      className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
      onClick={onClick}
      data-umami-event="board-toggle-lock"
      data-umami-event-state={isReadonly ? 'resume' : 'pause'}
    >
      {isReadonly ? <ShieldOff /> : <Shield />}
      <span>{isReadonly ? t('settings.resumeBoard') : t('settings.pauseBoard')}</span>
    </DropdownMenuItem>
  );
};

const ToggleCommentsVisibilityAction = ({
  visible,
  onClick,
}: ActionPropsT & { visible: boolean }) => {
  const { t } = useTranslation('board');
  return (
    <DropdownMenuItem
      className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
      onClick={onClick}
      data-umami-event="board-comments-toggle-visibility"
      data-umami-event-state={visible ? 'hide' : 'show'}
    >
      {visible ? <Eyeoff /> : <Eyeon />}
      <span>{visible ? t('settings.hideComments') : t('settings.showComments')}</span>
    </DropdownMenuItem>
  );
};

const DownloadBoardAction = ({ onClick }: ActionPropsT) => {
  const { t } = useTranslation('board');
  return (
    <DropdownMenuItem
      className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
      onClick={onClick}
      data-umami-event="board-download"
    >
      <File />
      <span>{t('settings.download')}</span>
    </DropdownMenuItem>
  );
};

const ClearBoardAction = ({ onClick }: ActionPropsT) => {
  const { t } = useTranslation('board');
  return (
    <DropdownMenuItem
      className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
      onClick={onClick}
      data-umami-event="board-clear"
    >
      <Trash />
      <span>{t('settings.clearBoard')}</span>
    </DropdownMenuItem>
  );
};

export const SettingsDropdown = () => {
  const { t } = useTranslation('board');
  const chrome = useBoardChrome();
  const isMobile = useBoardIsMobile();
  const editor = useEditor();
  const boardAtLimit = useSubscriptionStore((s) => s.mock.boardAtLimit);
  const BOARD_ELEMENTS_LIMIT = getBoardElementsLimit();
  const BOARD_ELEMENTS_WARNING_THRESHOLD = getBoardElementsWarningThreshold();
  const { inputMode, setInputMode } = useDrawStore();
  const {
    preference: pointerDevice,
    detected,
    setPreference: setPointerDevice,
  } = usePointerDevice();
  const {
    isReadonly,
    forceReadonly,
    saveCanvas,
    clearBoard,
    lockShapes,
    unlockShapes,
    toggleReadonly,
    importBoardFromJson,
  } = useDropdownActions();
  const { data: user } = useCurrentUser();
  const isTutor = user?.default_layout === 'tutor';
  const commentsVisible = useCommentsUiStore((s) => s.commentsVisible);
  const setCommentsVisible = useCommentsUiStore((s) => s.setCommentsVisible);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hotkeysOpen, setHotkeysOpen] = useState(false);
  const [showImportOption, setShowImportOption] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [helpTopic, setHelpTopic] = useState<InputSettingsHelpTopic | null>(null);
  const [elementsCount, setElementsCount] = useState(0);
  const importInputRef = useRef<HTMLInputElement>(null);
  const shownWarningToastRef = useRef(false);
  const shownLimitToastRef = useRef(false);
  const shownPerformanceToastRef = useRef(false);

  const effectiveCount =
    SUBSCRIPTION_BILLING_ENABLED && boardAtLimit ? BOARD_ELEMENTS_LIMIT : elementsCount;
  const progressPercent = Math.min((effectiveCount / BOARD_ELEMENTS_LIMIT) * 100, 100);
  const isWarningZone = effectiveCount >= BOARD_ELEMENTS_WARNING_THRESHOLD;
  const isLimitReached = effectiveCount >= BOARD_ELEMENTS_LIMIT;

  const { settings, toggleCategory, toggleAll } = useEraserSettingsStore();
  const { background, setBackgroundType, setBackgroundColor } = useBoardBackgroundState();

  const allChecked = areAllEraserCategoriesEnabled(settings);

  const handleOpenHotkeysHelp = (open: boolean) => {
    if (open) {
      setDropdownOpen(false);
      setHotkeysOpen(true);
    } else {
      setHotkeysOpen(false);
    }
  };

  useEffect(() => {
    const handleOpenHotkeysHelp = () => {
      setDropdownOpen(false);
      setHotkeysOpen(true);
    };
    window.addEventListener('openHotkeysHelp', handleOpenHotkeysHelp);
    return () => window.removeEventListener('openHotkeysHelp', handleOpenHotkeysHelp);
  }, []);

  useEffect(() => {
    const handler = () => setShowImportOption(true);
    window.addEventListener('showBoardImportJson', handler);
    return () => window.removeEventListener('showBoardImportJson', handler);
  }, []);

  useEffect(() => {
    if (!editor) return;
    const updateCount = () => setElementsCount(editor.getCurrentPageShapeIds().size);
    updateCount();
    return editor.store.listen(updateCount);
  }, [editor]);

  useEffect(() => {
    if (isReadonly) return;

    if (effectiveCount >= BOARD_ELEMENTS_LIMIT) {
      if (!shownLimitToastRef.current) {
        showBoardElementsLimitToast();
        shownLimitToastRef.current = true;
      }
      shownWarningToastRef.current = true;
      return;
    }

    if (
      effectiveCount >= BOARD_ELEMENTS_PERFORMANCE_NOTICE &&
      effectiveCount < BOARD_ELEMENTS_LIMIT &&
      !shownPerformanceToastRef.current
    ) {
      toast.info(t('settings.performanceNoticeTitle'), {
        id: 'board-elements-performance',
        description: t('settings.performanceNoticeDesc'),
        duration: 6000,
      });
      shownPerformanceToastRef.current = true;
    }

    if (effectiveCount >= BOARD_ELEMENTS_WARNING_THRESHOLD) {
      if (!shownWarningToastRef.current) {
        toast.info(t('settings.almostFullTitle'), {
          description: t('settings.almostFullDesc', {
            count: effectiveCount,
            limit: BOARD_ELEMENTS_LIMIT,
          }),
          duration: 6000,
        });
        shownWarningToastRef.current = true;
      }
      shownLimitToastRef.current = false;
      return;
    }

    shownWarningToastRef.current = false;
    shownLimitToastRef.current = false;
    if (effectiveCount < BOARD_ELEMENTS_PERFORMANCE_NOTICE) {
      shownPerformanceToastRef.current = false;
    }
  }, [effectiveCount, BOARD_ELEMENTS_LIMIT, BOARD_ELEMENTS_WARNING_THRESHOLD, isReadonly, t]);

  const settingsTrigger = (
    <Button
      variant="none"
      className="hover:bg-status-info-background flex h-6 w-6 items-center justify-center rounded-lg p-0 focus:bg-transparent lg:h-8 lg:w-8 lg:rounded-xl"
      data-umami-event="board-settings-menu"
      onClick={isMobile ? () => setDropdownOpen(true) : undefined}
    >
      <MoreVert size="s" className={cn('h-4 w-4 lg:h-6 lg:w-6', boardIconClass)} />
    </Button>
  );

  return (
    <>
      {isMobile ? (
        <>
          {settingsTrigger}
          <SettingsMobileDrawer
            open={dropdownOpen}
            onOpenChange={setDropdownOpen}
            elementsCount={effectiveCount}
            elementsLimit={BOARD_ELEMENTS_LIMIT}
            progressPercent={progressPercent}
            isWarningZone={isWarningZone}
            isLimitReached={isLimitReached}
            commentsVisible={commentsVisible}
            onToggleComments={() => setCommentsVisible(!commentsVisible)}
            onOpenHotkeys={() => handleOpenHotkeysHelp(true)}
            onDownload={saveCanvas}
            onImport={() => importInputRef.current?.click()}
            onClear={() => {
              setDropdownOpen(false);
              window.setTimeout(() => setClearConfirmOpen(true), 0);
            }}
            onToggleReadonly={toggleReadonly}
            isReadonly={isReadonly}
            canToggleReadonly={!forceReadonly}
            isTutor={isTutor}
            showImportOption={showImportOption}
            hasEditor={!!editor}
            inputMode={inputMode}
            onInputModeChange={(value) => {
              setInputMode(value);
              if (!editor) return;
              if (value === 'pen') editor.updateInstanceState({ isPenMode: true });
              else if (value === 'mouse') editor.updateInstanceState({ isPenMode: false });
            }}
            background={background}
            onBackgroundTypeChange={setBackgroundType}
            onBackgroundColorChange={setBackgroundColor}
            onLock={lockShapes}
            onUnlock={unlockShapes}
            eraserSettings={settings}
            onToggleEraserCategory={toggleCategory}
            onToggleAllEraser={toggleAll}
            allEraserChecked={allChecked}
            onOpenSettingsHelp={(topic) => {
              setDropdownOpen(false);
              setHelpTopic(topic);
            }}
          />
        </>
      ) : (
        <DropdownMenu modal={false} open={dropdownOpen} onOpenChange={setDropdownOpen}>
          <DropdownMenuTrigger asChild>{settingsTrigger}</DropdownMenuTrigger>
          <DropdownMenuContent
            side={chrome.mirrored ? 'top' : 'bottom'}
            sideOffset={12}
            align="end"
            className={cn(
              boardMenuSurfaceClass,
              boardDropdownZClass,
              'flex w-[286px] flex-col gap-1 px-2 py-1',
            )}
          >
            <div className="bg-status-info-background/40 mb-1 rounded-lg px-2 py-2">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-text-primary">{t('settings.boardFill')}</span>
                <span
                  className={cn(
                    'text-text-primary font-medium',
                    isWarningZone && !isLimitReached && 'text-tag-orange-accent',
                    isLimitReached && 'text-text-danger',
                  )}
                >
                  {effectiveCount} / {BOARD_ELEMENTS_LIMIT}
                </span>
              </div>
              <div className="bg-background-subtle h-2 w-full overflow-hidden rounded-full">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    isLimitReached
                      ? 'bg-status-error-accent'
                      : isWarningZone
                        ? 'bg-tag-orange-accent'
                        : 'bg-action-primary-background-default',
                  )}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
            <DropdownMenuGroup className="space-y-0.5">
              <DropdownMenuItem
                className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
                onClick={() => handleOpenHotkeysHelp(true)}
                data-umami-event="board-hotkeys-help"
              >
                <InfoCircle />
                <span>{t('settings.hotkeys')}</span>
              </DropdownMenuItem>
              <ToggleCommentsVisibilityAction
                visible={commentsVisible}
                onClick={() => setCommentsVisible(!commentsVisible)}
              />
              {editor && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                    <Cursor className="shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{t('settings.pointerDevice')}</span>
                    <span className="text-text-secondary max-w-[108px] shrink-0 truncate text-right text-xs">
                      {t(`pointerDevice.${pointerDevice}`)}
                    </span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent
                    className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[320px]')}
                  >
                    {POINTER_DEVICE_OPTIONS.map((device) => (
                      <DropdownMenuItem
                        key={device}
                        className={cn(
                          boardMenuItemClass,
                          'h-auto! w-full items-center gap-2 px-2 py-1.5',
                          '[&_svg]:fill-none! [&_svg]:stroke-current',
                        )}
                        onClick={() => setPointerDevice(device)}
                        data-umami-event="board-pointer-device"
                        data-umami-event-device={device}
                      >
                        <PointerDeviceOption
                          device={device}
                          selected={pointerDevice === device}
                          detected={detected}
                        />
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className={cn(boardMenuItemClass, 'justify-center py-1.5 text-sm underline')}
                      onClick={() => {
                        setDropdownOpen(false);
                        setHelpTopic('pointerDevice');
                      }}
                      data-umami-event="board-navigation-guide"
                    >
                      {t('navigation.title')}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
              {editor && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                    <Pen />
                    <span>{t('settings.inputMode')}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent
                    className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[250px]')}
                  >
                    {INPUT_MODE_OPTIONS.map(({ value, label, icon }) => (
                      <DropdownMenuItem
                        key={value}
                        className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
                        onClick={() => {
                          setInputMode(value);
                          if (value === 'pen') editor.updateInstanceState({ isPenMode: true });
                          else if (value === 'mouse')
                            editor.updateInstanceState({ isPenMode: false });
                        }}
                        data-umami-event="board-input-mode"
                        data-umami-event-mode={value}
                      >
                        <span className="flex w-5 items-center justify-center">
                          {inputMode === value ? <Check /> : icon}
                        </span>
                        <span>{label}</span>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className={cn(boardMenuItemClass, 'justify-center py-1.5 text-sm underline')}
                      onClick={() => setHelpTopic('inputMode')}
                    >
                      {t('settings.learnMore')}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}
              <DownloadBoardAction onClick={saveCanvas} />
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                  <Grid className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t('settings.backgroundType')}</span>
                  <span className="text-text-secondary max-w-[88px] shrink-0 truncate text-right text-xs">
                    {getBoardBackgroundTypeLabel(background.type)}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[286px]')}
                >
                  {BOARD_BACKGROUND_TYPE_OPTIONS.map(({ value, label }) => (
                    <DropdownMenuItem
                      key={value}
                      className={cn(boardMenuItemClass, 'flex min-w-0 items-center gap-2 p-1')}
                      onClick={() => setBackgroundType(value)}
                      data-umami-event="board-background-type"
                      data-umami-event-type={value}
                    >
                      <span className="flex w-5 shrink-0 items-center justify-center">
                        {normalizeBoardBackgroundType(background.type) === value ? <Check /> : null}
                      </span>
                      <span className="min-w-0 flex-1 leading-snug">{label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                  <ColorPickerIcon className="shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t('settings.backgroundColor')}</span>
                  <span className="text-text-secondary max-w-[88px] shrink-0 truncate text-right text-xs">
                    {getBoardBackgroundColorLabel(background.color)}
                  </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[286px]')}
                >
                  {BOARD_BACKGROUND_COLOR_OPTIONS.map(({ value, label }) => (
                    <DropdownMenuItem
                      key={value}
                      className={cn(boardMenuItemClass, 'flex min-w-0 items-center gap-2 p-1')}
                      onClick={() => setBackgroundColor(value)}
                      data-umami-event="board-background-color"
                      data-umami-event-color={value}
                    >
                      <span className="flex w-5 shrink-0 items-center justify-center">
                        {background.color === value ? <Check /> : null}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {isTutor && !isReadonly && showImportOption && (
                <DropdownMenuItem
                  className={cn(boardMenuItemClass, 'flex gap-2 p-1')}
                  onClick={() => importInputRef.current?.click()}
                  data-umami-event="board-import-json"
                >
                  <File />
                  <span>{t('settings.importJson')}</span>
                </DropdownMenuItem>
              )}

              {/* <DropdownMenuItem
              className={cn('flex h-auto gap-2 p-1', showDebugInfo && 'bg-status-info-background')}
              onClick={() => setShowDebugInfo(!showDebugInfo)}
              data-umami-event="board-toggle-debug-info"
            >
              <InfoCircle />
              <span>Отладочная информация</span>
              {showDebugInfo && <Check className="ml-auto" />}
            </DropdownMenuItem> */}

              {isTutor && !isReadonly && (
                <ClearBoardAction
                  onClick={() => {
                    setDropdownOpen(false);
                    window.setTimeout(() => setClearConfirmOpen(true), 0);
                  }}
                />
              )}

              {isTutor && !isReadonly && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                    <Locked />
                    <span>{t('settings.lockElements')}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent
                    className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[250px]')}
                  >
                    <p className="text-text-secondary px-3 py-2 text-xs">
                      {t('settings.lockHint')}
                    </p>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className={cn(boardMenuItemClass, 'flex gap-2 px-3 py-1.5')}
                      onClick={() => lockShapes()}
                      data-umami-event="board-lock-all"
                    >
                      <span>{t('settings.allElements')}</span>
                    </DropdownMenuItem>
                    {SHAPE_CATEGORIES.map(({ label, types }) => (
                      <DropdownMenuItem
                        key={label}
                        className={cn(boardMenuItemClass, 'flex gap-2 px-3 py-1.5')}
                        onClick={() => lockShapes(types)}
                        data-umami-event="board-lock-category"
                        data-umami-event-category={label}
                      >
                        <span>{label}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}

              {isTutor && !isReadonly && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                    <Unlocked />
                    <span>{t('settings.unlockElements')}</span>
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent
                    className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[250px]')}
                  >
                    <p className="text-text-secondary px-3 py-2 text-xs">
                      {t('settings.unlockHint')}
                    </p>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className={cn(boardMenuItemClass, 'flex gap-2 px-3 py-1.5')}
                      onClick={() => unlockShapes()}
                      data-umami-event="board-unlock-all"
                    >
                      <span>{t('settings.allElements')}</span>
                    </DropdownMenuItem>
                    {SHAPE_CATEGORIES.map(({ label, types }) => (
                      <DropdownMenuItem
                        key={label}
                        className={cn(boardMenuItemClass, 'flex gap-2 px-3 py-1.5')}
                        onClick={() => unlockShapes(types)}
                        data-umami-event="board-unlock-category"
                        data-umami-event-category={label}
                      >
                        <span>{label}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}

              {!isReadonly && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger className={boardMenuSubTriggerClass}>
                    <Eraser />
                    <span>{t('settings.eraser')}</span>
                  </DropdownMenuSubTrigger>

                  <DropdownMenuSubContent
                    className={cn(boardMenuSurfaceClass, boardDropdownZClass, 'w-[260px]')}
                  >
                    <p className="text-text-secondary px-3 py-2 text-xs">
                      {t('settings.eraserHint')}
                    </p>

                    <DropdownMenuSeparator />

                    <DropdownMenuCheckboxItem
                      checked={allChecked}
                      onCheckedChange={() => toggleAll()}
                      onSelect={(e) => e.preventDefault()}
                      className={cn(boardMenuCheckboxItemClass, 'py-1.5 pr-3 pl-8')}
                    >
                      {t('settings.allElements')}
                    </DropdownMenuCheckboxItem>

                    <DropdownMenuSeparator />

                    {ERASER_CATEGORIES.map(({ key, label }) => (
                      <DropdownMenuCheckboxItem
                        key={key}
                        checked={settings[key]}
                        onCheckedChange={() => toggleCategory(key)}
                        onSelect={(e) => e.preventDefault()}
                        className={cn(boardMenuCheckboxItemClass, 'py-1.5 pr-3 pl-8')}
                      >
                        {label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}

              {isTutor && !forceReadonly && (
                <BlockBoardAction onClick={toggleReadonly} isReadonly={isReadonly} />
              )}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importBoardFromJson(file);
          e.target.value = '';
        }}
      />
      <HotkeysHelpModal open={hotkeysOpen} onOpenChange={handleOpenHotkeysHelp} />
      <NavigationGuide
        open={helpTopic === 'pointerDevice'}
        onOpenChange={(open) => {
          if (!open) setHelpTopic(null);
        }}
      />
      <InputSettingsHelpModal
        open={helpTopic === 'inputMode'}
        topic={helpTopic === 'inputMode' ? 'inputMode' : null}
        onOpenChange={(open) => {
          if (!open) setHelpTopic(null);
        }}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        onOpenChange={setClearConfirmOpen}
        title={t('settings.clearBoardConfirmTitle')}
        description={t('settings.clearBoardConfirmDescription')}
        confirmLabel={t('settings.clearBoardConfirmAction')}
        cancelLabel={t('settings.clearBoardConfirmCancel')}
        onConfirm={clearBoard}
      />
    </>
  );
};
