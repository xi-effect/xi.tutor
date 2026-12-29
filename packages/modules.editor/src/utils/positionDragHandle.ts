import { computePosition, type ComputePositionConfig, type VirtualElement } from '@floating-ui/dom';
import type { Editor } from '@tiptap/core';

export function getDragHandleElement(editor: Editor): HTMLElement | null {
  return editor.view.dom.parentElement?.querySelector('.drag-handle') ?? null;
}

export function getFirstBlockAnchor(editor: Editor): { pos: number; id: string | null } | null {
  const { doc } = editor.state;
  if (doc.childCount === 0) return null;

  let pos = 0;
  for (let index = 0; index < doc.childCount; index += 1) {
    const node = doc.child(index);
    if (node.type.name === 'noteCover' || node.type.name === 'noteChrome') {
      pos += node.nodeSize;
      continue;
    }
    if (!node?.isBlock) return null;
    return {
      pos,
      id: node.attrs?.id ?? node.attrs?.['id'] ?? null,
    };
  }

  return null;
}

export function positionDragHandle(
  editor: Editor,
  getVirtualElement: () => VirtualElement | null,
  computePositionConfig: ComputePositionConfig,
) {
  const element = getDragHandleElement(editor);
  const virtualElement = getVirtualElement();
  if (!element || !virtualElement || editor.isDestroyed) return;

  void computePosition(virtualElement, element, computePositionConfig).then((val) => {
    if (editor.isDestroyed) return;
    Object.assign(element.style, {
      position: val.strategy,
      left: `${val.x}px`,
      top: `${val.y}px`,
      visibility: '',
      pointerEvents: 'auto',
    });
  });
}
