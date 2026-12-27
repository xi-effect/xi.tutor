import { MAX_WEBM_HEADER_BYTES, type WebmRemuxPlan } from 'common.webm-seek';

const MAGIC = 0x58574958; // XWIX
const VERSION = 1;
const CHECKSUM_OFFSET = 24;
const PREFIX_BYTES = 28;
export const MAX_WEBM_INDEX_FILE_BYTES = PREFIX_BYTES + MAX_WEBM_HEADER_BYTES;

function checksum(bytes: Uint8Array): number {
  // CRC-32 catches accidental sidecar corruption even if its length has not changed.
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    if (i >= CHECKSUM_OFFSET && i < PREFIX_BYTES) continue;
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function encodeWebmRemuxSidecar(plan: WebmRemuxPlan): Blob {
  const size = PREFIX_BYTES + plan.header.byteLength;
  if (size <= PREFIX_BYTES || size > MAX_WEBM_INDEX_FILE_BYTES) {
    throw new Error('Unsupported WebM index size');
  }
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC);
  view.setUint32(4, VERSION);
  view.setBigUint64(8, BigInt(plan.rawSize));
  view.setBigUint64(16, BigInt(plan.mediaOffset));
  bytes.set(plan.header, PREFIX_BYTES);
  view.setUint32(CHECKSUM_OFFSET, checksum(bytes));
  return new Blob([bytes]);
}

export async function decodeWebmRemuxSidecar(
  file: Blob,
  rawSize: number,
): Promise<WebmRemuxPlan | null> {
  if (file.size <= PREFIX_BYTES || file.size > MAX_WEBM_INDEX_FILE_BYTES) return null;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (
    bytes.byteLength !== file.size ||
    view.getUint32(0) !== MAGIC ||
    view.getUint32(4) !== VERSION ||
    view.getBigUint64(8) !== BigInt(rawSize) ||
    view.getUint32(CHECKSUM_OFFSET) !== checksum(bytes)
  ) {
    return null;
  }
  const mediaOffset = Number(view.getBigUint64(16));
  if (!Number.isSafeInteger(mediaOffset) || mediaOffset <= 0 || mediaOffset >= rawSize) return null;
  return { version: 1, rawSize, mediaOffset, header: bytes.subarray(PREFIX_BYTES) };
}
