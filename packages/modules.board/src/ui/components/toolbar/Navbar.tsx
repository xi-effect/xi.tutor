import React, { useCallback, useEffect } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@xipkg/tooltip';
import { track, useEditor, useValue } from '@ibodr/draw';
import { ShortcutLabel, getResolvedShortcuts, useShortcutRevision } from 'modules.shortcuts';
import { cn } from '@xipkg/utils';
import { navBarElements, NavbarElementT } from '../../../utils/navBarElements';
import { CommentPlaceButton, useCommentsUiStore } from '../../../comments';
import { UndoRedo } from './UndoRedo';
import { NavbarMobileSwiper } from './NavbarMobileSwiper';
import { ToolbarOptionsPanel } from './ToolbarOptionsPanel';
import { useCloseToolbarPanel } from './useCloseToolbarPanel';
import { ActivityPicker } from '../../../activities';
import { useDrawStore } from '../../../store';
import { useDrawStyles, useHotkeys } from '../../../hooks';
import { NavbarButton } from '../shared';
import { initFileDB, useRetryFileQueue } from 'common.services';
import { getMaxFileBytes, isStorageQuotaReached } from 'common.subscription';
import { boardChromeZClass, boardPanelClass } from '../../boardTheme';
import { useBoardChrome } from '../../useBoardChrome';
import { BoardToolPortal } from '../../boardToolLayer';
import { ToolbarDockFrame } from './ToolbarDockFrame';
import { EmojiStickerStyle, EmojiStyle } from '../../../shapes/shapeStyles';
import { filterAllowedEmojis, isAllowedEmoji } from '../../../utils/allowedEmojis';
import { stickers } from '../../../config';
import { AssetUploadControl } from './AssetUploadControl';
import { runWithoutHistory } from '../../../utils/runWithoutHistory';
import { EmbedInsertDialog } from '../../../shapes/embed/EmbedInsertDialog';
import { applyRememberedArrowDash } from '../../../utils/toolDash';

const TOOL_SHORTCUT: Record<string, string> = {
  select: 'board.tool.select',
  hand: 'board.tool.hand',
  pen: 'board.tool.pen',
  eraser: 'board.tool.eraser',
  laser: 'board.tool.laser',
  text: 'board.tool.text',
  geo: 'board.tool.shapes',
  arrow: 'board.tool.arrow',
  frame: 'board.tool.frame',
};

function ToolShortcut({ action }: { action: string }) {
  useShortcutRevision();
  const actionId = TOOL_SHORTCUT[action];
  if (!actionId) return null;
  const item = getResolvedShortcuts().find((entry) => entry.action.id === actionId);
  if (!item || item.source === 'disabled' || item.bindings.length === 0) return null;
  return <ShortcutLabel bindings={item.bindings} className="mt-1 inline-flex" />;
}

const toolbarToolByEditorTool: Record<string, string> = {
  select: 'select',
  hand: 'hand',
  draw: 'pen',
  text: 'text',
  'xi-geo': 'geo',
  'xi-triangle': 'geo',
  'xi-trapezoid': 'geo',
  arrow: 'arrow',
  eraser: 'eraser',
  laser: 'laser',
  note: 'sticker',
  frame: 'frame',
  emoji: 'emoji',
  'emoji-sticker': 'emoji-sticker',
  'coordinate-axes': 'coordinate-axes',
  'flip-card': 'flip-card',
  'math-figure': 'geo',
};

const toolMapping: Record<string, string> = {
  select: 'select',
  hand: 'hand',
  pen: 'draw',
  text: 'text',
  geo: 'xi-geo',
  arrow: 'arrow',
  eraser: 'eraser',
  laser: 'laser',
  sticker: 'note',
  frame: 'frame',
  emoji: 'emoji',
  'emoji-sticker': 'emoji-sticker',
  'coordinate-axes': 'coordinate-axes',
  'flip-card': 'flip-card',
};

const COMMENT_ACTION = 'comment';
const NO_RESET_ON_CLOSE_POPUPS = new Set(['pen', 'sticker']);

const toolPopupIdByAction: Record<string, string> = {
  pen: 'pen',
  geo: 'shapes',
  sticker: 'sticker',
  arrow: 'arrow',
  emoji: 'emoji',
  dice: 'dice',
};

export const Navbar = track(({ token }: { token: string }) => {
  const {
    pencilColor,
    pencilThickness,
    pencilOpacity,
    stickerColor,
    recentEmojis,
    addRecentEmoji,
  } = useDrawStore();
  const { resetToDefaults, setColor, setThickness, setOpacity, applyStoreStylesForShape } =
    useDrawStyles();
  const [activePopup, setActivePopup] = React.useState<string | null>(null);
  const [activityPickerOpen, setActivityPickerOpen] = React.useState(false);

  const [embedDialogOpen, setEmbedDialogOpen] = React.useState(false);

  const editor = useEditor();
  const { wide, dock } = useBoardChrome();
  const { processQueue, isOnline, addToQueue } = useRetryFileQueue();
  const setPlacingComment = useCommentsUiStore((s) => s.setPlacing);
  const isPlacingComment = useCommentsUiStore((s) => s.isPlacing);

  const closeToolbarPanel = useCallback(() => {
    if (activePopup && !NO_RESET_ON_CLOSE_POPUPS.has(activePopup)) resetToDefaults();
    setActivePopup(null);
  }, [activePopup, resetToDefaults]);

  useCloseToolbarPanel(activePopup, closeToolbarPanel);

  useEffect(() => {
    setActivePopup(null);
    setActivityPickerOpen(false);
  }, [dock]);

  useEffect(() => {
    if (!isOnline) return;

    (async () => {
      const { uploaded, failed } = await processQueue({
        hasShape: (shapeId) => Boolean(editor.getShape(shapeId)),
        canUpload: () => !isStorageQuotaReached(),
        maxBytes: getMaxFileBytes,
      });

      uploaded.forEach(({ fileId, shapeId }) => {
        if (!editor.getShape(shapeId)) return;

        runWithoutHistory(editor, () => {
          editor.updateShape({
            id: shapeId,
            type: 'file',
            props: {
              src: fileId,
              status: 'uploaded',
            },
          });
        });
      });

      failed.forEach((shapeId) => {
        if (!editor.getShape(shapeId)) return;

        runWithoutHistory(editor, () => {
          editor.updateShape({
            id: shapeId,
            type: 'file',
            props: { status: 'error' },
          });
        });
      });
    })();
  }, [isOnline, processQueue, editor]);

  useEffect(() => {
    initFileDB();
  }, []);

  useHotkeys();

  const currentToolId = useValue('board-current-tool', () => editor.getCurrentToolId(), [editor]);
  const currentTool = toolbarToolByEditorTool[currentToolId] ?? 'select';

  const handleSelectTool = (toolName: string) => {
    editor.selectNone();
    setPlacingComment(false);

    if (toolName === 'activity') {
      if (activePopup && !NO_RESET_ON_CLOSE_POPUPS.has(activePopup)) resetToDefaults();
      setActivePopup(null);
      setActivityPickerOpen((open) => !open);
      editor.setCurrentTool('select');
      return;
    }

    setActivityPickerOpen(false);

    const popupId = toolPopupIdByAction[toolName] ?? null;

    if (popupId) {
      if (activePopup === popupId) {
        if (!NO_RESET_ON_CLOSE_POPUPS.has(popupId)) resetToDefaults();
        setActivePopup(null);
      } else {
        setActivePopup(popupId);
      }
    } else {
      if (activePopup && !NO_RESET_ON_CLOSE_POPUPS.has(activePopup)) resetToDefaults();
      setActivePopup(null);
    }

    if (toolName === 'pen') {
      applyStoreStylesForShape('pen');
      setColor(pencilColor);
      setThickness(pencilThickness);
      setOpacity(pencilOpacity);
    } else if (toolName === 'sticker') {
      setColor(stickerColor);
    } else if (!popupId) {
      resetToDefaults();
    }

    if (toolName === 'embed') {
      if (activePopup && !NO_RESET_ON_CLOSE_POPUPS.has(activePopup)) resetToDefaults();
      setActivePopup(null);
      setActivityPickerOpen(false);
      setEmbedDialogOpen(true);
      editor.setCurrentTool('select');
      return;
    }

    const mappedTool = toolMapping[toolName];
    if (mappedTool) {
      editor.setCurrentTool(mappedTool);
      if (mappedTool === 'arrow') applyRememberedArrowDash(editor);
    }
  };

  const renderToolbarItem = (item: NavbarElementT) => {
    const diceOpen = activePopup === 'dice';
    const isActive =
      item.action === 'dice'
        ? diceOpen
        : diceOpen
          ? false
          : item.action === 'activity'
            ? activityPickerOpen
            : item.action === 'embed'
              ? embedDialogOpen
              : item.action === currentTool;

    if (item.action === 'asset') {
      return (
        <AssetUploadControl
          icon={item.icon}
          title={item.title}
          isActive={isActive}
          editor={editor}
          token={token}
          addToQueue={addToQueue}
          dock={dock}
        />
      );
    }

    if (
      item.action === 'select' ||
      item.action === 'hand' ||
      item.action === 'eraser' ||
      item.action === 'laser' ||
      item.action === 'dice' ||
      item.action === 'text'
    ) {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <NavbarButton
                icon={item.icon}
                title={item.title}
                isActive={isActive}
                data-board-tool={item.action}
                data-umami-event={item.action === 'dice' ? 'board-dice-open' : undefined}
                onClick={() => handleSelectTool(item.action)}
              />
            </TooltipTrigger>
            <TooltipContent>
              <p>{item.title}</p>
              <ToolShortcut action={item.action} />
              {item.hint ? <p className="mt-1 max-w-56 text-xs opacity-80">{item.hint}</p> : null}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }

    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <NavbarButton
              icon={item.icon}
              title={item.title}
              isActive={isActive}
              data-board-tool={item.action}
              data-umami-event={item.action === 'dice' ? 'board-dice-open' : undefined}
              onClick={() => handleSelectTool(item.action)}
            />
          </TooltipTrigger>
          <TooltipContent>
            <p>{item.title}</p>
            <ToolShortcut action={item.action} />
            {item.hint ? <p className="mt-1 max-w-56 text-xs opacity-80">{item.hint}</p> : null}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const toolbarSlides = [
    ...navBarElements.map((item) => ({
      key: item.action,
      node: renderToolbarItem(item),
    })),
    {
      key: COMMENT_ACTION,
      node: <CommentPlaceButton />,
    },
  ];

  const activeSlideIndex = (() => {
    if (isPlacingComment) {
      return toolbarSlides.findIndex((slide) => slide.key === COMMENT_ACTION);
    }

    if (activePopup === 'dice') {
      const diceIndex = toolbarSlides.findIndex((slide) => slide.key === 'dice');
      if (diceIndex >= 0) return diceIndex;
    }

    const toolIndex = toolbarSlides.findIndex((slide) => slide.key === currentTool);
    return toolIndex >= 0 ? toolIndex : 0;
  })();

  const optionsPanel = (
    <ToolbarOptionsPanel
      activePopup={activePopup}
      dock={dock}
      recentEmojis={filterAllowedEmojis(recentEmojis)}
      stickers={stickers}
      onEmojiSelect={(emoji) => {
        if (!isAllowedEmoji(emoji)) return;
        editor.setStyleForNextShapes(EmojiStyle, emoji);
        addRecentEmoji(emoji);
      }}
      onEmojiStickerSelect={(sticker) => {
        editor.setStyleForNextShapes(EmojiStickerStyle, sticker.src);
        editor.setCurrentTool('emoji-sticker');
        setActivePopup(null);
      }}
      onClose={closeToolbarPanel}
    />
  );

  const desktopTools = toolbarSlides.map(({ key, node }) => (
    <div key={key} className="shrink-0">
      {node}
    </div>
  ));

  return (
    <BoardToolPortal>
      <EmbedInsertDialog open={embedDialogOpen} onOpenChange={setEmbedDialogOpen} />
      <ActivityPicker open={activityPickerOpen} onOpenChange={setActivityPickerOpen} />
      {wide ? (
        <ToolbarDockFrame dock={dock} options={optionsPanel} tools={desktopTools} />
      ) : (
        <div className="pointer-events-none absolute inset-0">
          <div
            className={cn(
              'absolute right-0 bottom-4 left-0 flex w-full items-center justify-center px-4 sm:px-0',
              boardChromeZClass,
            )}
          >
            <div className={cn('relative flex w-full max-w-full sm:w-auto', boardChromeZClass)}>
              <div
                className={cn(
                  boardPanelClass,
                  'absolute -left-[115px] hidden p-1 sm:flex',
                  boardChromeZClass,
                )}
              >
                <UndoRedo />
              </div>
              <div
                data-board-toolbar-ui
                className={`${boardPanelClass} relative mx-auto w-full max-w-full sm:w-auto`}
              >
                {optionsPanel}
                <div className="hidden items-center gap-1 p-1 sm:flex">{desktopTools}</div>
                <div className="p-1 sm:hidden">
                  <NavbarMobileSwiper activeIndex={activeSlideIndex} slides={toolbarSlides} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </BoardToolPortal>
  );
});
