import { describe, it, expect, vi } from 'vitest';
import { createDatamuseProvider } from '../src/gen/datamuse-provider.js';

const response = rows => ({ ok: true, json: async () => rows });

describe('createDatamuseProvider', () => {
  it('filters to clean pattern-length words and normalizes shape', async () => {
    const fetchImpl = vi.fn(async () => response([
      { word: 'apple', score: 900, defs: ['n\tfruit of the apple tree'] },
      { word: 'ap ple', score: 800 },            // space: rejected
      { word: 'appel', score: 700 },             // no defs: kept, def null
      { word: 'apples', score: 600 },            // wrong length: rejected
      { word: 'crêpe', score: 500 },             // non a-z: rejected
    ]));
    const p = createDatamuseProvider({ fetchImpl });
    const out = await p.wordsMatching('A??LE');
    expect(out.map(w => w.word)).toEqual(['APPLE', 'APPEL']);
    expect(out[0].def).toBe('n\tfruit of the apple tree');
    expect(out[1].def).toBe(null);
    expect(out[0].score).toBe(900);
  });

  it('queries with lowercase sp pattern and defs+frequency metadata', async () => {
    const fetchImpl = vi.fn(async () => response([]));
    const p = createDatamuseProvider({ fetchImpl });
    await p.wordsMatching('C?B');
    const url = fetchImpl.mock.calls[0][0];
    expect(url).toContain('sp=c%3Fb');
    expect(url).toContain('md=df');
    expect(url).toContain('max=1000');
  });

  it('caches per pattern — repeated lookups hit the network once', async () => {
    const fetchImpl = vi.fn(async () => response([{ word: 'cab', score: 1, defs: [] }]));
    const p = createDatamuseProvider({ fetchImpl });
    await p.wordsMatching('C?B');
    await p.wordsMatching('c?b');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('throws a readable error on HTTP failure', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 429 }));
    const p = createDatamuseProvider({ fetchImpl });
    await expect(p.wordsMatching('???')).rejects.toThrow('429');
  });
});
