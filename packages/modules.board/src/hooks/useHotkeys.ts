import { DrShapeId, useEditor } from '@ibodr/draw';
import * as DrawSdk from '@ibodr/draw';
import { useId } from 'react';
import { useShortcutScope } from 'modules.shortcuts';
import { useDrawStore } from '../store';
import { isEmptyLabelEditOnTypeContext, shouldIgnoreBoardHotkeys } from '../utils';
import { useYjsContext } from '../providers/YjsProvider';
import { useDrawStyles } from './useDrawStyles';
import { applyRememberedArrowDash } from '../utils/toolDash';

const useDrawShortcutController =
  (
    DrawSdk as {
      useDrawShortcutController?: () => { owns(id: string): boolean } | null;
    }
  ).useDrawShortcutController ?? (() => null);

export const useHotkeys = () => {
  const editor = useEditor();
  const instanceId = useId();
  const { selectedElementId, selectElement, setSelectedTool } = useDrawStore();
  const { isReadonly } = useYjsContext();
  const { resetToDefaults, setColor, setThickness, setOpacity, applyStoreStylesForShape } =
    useDrawStyles();
  const shortcutController = useDrawShortcutController();

  useShortcutScope({
    kind: 'board',
    instanceId,
    focused: () => {
      if (editor.getInstanceState().isFocused) return true;
      const active = document.activeElement;
      return Boolean(active && editor.getContainer().contains(active));
    },
    available: (actionId) => {
      if (shouldIgnoreBoardHotkeys(editor, document.activeElement)) return false;
      if (actionId.startsWith('board.tool.') && isEmptyLabelEditOnTypeContext(editor)) return false;
      if (isReadonly && actionId.startsWith('board.history.')) return false;
      return true;
    },
    handlers: {
      'board.tool.select': () => {
        try {
          if (editor.isIn('select')) {
            const current = editor.root.getCurrent();
            current?.exit({}, current.id);
            current?.enter({}, current.id);
          }
        } catch {
          // Повторный вход в выделение не должен мешать смене инструмента.
        }
        resetToDefaults();
        editor.setCurrentTool('select');
        setSelectedTool('select');
        return true;
      },
      'board.tool.hand': () => {
        resetToDefaults();
        editor.setCurrentTool('hand');
        setSelectedTool('hand');
        return true;
      },
      'board.tool.pen': () => {
        const { pencilColor, pencilThickness, pencilOpacity } = useDrawStore.getState();
        applyStoreStylesForShape('pen');
        setColor(pencilColor);
        setThickness(pencilThickness);
        setOpacity(pencilOpacity);
        editor.setCurrentTool('draw');
        setSelectedTool('pen');
        return true;
      },
      'board.tool.text': () => {
        resetToDefaults();
        editor.setCurrentTool('text');
        setSelectedTool('text');
        return true;
      },
      'board.tool.shapes': () => {
        editor.setCurrentTool('xi-geo');
        setSelectedTool('xi-geo');
        applyStoreStylesForShape('xi-geo');
        return true;
      },
      'board.tool.arrow': () => {
        resetToDefaults();
        editor.setCurrentTool('arrow');
        applyRememberedArrowDash(editor);
        setSelectedTool('arrow');
        return true;
      },
      'board.tool.eraser': () => {
        resetToDefaults();
        editor.setCurrentTool('eraser');
        setSelectedTool('eraser');
        return true;
      },
      'board.tool.laser': () => {
        resetToDefaults();
        editor.setCurrentTool('laser');
        setSelectedTool('laser');
        return true;
      },
      'board.tool.frame': () => {
        resetToDefaults();
        editor.setCurrentTool('frame');
        setSelectedTool('frame');
        return true;
      },
      'board.tool.line': () => {
        resetToDefaults();
        (editor.setCurrentTool as (toolId: string) => void)('line');
        setSelectedTool('line' as never);
        return true;
      },
      'board.tool.note': () => {
        resetToDefaults();
        (editor.setCurrentTool as (toolId: string) => void)('note');
        setSelectedTool('note' as never);
        return true;
      },
      'board.tool.highlight': () => {
        resetToDefaults();
        (editor.setCurrentTool as (toolId: string) => void)('highlight');
        setSelectedTool('highlight' as never);
        return true;
      },
      'board.tool.lock': () => {
        editor.updateInstanceState({
          isToolLocked: !editor.getInstanceState().isToolLocked,
        });
        return true;
      },
      'board.history.undo': () => {
        if (isReadonly) return false;
        if (editor.getInstanceState().isFocused && !shortcutController?.owns('undo')) return false;
        if (editor.canUndo()) editor.undo();
        return true;
      },
      'board.history.redo': () => {
        if (isReadonly) return false;
        if (editor.getInstanceState().isFocused && !shortcutController?.owns('redo')) return false;
        if (editor.canRedo()) editor.redo();
        return true;
      },
      'board.selection.delete': () => {
        const selectedShapes = editor.getSelectedShapes();
        if (selectedShapes.length > 0) {
          editor.deleteShapes(selectedShapes);
        } else if (selectedElementId) {
          try {
            editor.deleteShapes([selectedElementId as DrShapeId]);
          } catch (error) {
            console.warn('Could not delete shape:', error);
            return false;
          }
        } else {
          return false;
        }
        selectElement(null);
        return true;
      },
      'board.selection.selectAll': () => {
        if (editor.menus.hasAnyOpenMenus()) return false;
        editor.selectAll();
        return true;
      },
      'board.selection.deselect': () => {
        editor.selectNone();
        selectElement(null);
        return true;
      },
      'board.selection.duplicate': () => {
        const selectedShapes = editor.getSelectedShapes();
        if (selectedShapes.length === 0) return false;
        editor.duplicateShapes(selectedShapes);
        return true;
      },
      'board.selection.group': () => {
        if (editor.menus.hasAnyOpenMenus()) return false;
        const selectedShapes = editor.getSelectedShapes();
        if (selectedShapes.length < 2) return false;
        try {
          editor.groupShapes(selectedShapes.map((shape) => shape.id as DrShapeId));
        } catch (error) {
          console.warn('Could not group shapes:', error);
          return false;
        }
        return true;
      },
      'board.selection.ungroup': () => {
        if (editor.menus.hasAnyOpenMenus()) return false;
        const selectedShapes = editor.getSelectedShapes();
        if (!selectedShapes.some((shape) => shape.type === 'group')) return false;
        try {
          editor.ungroupShapes(selectedShapes.map((shape) => shape.id as DrShapeId));
        } catch (error) {
          console.warn('Could not ungroup shapes:', error);
          return false;
        }
        return true;
      },
      'board.selection.lock': () => {
        const selectedIds = editor.getSelectedShapeIds();
        if (selectedIds.length === 0) return false;
        editor.toggleLock(selectedIds);
        return true;
      },
      'board.viewport.zoomIn': () => {
        editor.zoomIn();
        return true;
      },
      'board.viewport.zoomOut': () => {
        editor.zoomOut();
        return true;
      },
      'board.viewport.zoomReset': () => {
        editor.resetZoom();
        return true;
      },
      'board.viewport.zoomFit': () => {
        editor.zoomToFit();
        return true;
      },
      'board.help.open': () => {
        window.dispatchEvent(new CustomEvent('openHotkeysHelp'));
        return true;
      },
    },
  });
};
