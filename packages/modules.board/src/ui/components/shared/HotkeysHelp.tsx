import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, ModalBody, ModalContent, ModalTitle } from '@xipkg/modal';
import { ModalCloseIcon, modalContentClass, modalHeaderRowClass, modalTitleClass } from 'common.ui';
import { useTranslation } from 'react-i18next';
import { cn } from '@xipkg/utils';
import { getResolvedShortcuts, ShortcutLabel, useShortcutRevision } from 'modules.shortcuts';
import { isMac } from '../../../utils';

const PORTAL_Z = 9999;

interface HotkeyItem {
  keys: string[];
  description: string;
  category: string;
  actionId?: string;
}

const modKey = isMac ? '⌘' : 'Ctrl';

const groupByCategory = (items: HotkeyItem[]) => {
  return items.reduce(
    (acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = [];
      }
      acc[item.category].push(item);
      return acc;
    },
    {} as Record<string, HotkeyItem[]>,
  );
};

const HotkeysHelpBody = () => {
  const { t } = useTranslation('board');
  useShortcutRevision();
  const resolved = getResolvedShortcuts();

  const groupedHotkeys = useMemo(() => {
    const hotkeyCategories: HotkeyItem[] = [
      {
        keys: ['V'],
        actionId: 'board.tool.select',
        description: t('hotkeys.selectTool'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['H'],
        actionId: 'board.tool.hand',
        description: t('hotkeys.handTool'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['P'],
        actionId: 'board.tool.pen',
        description: t('hotkeys.pen'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['T'],
        actionId: 'board.tool.text',
        description: t('hotkeys.text'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['G'],
        actionId: 'board.tool.shapes',
        description: t('hotkeys.shapes'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['A'],
        actionId: 'board.tool.arrow',
        description: t('hotkeys.arrow'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['E'],
        actionId: 'board.tool.eraser',
        description: t('hotkeys.eraser'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['K'],
        actionId: 'board.tool.laser',
        description: t('hotkeys.laser'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['F'],
        actionId: 'board.tool.frame',
        description: t('hotkeys.frame'),
        category: t('hotkeys.categories.tools'),
      },
      {
        keys: ['Shift'],
        description: t('hotkeys.penStraight'),
        category: t('hotkeys.categories.drawing'),
      },
      {
        keys: ['Shift'],
        description: t('hotkeys.keepAspect'),
        category: t('hotkeys.categories.drawing'),
      },

      {
        keys: [modKey, 'A'],
        actionId: 'board.selection.selectAll',
        description: t('hotkeys.selectAll'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: ['Escape'],
        actionId: 'board.selection.deselect',
        description: t('hotkeys.deselect'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'D'],
        actionId: 'board.selection.duplicate',
        description: t('hotkeys.duplicate'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: ['Backspace'],
        actionId: 'board.selection.delete',
        description: t('hotkeys.deleteSelected'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'C'],
        description: t('hotkeys.copy'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: ['Delete'],
        description: t('hotkeys.deleteSelected'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'V'],
        description: t('hotkeys.paste'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'Z'],
        actionId: 'board.history.undo',
        description: t('hotkeys.undo'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'X'],
        description: t('hotkeys.cut'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'Y'],
        actionId: 'board.history.redo',
        description: t('hotkeys.redo'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'G'],
        actionId: 'board.selection.group',
        description: t('hotkeys.groupUngroup'),
        category: t('hotkeys.categories.actions'),
      },
      {
        keys: [modKey, 'L'],
        actionId: 'board.selection.lock',
        description: t('hotkeys.lockUnlock'),
        category: t('hotkeys.categories.actions'),
      },

      {
        keys: [modKey, '+'],
        actionId: 'board.viewport.zoomIn',
        description: t('hotkeys.zoomIn'),
        category: t('hotkeys.categories.zoom'),
      },
      {
        keys: [modKey, '-'],
        actionId: 'board.viewport.zoomOut',
        description: t('hotkeys.zoomOut'),
        category: t('hotkeys.categories.zoom'),
      },
      {
        keys: [modKey, '0'],
        actionId: 'board.viewport.zoomReset',
        description: t('hotkeys.zoomReset'),
        category: t('hotkeys.categories.zoom'),
      },
      {
        keys: [modKey, '1'],
        actionId: 'board.viewport.zoomFit',
        description: t('hotkeys.zoomFit'),
        category: t('hotkeys.categories.zoom'),
      },
      {
        keys: [],
        actionId: 'board.viewport.wheelZoom',
        description: t('hotkeys.wheelZoom'),
        category: t('hotkeys.categories.zoom'),
      },
      {
        keys: [],
        actionId: 'board.viewport.wheelPan',
        description: t('hotkeys.wheelPan'),
        category: t('hotkeys.categories.zoom'),
      },
      {
        keys: [],
        actionId: 'board.viewport.pan',
        description: t('hotkeys.pan'),
        category: t('hotkeys.categories.zoom'),
      },
    ];

    return groupByCategory(hotkeyCategories);
  }, [t]);

  return (
    <div className="space-y-6 p-6">
      {Object.entries(groupedHotkeys).map(([category, items]) => (
        <div key={category}>
          <h3 className="text-text-primary mb-3 text-lg font-semibold">{category}</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items
              .filter((item) => {
                if (!item.actionId || item.keys.length > 0) return true;
                const bindings =
                  resolved.find((entry) => entry.action.id === item.actionId)?.bindings ?? [];
                return bindings.length > 0;
              })
              .map((item, index) => (
                <div
                  key={index}
                  className="bg-background-page flex items-center justify-between rounded-lg p-2"
                >
                  <span className="text-text-primary text-sm">{item.description}</span>
                  {item.actionId ? (
                    <ShortcutLabel
                      bindings={
                        resolved.find((entry) => entry.action.id === item.actionId)?.bindings ?? []
                      }
                    />
                  ) : (
                    <div className="flex gap-1">
                      {item.keys.map((key, keyIndex) => (
                        <div key={keyIndex} className="flex items-center gap-1">
                          {keyIndex > 0 && <span className="text-text-secondary">+</span>}
                          <kbd className="border-border-default bg-background-surface text-text-primary rounded border px-2 py-1 font-mono text-xs shadow-sm">
                            {key}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export type HotkeysHelpModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Портал модалки рендерится в отдельный контейнер с высоким z-index,
 * чтобы и overlay (backdrop + скролл), и контент были выше tldraw-канваса.
 * Overlay из @xipkg/modal сам обрабатывает клик снаружи и скролл.
 */
export const HotkeysHelpModal = ({ open, onOpenChange }: HotkeysHelpModalProps) => {
  const { t } = useTranslation('board');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    const el = document.createElement('div');
    el.style.position = 'relative';
    el.style.zIndex = String(PORTAL_Z);
    document.body.appendChild(el);
    containerRef.current = el;
    setPortalReady(true);
    return () => {
      document.body.removeChild(el);
      containerRef.current = null;
    };
  }, []);

  if (!portalReady) return null;

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        className={cn(modalContentClass, 'max-w-4xl')}
        portalProps={{ container: containerRef.current ?? undefined }}
        aria-describedby={undefined}
      >
        <div className="flex flex-col gap-6 p-6">
          <div className={modalHeaderRowClass}>
            <ModalTitle className={modalTitleClass}>{t('hotkeys.title')}</ModalTitle>
            <ModalCloseIcon onClick={() => onOpenChange(false)} />
          </div>
        </div>
        <ModalBody style={{ maxHeight: 'calc(80dvh - 80px)', overflowY: 'auto', padding: 0 }}>
          <HotkeysHelpBody />
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};
