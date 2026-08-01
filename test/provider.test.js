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

  it('drops initialism-only words and offensive-tagged defs, strips labels', async () => {
    const fetchImpl = vi.fn(async () => response([
      { word: 'maoc', tags: ['f:2.0'], defs: ['n\tInitialism of Maritime Analysis and Operations Centre.'] },
      { word: 'soar', tags: ['f:2.0'], defs: ['v\t(intransitive) To fly high with little effort.'] },
      { word: 'slur', tags: ['f:2.0'], defs: ['n\t(ethnic slur) something awful', 'n\tan insulting remark'] },
    ]));
    const p = createDatamuseProvider({ fetchImpl });
    const out = await p.wordsMatching('????');
    expect(out.map(w => w.word)).toEqual(['SOAR', 'SLUR']);
    expect(out[0].def).toBe('v\tTo fly high with little effort.');
    expect(out[1].def).toBe('n\tan insulting remark');
  });

  it('seed queries drop unknown/low-frequency and gazetteer-only words; targeted queries keep them', async () => {
    const rows = [
      { word: 'cat', tags: ['f:50.1'], defs: ['n\tA small domesticated feline.'] },
      { word: 'zub', defs: ['n\tA thing without frequency data.'] },
      { word: 'oyo', tags: ['f:0.01'], defs: ['n\tA rare thing.'] },
      { word: 'ilo', tags: ['f:9.9'], defs: ['n\tA city in southern Peru.'] },
    ];
    const fetchImpl = vi.fn(async () => response(rows));
    const seed = await createDatamuseProvider({ fetchImpl }).wordsMatching('???');
    expect(seed.map(w => w.word)).toEqual(['CAT']);
    // (the mock returns every row; the real API pre-filters by pattern)
    // Targeted queries skip the frequency floor but never gazetteer words.
    const targeted = await createDatamuseProvider({ fetchImpl }).wordsMatching('??O');
    expect(targeted.map(w => w.word)).toEqual(['CAT', 'ZUB', 'OYO']);
  });

  it('aborts a stalled request instead of hanging forever', async () => {
    // A fetch that never responds in time must reject, not spin — a single
    // stalled connection used to hang puzzle generation permanently.
    const fetchImpl = vi.fn((url, opts) => new Promise((resolve, reject) => {
      const t = setTimeout(() => resolve(response([])), 5000);
      opts?.signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
      });
    }));
    const p = createDatamuseProvider({ fetchImpl, timeoutMs: 40, retries: 0 });
    await expect(p.wordsMatching('C?B')).rejects.toThrow(/timed out/i);
  }, 2000);

  it('reports each network lookup through onLookup', async () => {
    const fetchImpl = vi.fn(async () => response([{ word: 'cab', tags: ['f:9'], defs: ['n\ta taxi'] }]));
    const seen = [];
    const p = createDatamuseProvider({ fetchImpl, onLookup: info => seen.push(info) });
    await p.wordsMatching('C?B');
    await p.wordsMatching('c?b'); // cache hit: no second lookup event
    expect(seen).toHaveLength(1);
    expect(seen[0].pattern).toBe('C?B');
    expect(seen[0].words).toBe(1);
    expect(seen[0].total).toBe(1);
    expect(typeof seen[0].ms).toBe('number');
  });

  it('throws a readable error on HTTP failure', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 429 }));
    const p = createDatamuseProvider({ fetchImpl });
    await expect(p.wordsMatching('???')).rejects.toThrow('429');
  });
});
