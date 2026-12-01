import { describe, expect, it } from 'vitest';
import { normalizePoint, parseObjectFit, videoContentRect, visibleRect } from '../geometry';

describe('videoContentRect', () => {
  it('centers a wide picture in a tall element (bars above and below)', () => {
    const rect = videoContentRect(
      { left: 100, top: 50, width: 800, height: 800 },
      1920,
      1080,
      'contain',
    );
    expect(rect).toEqual({ left: 100, top: 225, width: 800, height: 450 });
  });

  it('centers a tall picture in a wide element (bars left and right)', () => {
    const rect = videoContentRect(
      { left: 0, top: 0, width: 1600, height: 600 },
      1080,
      1920,
      'contain',
    );
    expect(rect).toEqual({ left: 631.25, top: 0, width: 337.5, height: 600 });
  });

  it('fills the element exactly when the aspect ratios match', () => {
    const element = { left: 10, top: 20, width: 960, height: 540 };
    expect(videoContentRect(element, 3840, 2160, 'contain')).toEqual(element);
  });

  it('does not depend on the resolution of the stream, only on its aspect ratio', () => {
    const element = { left: 0, top: 0, width: 1000, height: 1000 };
    // The same display captured at 1x, at 2x, and downscaled by LiveKit.
    const low = videoContentRect(element, 1512, 982, 'contain');
    const retina = videoContentRect(element, 3024, 1964, 'contain');
    const scaled = videoContentRect(element, 756, 491, 'contain');
    expect(retina).toEqual(low);
    expect(scaled).toEqual(low);
  });

  it('crops the picture with object-fit: cover', () => {
    const rect = videoContentRect({ left: 0, top: 0, width: 400, height: 400 }, 1600, 800, 'cover');
    expect(rect).toEqual({ left: -200, top: 0, width: 800, height: 400 });
  });

  it('supports fill, none and scale-down', () => {
    const element = { left: 0, top: 0, width: 400, height: 300 };
    expect(videoContentRect(element, 1600, 800, 'fill')).toEqual(element);
    expect(videoContentRect(element, 200, 100, 'none')).toEqual({
      left: 100,
      top: 100,
      width: 200,
      height: 100,
    });
    // Smaller than the element: not enlarged.
    expect(videoContentRect(element, 200, 100, 'scale-down')).toEqual({
      left: 100,
      top: 100,
      width: 200,
      height: 100,
    });
    // Larger: behaves like contain.
    expect(videoContentRect(element, 1600, 800, 'scale-down')).toEqual({
      left: 0,
      top: 50,
      width: 400,
      height: 200,
    });
  });

  it('is unknown until the first frame and for a collapsed element', () => {
    const element = { left: 0, top: 0, width: 400, height: 300 };
    expect(videoContentRect(element, 0, 0, 'contain')).toBeNull();
    expect(videoContentRect({ ...element, height: 0 }, 1920, 1080, 'contain')).toBeNull();
    expect(videoContentRect(element, Number.NaN, 1080, 'contain')).toBeNull();
  });
});

describe('visibleRect', () => {
  it('is the picture itself when it fits', () => {
    const content = { left: 100, top: 225, width: 800, height: 450 };
    expect(visibleRect(content, { left: 100, top: 50, width: 800, height: 800 })).toEqual(content);
  });

  it('is clipped by the element when the picture is cropped', () => {
    const content = { left: -200, top: 0, width: 800, height: 400 };
    expect(visibleRect(content, { left: 0, top: 0, width: 400, height: 400 })).toEqual({
      left: 0,
      top: 0,
      width: 400,
      height: 400,
    });
  });
});

describe('normalizePoint', () => {
  const content = { left: 100, top: 225, width: 800, height: 450 };

  it('maps the corners and the center of the picture', () => {
    expect(normalizePoint(100, 225, content)).toEqual({ x: 0, y: 0 });
    expect(normalizePoint(900, 675, content)).toEqual({ x: 1, y: 1 });
    expect(normalizePoint(500, 450, content)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('ignores the bars around the picture: a point there is clamped to the edge', () => {
    // In the bar above the picture and to the left of the element.
    expect(normalizePoint(60, 100, content)).toEqual({ x: 0, y: 0 });
    // A drag that left the window.
    expect(normalizePoint(5000, 5000, content)).toEqual({ x: 1, y: 1 });
  });

  it('accounts for the cropped part of a covered picture', () => {
    const cover = { left: -200, top: 0, width: 800, height: 400 };
    // The left edge of the element shows the picture a quarter in.
    expect(normalizePoint(0, 0, cover)).toEqual({ x: 0.25, y: 0 });
    expect(normalizePoint(400, 400, cover)).toEqual({ x: 0.75, y: 1 });
  });

  it('gives the same result at any size of the tile', () => {
    const small = videoContentRect(
      { left: 0, top: 0, width: 320, height: 240 },
      1920,
      1080,
      'contain',
    );
    const large = videoContentRect(
      { left: 40, top: 80, width: 1600, height: 900 },
      1920,
      1080,
      'contain',
    );
    if (!small || !large) throw new Error('unexpected');
    // One third across, one quarter down in both.
    const a = normalizePoint(small.left + small.width / 3, small.top + small.height / 4, small);
    const b = normalizePoint(large.left + large.width / 3, large.top + large.height / 4, large);
    expect(a.x).toBeCloseTo(b.x, 10);
    expect(a.y).toBeCloseTo(b.y, 10);
    expect(a.x).toBeCloseTo(1 / 3, 10);
  });
});

describe('parseObjectFit', () => {
  it('falls back to contain, the default of a video element', () => {
    expect(parseObjectFit('cover')).toBe('cover');
    expect(parseObjectFit('')).toBe('contain');
    expect(parseObjectFit(undefined)).toBe('contain');
    expect(parseObjectFit('initial')).toBe('contain');
  });
});
