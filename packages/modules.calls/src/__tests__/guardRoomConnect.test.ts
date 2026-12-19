import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCallStore } from '@xipkg/calls-store';
import { guardRoomConnect } from '../guardRoomConnect';

const missing = new Error('could not establish signal connection: requested room does not exist');
const timeout = new Error(
  'could not establish signal connection: room connection has timed out (signal)',
);
const initial = useCallStore.getState();

function setup() {
  const connect = vi.fn<(url: string, token: string) => Promise<void>>();
  const room = {
    state: 'disconnected',
    connect: (url: string, token: string) => connect(url, token),
  };
  const original = room.connect;
  const onMissing = vi.fn();
  const dispose = guardRoomConnect(room, onMissing);
  return { room, connect, onMissing, dispose, original };
}

describe('завершение попытки входа в отсутствующую комнату LiveKit', () => {
  beforeEach(() => {
    useCallStore.setState({
      connect: true,
      isStarted: true,
      isConnecting: true,
      token: 'first',
      activeClassroom: '42',
      activeBoardId: 'board',
      mode: 'compact',
      audioDeviceId: 'mic',
    });
  });
  afterEach(() => {
    useCallStore.setState(initial);
  });

  it('после таймаута разрешает повтор, после отказа сбрасывает звонок и допускает новый вход', async () => {
    const { connect, room, onMissing } = setup();
    connect
      .mockRejectedValueOnce(timeout)
      .mockRejectedValueOnce(missing)
      .mockResolvedValueOnce(undefined);
    await expect(room.connect('url', 'first')).rejects.toBe(timeout);
    expect(useCallStore.getState().connect).toBe(true);
    expect(onMissing).not.toHaveBeenCalled();
    await expect(room.connect('url', 'first')).rejects.toBe(missing);
    expect(useCallStore.getState()).toMatchObject({
      connect: false,
      isStarted: false,
      isConnecting: false,
      token: undefined,
      activeClassroom: undefined,
      activeBoardId: undefined,
      mode: 'full',
      audioDeviceId: 'mic',
    });
    useCallStore.setState({ connect: true, isStarted: true, token: 'next' });
    await room.connect('url', 'next');
    expect(useCallStore.getState().isStarted).toBe(true);
    expect(onMissing).toHaveBeenCalledTimes(1);
  });

  it.each(['leave', 'token', 'connected', 'unmount', 'newAttempt'])(
    'игнорирует поздний отказ после %s',
    async (action) => {
      const { connect, room, onMissing, dispose, original } = setup();
      let reject!: (error: Error) => void;
      connect.mockImplementationOnce(
        () =>
          new Promise<void>((_, fail) => {
            reject = fail;
          }),
      );
      const pending = room.connect('url', 'first');
      if (action === 'leave') useCallStore.setState({ connect: false });
      if (action === 'token') useCallStore.setState({ token: 'other' });
      if (action === 'connected') room.state = 'connected';
      if (action === 'unmount') dispose();
      if (action === 'newAttempt') await room.connect('url', 'first');
      const before = useCallStore.getState();
      reject(missing);
      await expect(pending).rejects.toBe(missing);
      expect(useCallStore.getState()).toBe(before);
      expect(onMissing).not.toHaveBeenCalled();
      dispose();
      expect(room.connect).toBe(original);
    },
  );
});
