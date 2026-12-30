import { ConferenceAudioMixer, type MixerAudioSource } from './audioMixer';
import type { RecordingFormat, RecordingResult, RecordingSink } from './types';

const CHUNK_MS = 1000;
const VIDEO_BITS_PER_SECOND = 16_000_000;
const AUDIO_BITS_PER_SECOND = 256_000;

export type LessonRecorderStart = {
  videoStream: MediaStream;
  videoBitsPerSecond?: number;
  audioSources: MixerAudioSource[];
  sink: RecordingSink;
  mimeType: string;
  format: RecordingFormat;
  /** Звук вкладки или компьютера. Исходный трек не останавливается отдельно от потока. */
  playbackTrack?: MediaStreamTrack | null;
  /** Поток системного звука, если он снят отдельно от видео. */
  extraStream?: MediaStream | null;
  /** Создан в обработчике клика, чтобы AudioContext успел выйти из suspended. */
  mixer?: ConferenceAudioMixer;
  onAutoStop?: () => void;
};

/**
 * Сводит видео области урока и звук конференции.
 * Куски уходят в sink сразу, файл целиком в памяти не держится, если sink пишет на диск.
 */
export class LessonRecorder {
  private readonly mixer: ConferenceAudioMixer;
  private readonly videoStream: MediaStream;
  private readonly extraStream: MediaStream | null;
  private readonly sink: RecordingSink;
  private readonly format: RecordingFormat;
  private readonly mimeType: string;
  private readonly mediaRecorder: MediaRecorder;
  private readonly onAutoStop?: () => void;
  private readonly stopped: Promise<void>;
  private writeQueue: Promise<void> = Promise.resolve();
  private stopping: Promise<RecordingResult> | null = null;
  private sinkFailed = false;
  private recorderFailed = false;
  readonly startedAt: number;

  private constructor(options: {
    mixer: ConferenceAudioMixer;
    videoStream: MediaStream;
    extraStream: MediaStream | null;
    sink: RecordingSink;
    format: RecordingFormat;
    mimeType: string;
    mediaRecorder: MediaRecorder;
    startedAt: number;
    onAutoStop?: () => void;
  }) {
    this.mixer = options.mixer;
    this.videoStream = options.videoStream;
    this.extraStream = options.extraStream;
    this.sink = options.sink;
    this.format = options.format;
    this.mimeType = options.mimeType;
    this.mediaRecorder = options.mediaRecorder;
    this.onAutoStop = options.onAutoStop;
    this.startedAt = options.startedAt;
    this.stopped = new Promise<void>((resolve) => {
      this.mediaRecorder.addEventListener('stop', () => resolve(), { once: true });
    });
    void this.stopped.then(() => {
      if (!this.stopping) {
        this.recorderFailed = true;
        this.requestAutoStop();
      }
    });
  }

  static async start(input: LessonRecorderStart): Promise<LessonRecorder> {
    const mixer = input.mixer ?? new ConferenceAudioMixer();
    try {
      await mixer.resume();
      mixer.setPlayback(input.playbackTrack ?? null);
      mixer.sync(input.audioSources);
      const [video] = input.videoStream.getVideoTracks();
      if (!video || video.readyState === 'ended') {
        throw new Error('capture ended');
      }
      await waitForVideoFrames(video);
      const tracks: MediaStreamTrack[] = [video];
      if (mixer.isRunning) tracks.push(mixer.audioTrack);
      const recordingStream = new MediaStream(tracks);
      const mediaRecorder = createMediaRecorder(
        recordingStream,
        input.mimeType,
        input.videoBitsPerSecond,
      );
      const recorder = new LessonRecorder({
        mixer,
        videoStream: input.videoStream,
        extraStream: input.extraStream ?? null,
        sink: input.sink,
        format: input.format,
        mimeType: input.mimeType,
        mediaRecorder,
        startedAt: Date.now(),
        onAutoStop: input.onAutoStop,
      });
      recorder.attach();
      mediaRecorder.start(CHUNK_MS);
      return recorder;
    } catch (error) {
      await mixer.close().catch(() => undefined);
      input.videoStream.getTracks().forEach((track) => track.stop());
      input.extraStream?.getTracks().forEach((track) => track.stop());
      await input.sink.abort().catch(() => undefined);
      throw error;
    }
  }

  setAudioSources(sources: MixerAudioSource[]): void {
    if (this.stopping) return;
    this.mixer.sync(sources);
  }

  stop(): Promise<RecordingResult> {
    if (this.stopping) return this.stopping;
    this.stopping = this.finish();
    return this.stopping;
  }

  private attach(): void {
    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size === 0 || this.sinkFailed) return;
      this.writeQueue = this.writeQueue
        .then(() => {
          if (!this.sinkFailed) return this.sink.write(event.data);
        })
        .catch(() => {
          this.sinkFailed = true;
          this.requestAutoStop();
        });
    };

    const [video] = this.videoStream.getVideoTracks();
    video?.addEventListener('ended', () => {
      this.requestAutoStop();
    });

    this.mediaRecorder.onerror = () => {
      this.recorderFailed = true;
      this.requestAutoStop();
    };
  }

  private requestAutoStop(): void {
    if (this.stopping) return;
    this.onAutoStop?.();
    // A recorder with no host (or a host which just unmounted) still releases capture.
    if (!this.stopping) void this.stop().catch(() => undefined);
  }

  private async finish(): Promise<RecordingResult> {
    const durationMs = Math.max(0, Date.now() - this.startedAt);
    const durationSeconds = Math.round(durationMs / 1000);
    // stop сам отдаёт последний фрагмент. Даже при inactive он ещё может быть в очереди.
    try {
      if (this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
      await this.stopped;
    } catch {
      this.recorderFailed = true;
    }
    try {
      await this.writeQueue;
    } catch {
      this.sinkFailed = true;
    }

    try {
      const interrupted = this.sinkFailed || this.recorderFailed;
      if (interrupted && !this.sink.finalizePartial) {
        await this.sink.abort();
        throw new Error('sink_error');
      }
      const saved =
        interrupted && this.sink.finalizePartial
          ? await this.sink.finalizePartial(durationMs)
          : await this.sink.finalize(durationMs);
      return {
        ...saved,
        format: this.format,
        mimeType: this.mimeType,
        durationSeconds,
      };
    } finally {
      await this.mixer.close().catch(() => undefined);
      this.videoStream.getTracks().forEach((track) => track.stop());
      this.extraStream?.getTracks().forEach((track) => track.stop());
    }
  }
}

function createMediaRecorder(
  stream: MediaStream,
  mimeType: string,
  videoBitsPerSecond = VIDEO_BITS_PER_SECOND,
): MediaRecorder {
  const attempts: MediaRecorderOptions[] = [
    {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond,
      audioBitsPerSecond: AUDIO_BITS_PER_SECOND,
    },
    {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: Math.min(videoBitsPerSecond, 8_000_000),
      audioBitsPerSecond: 192_000,
    },
    mimeType ? { mimeType } : {},
  ];
  let lastError: unknown;
  for (const options of attempts) {
    try {
      return new MediaRecorder(stream, options);
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) throw lastError;
  return new MediaRecorder(stream);
}

function waitForVideoFrames(track: MediaStreamTrack): Promise<void> {
  if (track.readyState === 'ended') return Promise.reject(new Error('capture ended'));
  if (!track.muted) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      window.clearTimeout(timer);
      track.removeEventListener('unmute', onUnmute);
      track.removeEventListener('ended', onEnded);
      if (error) reject(error);
      else resolve();
    };
    const onUnmute = () => finish();
    const onEnded = () => finish(new Error('capture ended'));
    const timer = window.setTimeout(() => finish(), 2000);
    track.addEventListener('unmute', onUnmute);
    track.addEventListener('ended', onEnded);
  });
}
