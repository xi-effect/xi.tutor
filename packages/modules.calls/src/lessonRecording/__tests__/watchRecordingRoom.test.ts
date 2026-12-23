import { afterEach, expect, it, vi } from 'vitest';
import { watchRecordingRoom } from '../watchRecordingRoom';

afterEach(() => vi.useRealTimers());

it('переживает переподключение, обновляет треки и останавливается только при выходе', () => {
  vi.useFakeTimers();
  const room = { state: 'connected' };
  const stop = vi.fn();
  const sync = vi.fn();
  const dispose = watchRecordingRoom(room, stop, sync);
  expect(sync).toHaveBeenCalledOnce();
  for (const state of ['signalReconnecting', 'reconnecting']) {
    room.state = state;
    vi.advanceTimersByTime(3000);
  }
  expect(stop).not.toHaveBeenCalled();
  expect(sync).toHaveBeenCalledOnce();
  room.state = 'connected';
  vi.advanceTimersByTime(2000);
  expect(sync).toHaveBeenCalledTimes(3);
  room.state = 'disconnected';
  vi.advanceTimersByTime(3000);
  expect(stop).toHaveBeenCalledOnce();
  dispose();
  expect(vi.getTimerCount()).toBe(0);
});

it('не обновляет треки после ручной остановки', () => {
  vi.useFakeTimers();
  const sync = vi.fn();
  const dispose = watchRecordingRoom({ state: 'connected' }, vi.fn(), sync);
  dispose();
  vi.advanceTimersByTime(2000);
  expect(sync).toHaveBeenCalledOnce();
});
