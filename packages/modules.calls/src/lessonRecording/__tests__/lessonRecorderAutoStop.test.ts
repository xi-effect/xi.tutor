import { afterEach, expect, it, vi } from 'vitest';
import { LessonRecorder } from '../LessonRecorder';
import type { ConferenceAudioMixer } from '../audioMixer';
import type { RecordingResult, RecordingSink } from '../types';

class TestMediaRecorder extends EventTarget {
  static instance: TestMediaRecorder;
  state = 'inactive';
  ondataavailable?: (event: { data: Blob }) => void;

  constructor() {
    super();
    TestMediaRecorder.instance = this;
  }

  start() {
    this.state = 'recording';
  }

  requestData() {}

  stop() {
    this.state = 'inactive';
    queueMicrotask(() => this.dispatchEvent(new Event('stop')));
  }

  write(text: string) {
    this.ondataavailable?.({ data: new Blob([text]) });
  }
}

afterEach(() => vi.unstubAllGlobals());

it('automatically notifies the host and offers partial media after a failed write', async () => {
  vi.stubGlobal('MediaRecorder', TestMediaRecorder);
  vi.stubGlobal('MediaStream', class {});
  const order: string[] = [];
  const video = Object.assign(new EventTarget(), {
    readyState: 'live',
    muted: false,
    stop: vi.fn(),
  });
  const sink: RecordingSink = {
    write: vi
      .fn<(blob: Blob) => Promise<void>>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new DOMException('Quota', 'QuotaExceededError')),
    abort: vi.fn(async () => undefined),
    finalize: vi.fn(async () => ({ filename: 'wrong.webm', sizeBytes: 0 })),
    finalizePartial: vi.fn(async () => {
      order.push('partial');
      return { filename: 'partial.webm', sizeBytes: 5 };
    }),
  };
  let autoResult: Promise<RecordingResult> | undefined;
  const onAutoStop = vi.fn(() => {
    order.push('auto-stop');
    autoResult = recorder.stop();
  });
  const mixer = {
    isRunning: false,
    resume: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    setPlayback: vi.fn(),
    sync: vi.fn(),
  };
  const recorder = await LessonRecorder.start({
    videoStream: {
      getTracks: () => [video],
      getVideoTracks: () => [video],
    } as unknown as MediaStream,
    mixer: mixer as unknown as ConferenceAudioMixer,
    audioSources: [],
    sink,
    mimeType: 'video/webm',
    format: 'webm',
    onAutoStop,
  });

  TestMediaRecorder.instance.write('first');
  TestMediaRecorder.instance.write('failed');
  TestMediaRecorder.instance.write('must not drain into a failed writer');
  await vi.waitFor(() => expect(onAutoStop).toHaveBeenCalledTimes(1));
  await expect(autoResult).resolves.toMatchObject({ filename: 'partial.webm', sizeBytes: 5 });
  expect(order).toEqual(['auto-stop', 'partial']);
  expect(sink.write).toHaveBeenCalledTimes(2);
  expect(sink.abort).not.toHaveBeenCalled();
  expect(sink.finalize).not.toHaveBeenCalled();
  expect(video.stop).toHaveBeenCalledOnce();
});
