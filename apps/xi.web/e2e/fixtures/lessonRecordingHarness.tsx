import { createRoot } from 'react-dom/client';
import i18n from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { Toaster } from 'sonner';
import '../../src/index.css';
import { useBrowserRecordingDownloads } from '../../../../packages/modules.calls/src/lessonRecording/RecordingReadyToast';
import { LessonRecorder } from '../../../../packages/modules.calls/src/lessonRecording/LessonRecorder';
import { createBrowserRecordingSink } from '../../../../packages/modules.calls/src/lessonRecording/sinks';
import lessonRecording from '../../../../packages/modules.calls/src/lessonRecording/locales/en.json';

const params = new URLSearchParams(location.search);
const owner = params.get('owner') ?? '1001';

async function makeVideoSample(): Promise<{ data: Blob; durationMs: number }> {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 96;
  const context = canvas.getContext('2d')!;
  const stream = canvas.captureStream(15);
  const audio = new AudioContext();
  await audio.resume();
  const microphone = (hz: number) => {
    const source = audio.createOscillator();
    source.frequency.value = hz;
    const destination = audio.createMediaStreamDestination();
    source.connect(destination);
    source.start();
    return destination.stream.getAudioTracks()[0];
  };
  const first = microphone(440);
  const chunks: Blob[] = [];
  const recorder = await LessonRecorder.start({
    videoStream: stream,
    mimeType: 'video/webm;codecs=vp8,opus',
    format: 'webm',
    audioSources: [{ id: 'mic', track: first }],
    sink: {
      async write(blob) {
        chunks.push(blob);
      },
      async abort() {},
      async finalize() {
        return { filename: 'lesson.webm', sizeBytes: new Blob(chunks).size };
      },
    },
  });
  const start = performance.now();
  const paint = () => {
    const frame = Math.floor((performance.now() - start) / 40);
    context.fillStyle = frame % 2 ? '#032' : '#bbb';
    context.fillRect(0, 0, canvas.width, canvas.height);
  };
  paint();

  const timer = window.setInterval(paint, 40);
  await new Promise<void>((resolve) => window.setTimeout(resolve, 1100));
  const second = microphone(880);
  first.stop();
  recorder.setAudioSources([{ id: 'mic', track: second }]);
  await new Promise<void>((resolve) => window.setTimeout(resolve, 1100));
  const durationMs = performance.now() - start;
  await recorder.stop();
  second.stop();
  await audio.close();
  window.clearInterval(timer);
  stream.getTracks().forEach((track) => track.stop());
  return { data: new Blob(chunks, { type: 'video/webm' }), durationMs };
}

export function RecordingHarness() {
  const { showReady } = useBrowserRecordingDownloads(owner);
  const finish = async (realMedia = false) => {
    let durationMs = 0;
    const sink = await createBrowserRecordingSink('lesson.webm', owner);
    if (realMedia) {
      const sample = await makeVideoSample();
      await sink.write(sample.data);
      durationMs = sample.durationMs;
    } else if (params.get('large') === '1') {
      durationMs = 120_000;
      const mebibyte = new Blob([new Uint8Array(1024 * 1024)], { type: 'video/webm' });
      for (let i = 0; i < 65; i++) await sink.write(mebibyte);
    } else {
      try {
        await sink.write(new Blob(['synthetic test recording'], { type: 'video/webm' }));
      } catch (error) {
        if (!params.has('quota') || !sink.finalizePartial) throw error;
        const partial = await sink.finalizePartial(durationMs);
        if (!partial.download) throw new Error('Missing partial download');
        showReady(partial.download);
        return;
      }
    }
    const result = await sink.finalize(durationMs);
    if (!result.download) throw new Error('Missing download');
    showReady(result.download);
  };
  return (
    <>
      <main id="recording-test-host">
        <button type="button" onClick={() => void finish()}>
          Finish recording
        </button>
        <button type="button" onClick={() => void finish(true)}>
          Finish playable video
        </button>
      </main>
      <Toaster />
    </>
  );
}

void i18n.init({ lng: 'en', resources: { en: { lessonRecording } } }).then(() =>
  createRoot(document.getElementById('root')!).render(
    <I18nextProvider i18n={i18n}>
      <RecordingHarness />
    </I18nextProvider>,
  ),
);
