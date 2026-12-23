export type MixerAudioSource = {
  id: string;
  track: MediaStreamTrack;
};

/**
 * Сводит несколько аудиотреков в один, не останавливая исходные.
 * Mute и замена устройства приходят сами: мы держим ссылку на живой трек LiveKit
 * и только отключаем узел графа, когда публикация исчезла.
 */
export class ConferenceAudioMixer {
  private readonly context: AudioContext;
  private readonly destination: MediaStreamAudioDestinationNode;
  private readonly nodes = new Map<
    string,
    { track: MediaStreamTrack; node: MediaStreamAudioSourceNode }
  >();
  private readonly shareNodes = new Map<
    string,
    { release: () => void; element: HTMLAudioElement | null }
  >();
  private readonly keepAlive: AudioScheduledSourceNode;
  private readonly keepAliveGain: GainNode;
  private playback: MediaStreamAudioSourceNode | null = null;

  constructor() {
    const scope = globalThis as typeof globalThis & {
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctx = scope.AudioContext || scope.webkitAudioContext;
    if (!Ctx) {
      throw new Error('AudioContext is not available');
    }
    this.context = new Ctx();
    this.destination = this.context.createMediaStreamDestination();
    this.keepAliveGain = this.context.createGain();
    this.keepAliveGain.gain.value = 0;
    this.keepAliveGain.connect(this.destination);
    const constant = this.context.createConstantSource?.bind(this.context);
    this.keepAlive = constant ? constant() : this.context.createOscillator();
    this.keepAlive.connect(this.keepAliveGain);
    this.keepAlive.start();
  }

  get isRunning(): boolean {
    return this.context.state === 'running';
  }

  get audioTrack(): MediaStreamTrack {
    const [track] = this.destination.stream.getAudioTracks();
    if (!track) throw new Error('Audio mixer has no destination track');
    return track;
  }

  async resume(): Promise<void> {
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }

  /**
   * Звук вкладки или компьютера: аудиофайлы, видео и всё, что играет у репетитора.
   * Исходный трек не останавливается.
   */
  setPlayback(track: MediaStreamTrack | null): void {
    this.playback?.disconnect();
    this.playback = null;
    if (!track || track.readyState === 'ended') return;
    const node = this.context.createMediaStreamSource(new MediaStream([track]));
    node.connect(this.destination);
    this.playback = node;
  }

  sync(sources: MixerAudioSource[]): void {
    // LiveKit может заменить MediaStreamTrack без смены SID публикации.
    const next = new Map(sources.map(({ id, track }) => [id, track]));
    for (const [id, input] of this.nodes) {
      if (next.get(id) === input.track && input.track.readyState !== 'ended') continue;
      input.node.disconnect();
      this.nodes.delete(id);
      const share = this.shareNodes.get(id);
      if (share) this.releaseShare(share);
      this.shareNodes.delete(id);
    }

    for (const source of sources) {
      if (this.nodes.has(source.id) || this.shareNodes.has(source.id)) continue;
      if (source.track.readyState === 'ended') continue;
      if (source.id.startsWith('share:') || source.id.startsWith('display:')) {
        this.attachScreenShare(source.id, source.track);
        continue;
      }
      const node = this.context.createMediaStreamSource(new MediaStream([source.track]));
      node.connect(this.destination);
      this.nodes.set(source.id, { track: source.track, node });
    }
  }

  /**
   * Звук getDisplayMedia в Chrome молчит в createMediaStreamSource.
   * Аудиоэлемент его отдаёт, а createMediaElementSource не выводит его в колонки.
   */
  private attachScreenShare(id: string, track: MediaStreamTrack): void {
    let sourceTrack = track;
    try {
      sourceTrack = track.clone();
    } catch {
      // Используем исходный трек только для чтения.
    }
    const stopClone = () => {
      if (sourceTrack !== track) sourceTrack.stop();
    };
    if (sourceTrack !== track) track.addEventListener('ended', stopClone, { once: true });
    const release = () => {
      if (sourceTrack !== track) track.removeEventListener('ended', stopClone);
      stopClone();
    };
    try {
      const stream = new MediaStream([sourceTrack]);
      const node = this.context.createMediaStreamSource(stream);
      node.connect(this.destination);
      this.nodes.set(id, { track, node });
      // Без потребителя Chrome может не отдавать звук захваченной вкладки.
      const element = typeof document === 'undefined' ? null : document.createElement('audio');
      this.shareNodes.set(id, { release, element });
      if (element) {
        element.muted = true;
        element.srcObject = stream;
        element.style.display = 'none';
        document.body?.append(element);
        void element.play().catch(() => undefined);
      }
    } catch (error) {
      this.nodes.get(id)?.node.disconnect();
      this.nodes.delete(id);
      this.shareNodes.delete(id);
      release();
      throw error;
    }
  }

  private releaseShare(share: { release: () => void; element: HTMLAudioElement | null }): void {
    share.release();
    if (!share.element) return;
    share.element.pause();
    share.element.srcObject = null;
    share.element.remove();
  }

  async close(): Promise<void> {
    for (const { node } of this.nodes.values()) node.disconnect();
    this.nodes.clear();
    for (const share of this.shareNodes.values()) this.releaseShare(share);
    this.shareNodes.clear();
    this.playback?.disconnect();
    this.playback = null;
    try {
      this.keepAlive.stop();
    } catch {
      // Уже остановлен вместе с контекстом.
    }
    this.keepAlive.disconnect();
    this.keepAliveGain.disconnect();
    const [destinationTrack] = this.destination.stream.getAudioTracks();
    destinationTrack?.stop();
    await this.context.close();
  }
}
