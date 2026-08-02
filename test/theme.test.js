import { describe, it, expect, afterEach } from 'vitest';
import { loadSettings } from '../src/theme.js';

const KEY = 'xw3d-settings';

function stubSaved(obj) {
  globalThis.localStorage = {
    getItem: k => (k === KEY ? JSON.stringify(obj) : null),
    setItem: () => {},
  };
}

afterEach(() => {
  delete globalThis.localStorage;
});

describe('loadSettings — blank-marker visibility', () => {
  it('defaults showBlanks to false when nothing is saved', () => {
    expect(loadSettings().showBlanks).toBe(false);
  });

  it('keeps a saved showBlanks: true', () => {
    stubSaved({ theme: 'light', fontId: 'press', sizeIdx: 1, showBlanks: true });
    expect(loadSettings().showBlanks).toBe(true);
  });

  it('falls back to false when the saved value is not a boolean', () => {
    stubSaved({ theme: 'light', fontId: 'press', sizeIdx: 1, showBlanks: 'yes' });
    expect(loadSettings().showBlanks).toBe(false);
  });
});
