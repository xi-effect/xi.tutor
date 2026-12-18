import { createRoot } from 'react-dom/client';
import i18n from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { Toaster } from 'sonner';
import { BrowserRecordingDownloads } from '../../../../packages/modules.calls/src/lessonRecording/BrowserRecordingDownloads';
import { useBrowserRecordingDownloads } from '../../../../packages/modules.calls/src/lessonRecording/RecordingReadyToast';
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
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
  const chunks: Blob[] = [];
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  const stopped = new Promise<void>((resolve) => {
    recorder.addEventListener('stop', () => resolve(), { once: true });
  });
  const start = performance.now();
  const paint = () => {
    const frame = Math.floor((performance.now() - start) / 40);
    context.fillStyle = frame % 2 ? '#032' : '#bbb';
    context.fillRect(0, 0, canvas.width, canvas.height);
  };
  paint();
  recorder.start(250);
  const timer = window.setInterval(paint, 40);
  await new Promise<void>((resolve) => window.setTimeout(resolve, 2200));
  const durationMs = performance.now() - start;
  recorder.stop();
  await stopped;
  window.clearInterval(timer);
  stream.getTracks().forEach((track) => track.stop());
  return { data: new Blob(chunks, { type: 'video/webm' }), durationMs };
}

function RecordingHarness() {
  const { files, download, restoring, showReady } = useBrowserRecordingDownloads(owner);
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
  const simulatedCall = params.has('call');
  return (
    <>
      <main
        id="recording-test-host"
        style={simulatedCall ? { transform: 'translateZ(0)', paddingTop: 80 } : undefined}
      >
        {simulatedCall && (
          <>
            <div
              aria-hidden
              style={{
                position: 'fixed',
                inset: '0 0 auto',
                height: 70,
                zIndex: 210,
                background: '#167',
              }}
            />
            <button
              type="button"
              onClick={(event) => void event.currentTarget.closest('main')?.requestFullscreen()}
            >
              Fullscreen call
            </button>
          </>
        )}
        <button type="button" disabled={restoring} onClick={() => void finish()}>
          Finish recording
        </button>
        <button type="button" disabled={restoring} onClick={() => void finish(true)}>
          Finish playable video
        </button>
        <BrowserRecordingDownloads files={files} download={download} />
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
