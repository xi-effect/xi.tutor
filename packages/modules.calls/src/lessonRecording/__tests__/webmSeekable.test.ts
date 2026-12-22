import { describe, expect, it } from 'vitest';
import {
  applyWebmRemuxPlan,
  makeWebmSeekable,
  planWebmSeekable,
  MAX_WEBM_HEADER_BYTES,
} from 'common.webm-seek';

const bytes = (...contents: number[]) => new Uint8Array(contents);
const encode = (value: number) => {
  const values = [];
  do {
    values.unshift(value % 256);
    value = Math.floor(value / 256);
  } while (value > 0);
  return new Uint8Array(values);
};
const sizeField = (size: number) => {
  const width = [1, 2, 3, 4].find((candidate) => size < 2 ** (7 * candidate) - 1);
  if (!width) throw new Error('test fixture too large');
  const field = encode(size + 2 ** (7 * width));
  expect(field.byteLength).toBe(width);
  return field;
};
const unknown = bytes(0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff);
const item = (id: number, parts: BlobPart[], indefinite = false) => {
  const payload = new Blob(parts);
  return new Blob([encode(id), indefinite ? unknown : sizeField(payload.size), payload]);
};
const uint = (id: number, number: number) => item(id, [encode(number)]);
const empty = new Uint8Array(0);
const EBML = item(0x1a45dfa3, [item(0x4282, ['webm'])]);
const info = item(0x1549a966, [uint(0x2ad7b1, 1_000_000)]);
const tracks = item(0x1654ae6b, [
  item(0xae, [uint(0xd7, 1), uint(0x83, 1)]),
  item(0xae, [uint(0xd7, 2), uint(0x83, 2)]),
]);
const media = (timestamp: number, payload: BlobPart = empty, indefinite = false) =>
  item(
    0x1f43b675,
    [
      uint(0xe7, timestamp),
      item(0xa3, [bytes(0x82, 0x00, 0x00, 0x80, 0x88)]), // sound comes first
      item(0xa3, [bytes(0x81, 0x00, 0x10, 0x80, 0x01), payload]), // keyframe at time+16
      item(0xa3, [bytes(0x81, 0x00, 0x30, 0x00, 0x01)]),
    ],
    indefinite,
  );
const document = (parts: BlobPart[]) =>
  new Blob([EBML, item(0x18538067, parts, true)], { type: 'video/webm' });

function readVint(input: Uint8Array, offset: number, id = false) {
  const width = Math.clz32(input[offset]) - 23;
  let value = id ? input[offset] : input[offset] & (255 >> width);
  for (let i = 1; i < width; i++) value = value * 256 + input[offset + i];
  if (!id && value === 2 ** (width * 7) - 1) return { width, value: -1 };
  return { width, value };
}
function readEl(input: Uint8Array, offset: number) {
  const id = readVint(input, offset, true);
  const size = readVint(input, offset + id.width);
  const data = offset + id.width + size.width;
  return { id: id.value, data, end: size.value === -1 ? input.length : data + size.value };
}
function list(input: Uint8Array, start: number, end: number) {
  const items = [];
  for (let offset = start; offset < end;) {
    const element = readEl(input, offset);
    items.push(element);
    offset = element.end;
  }
  return items;
}
function asNumber(input: Uint8Array, el: ReturnType<typeof readEl>) {
  return input.slice(el.data, el.end).reduce((value, byte) => value * 256 + byte, 0);
}

describe('bounded WebM metadata remux', () => {
  it('creates valid duration, seek positions, and sparse video keyframe cues for unknown clusters', async () => {
    const payload = bytes(0x1f, 0x43, 0xb6, 0x75, 0xff); // an embedded marker isn't a Cluster boundary
    const raw = document([info, tracks, media(0, payload, true), media(2000, payload, true)]);
    const fixed = await makeWebmSeekable(raw, 2500);
    expect(fixed).toBeInstanceOf(Blob);
    expect(fixed).not.toBe(raw);
    const input = new Uint8Array(await fixed!.arrayBuffer());
    const segment = readEl(input, readEl(input, 0).end);
    const [seek, metadata, video, cues, firstCluster] = list(input, segment.data, segment.end);
    expect([seek.id, metadata.id, video.id, cues.id, firstCluster.id]).toEqual([
      0x114d9b74, 0x1549a966, 0x1654ae6b, 0x1c53bb6b, 0x1f43b675,
    ]);
    const duration = list(input, metadata.data, metadata.end).find((field) => field.id === 0x4489)!;
    expect(new DataView(input.buffer).getFloat64(duration.data)).toBe(2500);
    expect(
      list(input, seek.data, seek.end).map((entry) => {
        const [, pos] = list(input, entry.data, entry.end);
        return readEl(input, segment.data + asNumber(input, pos)).id;
      }),
    ).toEqual([metadata.id, video.id, cues.id]);
    expect(
      list(input, cues.data, cues.end).map((entry) => {
        const [time, positions] = list(input, entry.data, entry.end);
        const [track, clusterOffset, relativeOffset] = list(input, positions.data, positions.end);
        const cluster = readEl(input, segment.data + asNumber(input, clusterOffset));
        const block = readEl(input, cluster.data + asNumber(input, relativeOffset));
        expect(cluster.id).toBe(0x1f43b675);
        expect(block.id).toBe(0xa3);
        expect(input[block.data]).toBe(0x81);
        expect(asNumber(input, track)).toBe(1);
        return asNumber(input, time);
      }),
    ).toEqual([16, 2016]);
  });

  it('does not materialize the whole media even when bigger than the old 64 MiB limit', async () => {
    const chunk = new Blob([new Uint8Array(1024 * 1024)]);
    const payload = new Blob(Array.from({ length: 17 }, () => chunk));
    const raw = document([
      info,
      tracks,
      ...Array.from({ length: 4 }, (_, n) => media(n * 2000, payload)),
    ]);
    const readSizes: number[] = [];
    const read = Blob.prototype.arrayBuffer;
    // Probe only reads during the remux; the output is intentionally not converted.
    Blob.prototype.arrayBuffer = function () {
      readSizes.push(this.size);
      return read.call(this);
    };
    try {
      const fixed = await makeWebmSeekable(raw, 8500);
      expect(raw.size).toBeGreaterThan(64 * 1024 * 1024);
      expect(fixed?.size).toBeGreaterThan(raw.size);
    } finally {
      Blob.prototype.arrayBuffer = read;
    }
    expect(Math.max(...readSizes)).toBeLessThanOrEqual(64 * 1024);
    expect(readSizes.reduce((sum, length) => sum + length, 0)).toBeLessThan(1024 * 1024);
  });

  it('plans with a random-access reader and reconstructs independently without further reads', async () => {
    const raw = document([info, tracks, media(0), media(2000)]);
    const readSizes: number[] = [];
    const reader = {
      size: raw.size,
      slice: (start: number, end: number) => ({
        arrayBuffer: async () => {
          expect(end).toBeLessThanOrEqual(raw.size);
          readSizes.push(end - start);
          return raw.slice(start, end).arrayBuffer();
        },
      }),
    };
    const plan = await planWebmSeekable(reader, 2500);
    expect(plan).toMatchObject({ version: 1, rawSize: raw.size });
    expect(plan!.mediaOffset).toBeGreaterThan(0);
    expect(plan!.header.byteLength).toBeLessThan(MAX_WEBM_HEADER_BYTES);
    const reads = readSizes.length;
    expect(reads).toBeGreaterThan(0);
    const rebuilt = applyWebmRemuxPlan(raw, plan!);
    expect(readSizes.length).toBe(reads);
    expect(await rebuilt.arrayBuffer()).toEqual(
      await (await makeWebmSeekable(raw, 2500))!.arrayBuffer(),
    );
    expect(() => applyWebmRemuxPlan(raw.slice(0, raw.size - 1), plan!)).toThrow();
  });

  it('leaves an existing indexed file alone instead of shifting its offsets', async () => {
    const raw = document([item(0x114d9b74, []), info, tracks, item(0x1c53bb6b, []), media(0)]);
    expect(await makeWebmSeekable(raw, 1000)).toBe(raw);
  });

  it('rejects a truncated header and unsupported indefinite-size leaves', async () => {
    const truncated = document([info, tracks, media(0), bytes(0x1f, 0x43)]);
    const invalidBlock = item(0x1f43b675, [uint(0xe7, 0), item(0xa3, [bytes(0x81)], true)], true);
    await expect(makeWebmSeekable(truncated, 1000)).rejects.toThrow();
    await expect(makeWebmSeekable(document([info, tracks, invalidBlock]), 1000)).rejects.toThrow();
  });
});
