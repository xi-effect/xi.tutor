import { useEffect, useMemo, useRef, useState } from 'react';
import i18n from 'i18next';
import { useYjsContext } from '../../../providers/YjsContext';
import { reportBoardProblem } from '../../../utils/boardProblem';
import { audioErrorStatus, createAudioLoader, shouldReportAudioError } from './audioLoader';
import { useRetainedBlobUrl } from '../../../utils/useRetainedBlobUrl';
import {
  audioWaveformCache,
  PLACEHOLDER_WAVEFORM,
  shouldUsePlaceholderWaveform,
} from '../audioWaveformCache';
import type { AudioShape } from '../AudioShape';
import { toPlayableAudioUrl } from '../utils/playableAudioMime';

export type AudioLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

function waitForIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => resolve(), { timeout: 800 });
      return;
    }
    setTimeout(resolve, 200);
  });
}

export function useAudioLoad(shape: AudioShape, shouldLoad: boolean) {
  const { token, provider } = useYjsContext();
  const { src, fileName } = shape.props;

  const ydocId = provider.configuration.name;
  const loader = useMemo(() => createAudioLoader(src, ydocId), [src, ydocId]);
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    loader.retry();
    setAttempt((n) => n + 1);
  };

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [status, setStatus] = useState<AudioLoadStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const loadedKeyRef = useRef<string | null>(null);
  const extraUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!shouldLoad || !src || !token) return;

    const key = `${src}::${token}::${fileName}`;
    if (loadedKeyRef.current === key) return;

    loadedKeyRef.current = null;
    let cancelled = false;
    setStatus('loading');
    setError(null);

    (async () => {
      try {
        const url = await loader.load(token, () => cancelled);
        if (!url || cancelled) return;

        const playable = await toPlayableAudioUrl(url, fileName || '');
        if (cancelled) {
          if (playable !== url) URL.revokeObjectURL(playable);
          return;
        }

        const previousExtra = extraUrlRef.current;
        extraUrlRef.current = playable !== url ? playable : null;
        setBlobUrl(playable);
        if (previousExtra && previousExtra !== playable) {
          // Эффект плеера отпускает старый src после рендера. Раньше revoke обрывал звук.
          setTimeout(() => URL.revokeObjectURL(previousExtra), 0);
        }
        setWaveform(PLACEHOLDER_WAVEFORM);
        loadedKeyRef.current = key;
        setStatus('ready');

        if (shouldUsePlaceholderWaveform()) return;

        await waitForIdle();
        if (cancelled) return;

        const waveformData = await audioWaveformCache.get(url);
        if (!cancelled) setWaveform(waveformData);
      } catch (err) {
        if (cancelled) return;
        const httpStatus = audioErrorStatus(err);
        if (shouldReportAudioError(err))
          reportBoardProblem('audio-load', err, {
            shapeId: shape.id,
            httpStatus: httpStatus ?? null,
          });
        loadedKeyRef.current = null;
        setError(
          i18n.t(httpStatus === 403 ? 'audio.accessDenied' : 'audio.loadError', { ns: 'board' }),
        );
        setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [shouldLoad, src, token, fileName, shape.id, loader, attempt]);

  useRetainedBlobUrl(blobUrl);

  return { blobUrl, waveform, status, error, retry };
}
