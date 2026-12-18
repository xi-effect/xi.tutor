// EBML unknown sizes follow RFC 8794 §6.2. Matroska cue positions are relative
// to the Segment and (for CueRelativePosition) to the Cluster payload.
const ID = {
  EBML: 0x1a45dfa3,
  DocType: 0x4282,
  DocTypeVersion: 0x4287,
  MaxSizeLength: 0x42f3,
  Segment: 0x18538067,
  SeekHead: 0x114d9b74,
  Seek: 0x4dbb,
  SeekId: 0x53ab,
  SeekPosition: 0x53ac,
  Info: 0x1549a966,
  TimestampScale: 0x2ad7b1,
  Duration: 0x4489,
  Tracks: 0x1654ae6b,
  TrackEntry: 0xae,
  TrackNumber: 0xd7,
  TrackType: 0x83,
  Cluster: 0x1f43b675,
  Timestamp: 0xe7,
  Position: 0xa7,
  SimpleBlock: 0xa3,
  BlockGroup: 0xa0,
  Block: 0xa1,
  ReferenceBlock: 0xfb,
  CodecState: 0xa4,
  Cues: 0x1c53bb6b,
  Tags: 0x1254c367,
  CuePoint: 0xbb,
  CueTime: 0xb3,
  CueTrackPositions: 0xb7,
  CueTrack: 0xf7,
  CueClusterPosition: 0xf1,
  CueRelativePosition: 0xf0,
  Void: 0xec,
  Crc: 0xbf,
};

const WINDOW_BYTES = 64 * 1024;
const MAX_METADATA = 256 * 1024;
const MAX_ELEMENTS = 4_000_000;
const MAX_CUES = 12_000;
export const MAX_WEBM_HEADER_BYTES = 2 * 1024 * 1024;

export type WebmReadable = {
  size: number;
  slice(start: number, end: number): { arrayBuffer(): Promise<ArrayBuffer> };
};

/** Header + index replaces [0, mediaOffset); all original media bytes stay immutable. */
export type WebmRemuxPlan = {
  version: 1;
  rawSize: number;
  mediaOffset: number;
  header: Uint8Array<ArrayBuffer>;
};
const SEGMENT_CHILDREN: ReadonlySet<number> = new Set([
  ID.SeekHead,
  ID.Info,
  ID.Tracks,
  ID.Cluster,
  ID.Cues,
  ID.Tags,
  0x1043a770, // Chapters
  0x1941a469, // Attachments
]);

type Element = { id: number; offset: number; data: number; end: number | null };
type Cue = { time: number; cluster: number; relative: number };

function invalid(): never {
  throw new Error('Unsupported or invalid WebM structure');
}

function vint(bytes: Uint8Array, start: number, keepMarker = false) {
  const first = bytes[start];
  if (!first) return invalid();
  const length = Math.clz32(first) - 23;
  if (length > (keepMarker ? 4 : 8) || start + length > bytes.length) return invalid();
  const mask = 0xff >> length;
  if (!keepMarker && (first & mask) === mask) {
    let unknown = true;
    for (let i = 1; i < length; i++) unknown &&= bytes[start + i] === 255;
    if (unknown) return { length, value: null };
  }
  let value = keepMarker ? first : first & mask;
  for (let i = 1; i < length; i++) value = value * 256 + bytes[start + i];
  if (!Number.isSafeInteger(value)) return invalid();
  return { length, value };
}

class Reader {
  private cache = new Uint8Array(0);
  private start = 0;
  private elements = 0;

  private readonly file: WebmReadable;

  constructor(file: WebmReadable) {
    this.file = file;
  }

  async bytes(offset: number, length: number): Promise<Uint8Array> {
    if (offset < 0 || offset + length > this.file.size || length > WINDOW_BYTES) return invalid();
    if (offset < this.start || offset + length > this.start + this.cache.length) {
      this.cache = new Uint8Array(
        await this.file
          .slice(offset, Math.min(this.file.size, offset + WINDOW_BYTES))
          .arrayBuffer(),
      );
      this.start = offset;
      if (this.cache.length < length) return invalid();
    }
    return this.cache.subarray(offset - this.start, offset - this.start + length);
  }

  async copy(start: number, end: number): Promise<Uint8Array<ArrayBuffer>> {
    if (end < start || end - start > MAX_METADATA) return invalid();
    const result = new Uint8Array(end - start);
    for (let offset = start; offset < end; offset += WINDOW_BYTES) {
      result.set(await this.bytes(offset, Math.min(WINDOW_BYTES, end - offset)), offset - start);
    }
    return result;
  }

  async header(offset: number, limit: number): Promise<Element> {
    if (++this.elements > MAX_ELEMENTS || offset >= limit) return invalid();
    const bytes = await this.bytes(offset, Math.min(12, limit - offset));
    const id = vint(bytes, 0, true);
    const size = vint(bytes, id.length);
    const data = offset + id.length + size.length;
    const end = size.value === null ? null : data + size.value;
    if (id.value === null || (end !== null && (!Number.isSafeInteger(end) || end > limit))) {
      return invalid();
    }
    return { id: id.value, offset, data, end };
  }

  async uint(element: Element): Promise<number> {
    const length = finiteEnd(element) - element.data;
    if (length > 8) return invalid();
    let value = 0;
    for (const byte of await this.bytes(element.data, length)) value = value * 256 + byte;
    if (!Number.isSafeInteger(value)) return invalid();
    return value;
  }
}

function finiteEnd(element: Element): number {
  return element.end ?? invalid();
}

async function* children(reader: Reader, parent: Element) {
  const end = finiteEnd(parent);
  for (let offset = parent.data; offset < end;) {
    const element = await reader.header(offset, end);
    offset = finiteEnd(element);
    yield element;
  }
}

function packUInt(value: number, width?: number): Uint8Array<ArrayBuffer> {
  if (!Number.isSafeInteger(value) || value < 0) return invalid();
  const bytes = [];
  do {
    bytes.unshift(value % 256);
    value = Math.floor(value / 256);
  } while (value > 0);
  if (width && bytes.length > width) return invalid();
  while (width && width > bytes.length) bytes.unshift(0);
  return new Uint8Array(bytes);
}

function packSize(value: number, maxWidth = 8): Uint8Array<ArrayBuffer> {
  for (let width = 1; width <= maxWidth; width++) {
    if (value >= 2 ** (7 * width) - 1) continue; // all ones is reserved for unknown size
    const bytes = packUInt(value, width);
    bytes[0] |= 1 << (8 - width);
    return bytes;
  }
  return invalid();
}

function packUnknownSize(width: number): Uint8Array<ArrayBuffer> {
  const size = new Uint8Array(width).fill(255);
  size[0] = 0xff >> (width - 1);
  return size;
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.byteLength, 0));
  let index = 0;
  for (const part of parts) {
    result.set(part, index);
    index += part.byteLength;
  }
  return result;
}

const element = (id: number, data: Uint8Array): Uint8Array<ArrayBuffer> =>
  concat([packUInt(id), packSize(data.byteLength), data]);
const uintElement = (id: number, value: number, width?: number) =>
  element(id, packUInt(value, width));
const master = (id: number, parts: Uint8Array[]) => element(id, concat(parts));

async function readTrack(reader: Reader, tracks: Element) {
  let audio: number | undefined;
  let video: number | undefined;
  for await (const entry of children(reader, tracks)) {
    if (entry.id !== ID.TrackEntry) continue;
    let number: number | undefined;
    let type: number | undefined;
    for await (const field of children(reader, entry)) {
      if (field.id === ID.TrackNumber) number = await reader.uint(field);
      if (field.id === ID.TrackType) type = await reader.uint(field);
    }
    if (!number) return invalid();
    if (type === 1) video ??= number;
    if (type === 2) audio ??= number;
  }
  return video ?? audio ?? invalid();
}

async function readBlock(reader: Reader, block: Element) {
  const bytes = await reader.bytes(block.data, Math.min(11, finiteEnd(block) - block.data));
  const track = vint(bytes, 0);
  if (!track.value || bytes.length < track.length + 4) return invalid();
  const time = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt16(
    track.length,
  );
  return { track: track.value, time, key: (bytes[track.length + 2] & 0x80) !== 0 };
}

async function readGroup(reader: Reader, group: Element) {
  let block: Awaited<ReturnType<typeof readBlock>> | undefined;
  let dependent = false;
  for await (const el of children(reader, group)) {
    if (el.id === ID.Block) block = await readBlock(reader, el);
    if (el.id === ID.ReferenceBlock) dependent = true;
    if (el.id === ID.CodecState) return invalid();
  }
  return block ? { ...block, key: !dependent } : invalid();
}

function cueBytes(cues: Cue[], track: number, shift: number) {
  return master(
    ID.Cues,
    cues.map(({ time, cluster, relative }) =>
      master(ID.CuePoint, [
        uintElement(ID.CueTime, time),
        master(ID.CueTrackPositions, [
          uintElement(ID.CueTrack, track),
          uintElement(ID.CueClusterPosition, cluster + shift, 8),
          uintElement(ID.CueRelativePosition, relative),
        ]),
      ]),
    ),
  );
}

function seekBytes(entries: [number, number][]) {
  return master(
    ID.SeekHead,
    entries.map(([id, offset]) =>
      master(ID.Seek, [element(ID.SeekId, packUInt(id)), uintElement(ID.SeekPosition, offset, 8)]),
    ),
  );
}

/**
 * Remux the unindexed single-Segment profile produced by MediaRecorder: keep
 * encoded media as a slice and prepend only metadata. Fall back untouched on
 * structures with existing offsets or metadata this focused writer cannot
 * safely relocate. Reads are bounded to one window; encoded frames are never decoded.
 */
export async function planWebmSeekable(
  blob: WebmReadable,
  durationMs: number,
): Promise<WebmRemuxPlan | null> {
  const reader = new Reader(blob);
  const ebml = await reader.header(0, blob.size);
  if (ebml.id !== ID.EBML || finiteEnd(ebml) > MAX_METADATA) return invalid();
  let webm = false;
  let maxSizeLength = 8;
  let docTypeVersion = 4;
  const ebmlParts: Uint8Array[] = [];
  for await (const header of children(reader, ebml)) {
    if (header.id === ID.DocType && finiteEnd(header) - header.data === 4) {
      webm = new TextDecoder().decode(await reader.bytes(header.data, 4)) === 'webm';
    }
    if (header.id === ID.MaxSizeLength) maxSizeLength = await reader.uint(header);
    if (header.id === ID.DocTypeVersion) {
      // CueRelativePosition is defined from Matroska DocTypeVersion 4.
      docTypeVersion = Math.max(4, await reader.uint(header));
    } else if (header.id !== ID.Crc) {
      ebmlParts.push(await reader.copy(header.offset, finiteEnd(header)));
    }
  }
  if (!webm || maxSizeLength < 1 || maxSizeLength > 8) return invalid();
  const segment = await reader.header(finiteEnd(ebml), blob.size);
  if (segment.id !== ID.Segment || (segment.end !== null && segment.end !== blob.size)) {
    return invalid();
  }

  let firstCluster = 0;
  let unknownClusterSize = false;
  let info: Element | undefined;
  let tracks: Element | undefined;
  let tags: Element | undefined;
  let track = 0;
  let scale = 1_000_000;
  const infoParts: Uint8Array[] = [];
  const cues: Cue[] = [];
  let previousCue = -Infinity;
  let lastTime = -1;
  let frameInterval = 0;
  const headerLimit = segment.data + MAX_METADATA;

  for (let offset = segment.data; offset < blob.size;) {
    const top = await reader.header(offset, blob.size);
    if (!firstCluster && offset > headerLimit) return invalid();
    if (top.id === ID.Cues || (top.id === ID.SeekHead && firstCluster)) {
      // Preserve a previously indexed, finite file as-is. Index positions must not be shifted.
      return null;
    }
    if (top.id === ID.Info && !info && !firstCluster) {
      if (finiteEnd(top) > headerLimit) return invalid();
      info = top;
      for await (const field of children(reader, top)) {
        if (field.id === ID.TimestampScale) scale = await reader.uint(field);
        if (field.id !== ID.Duration && field.id !== ID.Crc) {
          infoParts.push(await reader.copy(field.offset, finiteEnd(field)));
        }
      }
      if (!scale) return invalid();
    } else if (top.id === ID.Tracks && !tracks && !firstCluster) {
      if (finiteEnd(top) > headerLimit) return invalid();
      tracks = top;
      track = await readTrack(reader, top);
    } else if (top.id === ID.Tags && !tags && !firstCluster) {
      if (finiteEnd(top) > headerLimit) return invalid();
      tags = top;
    } else if (top.id === ID.Cluster && info && tracks) {
      firstCluster ||= top.offset;
      unknownClusterSize ||= top.end === null;
      const limit = top.end ?? blob.size;
      let timestamp: number | undefined;
      let pos = top.data;
      while (pos < limit) {
        const child = await reader.header(pos, limit);
        if (top.end === null && SEGMENT_CHILDREN.has(child.id)) break;
        pos = finiteEnd(child);
        if (child.id === ID.Timestamp) {
          timestamp = await reader.uint(child);
        } else if (child.id === ID.Position) {
          // A legacy Cluster Position stores an absolute Segment offset.
          return invalid();
        } else if (child.id === ID.SimpleBlock || child.id === ID.BlockGroup) {
          if (timestamp === undefined) return invalid();
          const block =
            child.id === ID.SimpleBlock
              ? await readBlock(reader, child)
              : await readGroup(reader, child);
          if (block.track !== track) continue;
          const time = timestamp + block.time;
          if (!Number.isSafeInteger(time)) return invalid();
          if (time > lastTime) {
            if (lastTime >= 0) frameInterval = time - lastTime;
            lastTime = time;
          }
          if (
            time >= 0 &&
            block.key &&
            time - previousCue >= 1e9 / scale &&
            cues.length < MAX_CUES
          ) {
            cues.push({
              time,
              cluster: top.offset - firstCluster,
              relative: child.offset - top.data,
            });
            previousCue = time;
          }
        }
      }
      if (timestamp === undefined) return invalid();
      offset = pos;
      continue;
    } else if (top.id !== ID.Void && top.id !== ID.SeekHead) {
      return invalid();
    }
    offset = finiteEnd(top);
  }

  if (!info || !tracks || !firstCluster || !cues.length || lastTime < 0) return invalid();
  const duration = Math.max(durationMs * (1e6 / scale), lastTime + frameInterval);
  if (!Number.isFinite(duration)) return invalid();
  const durationBytes = new Uint8Array(8);
  new DataView(durationBytes.buffer).setFloat64(0, duration);
  infoParts.push(element(ID.Duration, durationBytes));
  const infoPayload = concat(infoParts);
  const rewrittenInfo = concat([
    packUInt(ID.Info),
    packSize(infoPayload.byteLength, maxSizeLength),
    infoPayload,
  ]);
  const trackPart = await reader.copy(tracks.offset, finiteEnd(tracks));
  const tagsPart = tags ? await reader.copy(tags.offset, finiteEnd(tags)) : new Uint8Array();
  const positions: [number, number][] = [
    [ID.Info, 0],
    [ID.Tracks, 0],
    [ID.Cues, 0],
  ];
  if (tags) positions.push([ID.Tags, 0]);
  const infoOffset = seekBytes(positions).byteLength;
  const trackOffset = infoOffset + rewrittenInfo.byteLength;
  const tagsOffset = trackOffset + trackPart.byteLength;
  const cueOffset = tagsOffset + tagsPart.byteLength;
  // Fixed-width position fields let us compute both lengths before resolving offsets.
  positions[0][1] = infoOffset;
  positions[1][1] = trackOffset;
  positions[2][1] = cueOffset;
  if (tags) positions[3][1] = tagsOffset;
  const seeks = seekBytes(positions);
  const cueLength = cueBytes(cues, track, 0).byteLength;
  const index = cueBytes(cues, track, cueOffset + cueLength);
  const dataLength = cueOffset + index.byteLength + blob.size - firstCluster;
  ebmlParts.push(uintElement(ID.DocTypeVersion, docTypeVersion));
  const ebmlPayload = concat(ebmlParts);
  const header = concat([
    packUInt(ID.EBML),
    packSize(ebmlPayload.byteLength),
    ebmlPayload,
    packUInt(ID.Segment),
    unknownClusterSize ? packUnknownSize(maxSizeLength) : packSize(dataLength, maxSizeLength),
    seeks,
    rewrittenInfo,
    trackPart,
    tagsPart,
    index,
  ]);
  if (header.byteLength > MAX_WEBM_HEADER_BYTES) return invalid();
  return { version: 1, rawSize: blob.size, mediaOffset: firstCluster, header };
}

export function applyWebmRemuxPlan(blob: Blob, plan: WebmRemuxPlan): Blob {
  if (
    plan.version !== 1 ||
    plan.rawSize !== blob.size ||
    !Number.isSafeInteger(plan.mediaOffset) ||
    plan.mediaOffset <= 0 ||
    plan.mediaOffset >= blob.size ||
    plan.header.byteLength === 0 ||
    plan.header.byteLength > MAX_WEBM_HEADER_BYTES
  ) {
    return invalid();
  }
  return new Blob([plan.header, blob.slice(plan.mediaOffset)], { type: blob.type });
}

export async function makeWebmSeekable(blob: Blob, durationMs: number): Promise<Blob | undefined> {
  const plan = await planWebmSeekable(blob, durationMs);
  return plan ? applyWebmRemuxPlan(blob, plan) : blob;
}
