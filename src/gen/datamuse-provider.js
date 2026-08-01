// Dictionary provider backed by the Datamuse API (free, keyless, CORS-open).
// `sp=` does wildcard pattern search ('?' = one letter) and `md=df` returns
// definitions + frequency in the same call — pattern search and clue
// extraction in one request, cached per pattern.

const API = 'https://api.datamuse.com/words';

export function createDatamuseProvider({ fetchImpl } = {}) {
  const doFetch = fetchImpl ?? fetch.bind(globalThis);
  const cache = new Map();

  return {
    async wordsMatching(pattern) {
      const key = pattern.toUpperCase();
      const hit = cache.get(key);
      if (hit) return hit;

      const url = `${API}?sp=${encodeURIComponent(key.toLowerCase())}&md=df&max=1000`;
      const res = await doFetch(url);
      if (!res.ok) throw new Error(`dictionary lookup failed (${res.status})`);
      const rows = await res.json();

      const out = rows
        .filter(r =>
          typeof r.word === 'string' &&
          r.word.length === pattern.length &&
          /^[a-z]+$/.test(r.word))
        .map(r => ({
          word: r.word.toUpperCase(),
          def: r.defs?.[0] ?? null,
          defs: r.defs ?? [],
          score: r.score ?? 0,
        }));

      cache.set(key, out);
      return out;
    },
  };
}
