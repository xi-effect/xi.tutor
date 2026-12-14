import { describe, expect, it } from 'vitest';
import { createCallShortcutHost } from '../callShortcutHost';
import type { CallCommandHandlers } from '../callShortcutHost';

function handlers(label: string): CallCommandHandlers {
  return {
    toggleMicrophone: () => label,
    toggleCamera: () => undefined,
    toggleScreenShare: () => undefined,
    toggleHand: () => undefined,
    toggleChat: () => undefined,
    toggleLayout: () => undefined,
    leave: () => undefined,
    isAvailable: () => true,
  };
}

describe('контроллер команд конференции', () => {
  it('регистрирует, заменяет и снимает команды одного экземпляра', () => {
    const host = createCallShortcutHost('call-1');
    const first = handlers('first');
    const second = handlers('second');
    const releaseFirst = host.register(first);
    expect(host.getHandlers()).toBe(first);
    const releaseSecond = host.register(second);
    releaseFirst();
    expect(host.getHandlers()).toBe(second);
    releaseSecond();
    expect(host.getHandlers()).toBeNull();
  });

  it('сообщает подписчикам о новой подписи без перемонтирования', () => {
    const host = createCallShortcutHost('call-1');
    const seen: string[] = [];
    const unsubscribe = host.subscribe(() => {
      seen.push(host.label('microphone.toggle'));
    });
    host.setLabels({ 'microphone.toggle': 'Ctrl + Shift + M' });
    host.setLabels({ 'microphone.toggle': 'Mouse4' });
    host.setLabels({});
    unsubscribe();
    host.setLabels({ 'microphone.toggle': 'V' });
    expect(seen).toEqual(['Ctrl + Shift + M', 'Mouse4', '']);
    expect(host.label('microphone.toggle')).toBe('V');
  });

  it('не смешивает два экземпляра', () => {
    const first = createCallShortcutHost('call-1');
    const second = createCallShortcutHost('call-2');
    first.register(handlers('one'));
    expect(second.getHandlers()).toBeNull();
    expect(first.instanceId).not.toBe(second.instanceId);
  });
});
