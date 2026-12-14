export type CallCommandId =
  | 'microphone.toggle'
  | 'camera.toggle'
  | 'screenShare.toggle'
  | 'hand.toggle'
  | 'chat.toggle'
  | 'layout.toggle'
  | 'leave'
  | 'microphone.pushToTalk';

export type CallCommandHandlers = {
  toggleMicrophone: (enabled?: boolean) => void | Promise<unknown>;
  toggleCamera: (enabled?: boolean) => void | Promise<unknown>;
  toggleScreenShare: () => void | Promise<unknown>;
  toggleHand: () => void | Promise<unknown>;
  toggleChat: () => void;
  toggleLayout: () => void;
  leave: () => void;
  isAvailable: (commandId: CallCommandId) => boolean;
};

export type ManagedCallShortcutHost = {
  instanceId: string;
  contractVersion: 1;
  claim(): void;
  isClaimed(): boolean;
  register(handlers: CallCommandHandlers): () => void;
  getHandlers(): CallCommandHandlers | null;
  label(commandId: CallCommandId): string;
  setLabels(labels: Partial<Record<CallCommandId, string>>): void;
  subscribe(listener: () => void): () => void;
};

export function createCallShortcutHost(instanceId: string): ManagedCallShortcutHost {
  let claimed = false;
  let handlers: CallCommandHandlers | null = null;
  let labels: Partial<Record<CallCommandId, string>> = {};
  const listeners = new Set<() => void>();

  const notify = () => {
    listeners.forEach((listener) => listener());
  };

  return {
    instanceId,
    contractVersion: 1,
    claim() {
      claimed = true;
    },
    isClaimed: () => claimed,
    register(next) {
      handlers = next;
      notify();
      return () => {
        if (handlers !== next) return;
        handlers = null;
        notify();
      };
    },
    getHandlers: () => handlers,
    label: (commandId) => labels[commandId] ?? '',
    setLabels(next) {
      labels = next;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
