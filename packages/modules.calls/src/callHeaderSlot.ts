import { useEffect, useState } from 'react';

const HEADER_ANCHOR_SELECTOR = '[data-umami-event="call-toggle-layout"]';
const SLOT_ATTRIBUTE = 'data-sovlium-call-header-slot';

function isSlot(element: Element | null): element is HTMLElement {
  return element !== null && element.hasAttribute(SLOT_ATTRIBUTE);
}

/**
 * `UpBar` from `@xipkg/calls-ui` has no extension point, so extra header
 * buttons are portalled into nodes placed right after its «Вид» button.
 * Several slots line up one after another in the order they were mounted.
 */
export function useCallHeaderSlot(enabled: boolean): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSlot(null);
      return;
    }

    const node = document.createElement('div');
    node.style.display = 'contents';
    node.setAttribute(SLOT_ATTRIBUTE, '');
    let frame: number | undefined;

    const attach = () => {
      frame = undefined;
      const anchor = document.querySelector(HEADER_ANCHOR_SELECTOR);
      if (!anchor) {
        node.remove();
        setSlot(null);
        return;
      }
      // Already in the run of slots after the anchor: moving it would only
      // wake the other slots' observers up again.
      let last: Element = anchor;
      let placed = false;
      for (let next = anchor.nextElementSibling; isSlot(next); next = next.nextElementSibling) {
        if (next === node) {
          placed = true;
          break;
        }
        last = next;
      }
      if (!placed) last.insertAdjacentElement('afterend', node);
      setSlot(node);
    };
    const schedule = () => {
      if (frame === undefined) frame = window.requestAnimationFrame(attach);
    };

    attach();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      node.remove();
      setSlot(null);
    };
  }, [enabled]);

  return slot;
}
