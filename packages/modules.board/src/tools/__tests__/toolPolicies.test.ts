import { describe, expect, it } from 'vitest';
import {
  getToolPolicy,
  repeatHintKey,
  toolSupportsRepeat,
  toolbarActionSupportsRepeat,
} from '../toolPolicies';

describe('toolPolicies', () => {
  it('держит карандаш, маркер, ластик и указку постоянными', () => {
    for (const id of ['draw', 'highlight', 'eraser', 'laser', 'select', 'hand']) {
      expect(getToolPolicy(id).behavior).toBe('persistent');
      expect(toolSupportsRepeat(id)).toBe(false);
    }
  });

  it('делает фигуры, стрелки и стикеры однократными с поддержкой повтора', () => {
    for (const id of [
      'xi-geo',
      'xi-triangle',
      'xi-trapezoid',
      'math-figure',
      'coordinate-axes',
      'arrow',
      'line',
      'note',
      'frame',
      'emoji',
      'emoji-sticker',
      'flip-card',
    ]) {
      expect(toolSupportsRepeat(id)).toBe(true);
    }
    expect(getToolPolicy('note').behavior).toBe('edit-after-create');
    expect(getToolPolicy('text').supportsRepeat).toBe(false);
    expect(getToolPolicy('text').behavior).toBe('edit-after-create');
  });

  it('не разрешает повтор неизвестному инструменту', () => {
    expect(toolSupportsRepeat('unknown-tool')).toBe(false);
    expect(getToolPolicy('unknown-tool').supportsRepeat).toBe(false);
  });

  it('берёт поддержку повтора тулбара из той же политики', () => {
    expect(toolbarActionSupportsRepeat('pen')).toBe(false);
    expect(toolbarActionSupportsRepeat('select')).toBe(false);
    expect(toolbarActionSupportsRepeat('geo')).toBe(true);
    expect(toolbarActionSupportsRepeat('arrow')).toBe(true);
    expect(toolbarActionSupportsRepeat('sticker')).toBe(true);
    expect(toolbarActionSupportsRepeat('emoji')).toBe(true);
    expect(toolbarActionSupportsRepeat('frame')).toBe(true);
    expect(repeatHintKey('geo', false)).toBe('navbar.repeatShapes');
    expect(repeatHintKey('geo', true)).toBe('navbar.repeatEscape');
    expect(repeatHintKey('pen', false)).toBeNull();
  });
});
