import { computePosition, type ComputePositionConfig, type VirtualElement } from '@floating-ui/dom';
import type { Editor } from '@tiptap/core';

export function getDragHandleElement(editor: Editor): HTMLElement | null {
  return editor.view.dom.parentElement?.querySelector('.drag-handle') ?? null;
}

/** Высота первой строки блока: ручка центрируется по ней, а не по всему блоку. */
export function getFirstLineHeight(blockDom: HTMLElement): number {
  const blockHeight = blockDom.getBoundingClientRect().height;
  const lineHeight = Number.parseFloat(getComputedStyle(blockDom).lineHeight);

  if (Number.isFinite(lineHeight) && lineHeight > 0) {
    return Math.min(blockHeight, lineHeight);
  }

  return Math.min(blockHeight, 28);
}

export function getFirstBlockAnchor(editor: Editor): { pos: number; id: string | null } | null {
  const { doc } = editor.state;
  if (doc.childCount === 0) return null;

  const node = doc.child(0);
  if (!node?.isBlock) return null;

  return {
    pos: 0,
    id: node.attrs?.id ?? node.attrs?.['id'] ?? null,
  };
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
