import { applyWebmRemuxPlan, planWebmSeekable, type WebmRemuxPlan } from 'common.webm-seek';

type FixWebmDuration = {
  (blob: Blob, durationMs: number, options?: { logger?: false }): Promise<Blob>;
};

// Keep the old compatibility fallback bounded; it decodes the whole payload.
const MAX_LEGACY_REPAIR_BYTES = 64 * 1024 * 1024;

/** Prepare duration and keyframe cues without loading a long WebM into memory. */
export async function prepareWebmDownload(
  blob: Blob,
  durationMs: number,
): Promise<{ blob: Blob; plan?: WebmRemuxPlan }> {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || blob.size === 0) return { blob };
  if (blob.type && !blob.type.includes('webm')) return { blob };
  try {
    const plan = await planWebmSeekable(blob, durationMs);
    return plan ? { blob: applyWebmRemuxPlan(blob, plan), plan } : { blob };
  } catch {
    // Unrecognized, malformed, or unreadable input: never prevent saving the original.
  }
  if (blob.size > MAX_LEGACY_REPAIR_BYTES) return { blob };
  try {
    const mod = (await import('fix-webm-duration')) as { default: FixWebmDuration };
    return { blob: await mod.default(blob, durationMs, { logger: false }) };
  } catch {
    return { blob };
  }
}

export async function withWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  return (await prepareWebmDownload(blob, durationMs)).blob;
}
