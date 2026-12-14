import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSafeAccelerator } from './shortcuts-plan.ts';

describe('system shortcut accelerators', () => {
  it('принимает сочетание с модификатором и отклоняет одиночную букву', () => {
    assert.equal(isSafeAccelerator('CommandOrControl+Shift+M'), true);
    assert.equal(isSafeAccelerator('M'), false);
    assert.equal(isSafeAccelerator('Control+Alt+Escape'), false);
  });

  it('отклоняет произвольную строку', () => {
    assert.equal(isSafeAccelerator('CommandOrControl+Shift+KeyM'), false);
    assert.equal(isSafeAccelerator('rm -rf'), false);
  });
});
