// Dictionary provider backed by the Datamuse API (free, keyless, CORS-open).
// `sp=` does wildcard pattern search ('?' = one letter) and `md=df` returns
// definitions + frequency in the same call — pattern search and clue
// extraction in one request, cached per pattern.

const API = 'https://api.datamuse.com/words';

// Dictionary noise that makes a terrible crossword answer: entries whose
// definition is just "initialism of…", variant spellings, and defs tagged
// with registers we don't want on a family puzzle. A word survives only if
// at least one definition remains after this filter.
const BAD_DEF = /^(initialism|abbreviation|acronym|alternative (form|spelling|letter-case)|alternative case form|obsolete (form|spelling)|archaic (form|spelling)|misspelling|clipping) of|\b(initialism|acronym|abbreviation|designation) of\b|\b(extremist|terrorist|jihadist|paramilitary)\b/i;
const BAD_TAG = /\b(slang|vulgar|offensive|derogatory|ethnic slur)\b/i;

// On broad seed queries (all-wildcard patterns) require a known minimum
// corpus frequency: the dictionary's long tail (surnames, villages, ancient
// units) usually has NO frequency data at all, so unknown means obscure.
// Targeted rescue lookups skip the floor to keep hard fills solvable.
const MIN_SEED_FREQ = 0.05;

// Entries whose every definition is a name/place gazetteer line make dull,
// unguessable answers — excluded from seeds, allowed as last-resort fills.
const GAZETTEER = /^(a |an |the )?((male |female |unisex )?given name|surname|patronymic|barangay|commune|municipality|hamlet|village|town|city|census[- ]designated|suburb|district|province|prefecture|river|lake|mountain)\b/i;

function freqOf(tags) {
  const t = (tags ?? []).find(x => typeof x === 'string' && x.startsWith('f:'));
  return t ? parseFloat(t.slice(2)) : null;
}

function bodyOf(def) {
  return def.replace(/^[a-z]+\t/, '');
}

function usableDefs(defs) {
  const out = [];
  for (const raw of defs) {
    if (typeof raw !== 'string') continue;
    const m = raw.match(/^([a-z]+)\t([\s\S]*)$/);
    const pos = m ? m[1] : null;
    let body = (m ? m[2] : raw).trim();
    const tag = body.match(/^\(([^)]*)\)\s*/);
    if (tag) {
      if (BAD_TAG.test(tag[1])) continue;
      body = body.slice(tag[0].length); // "(intransitive) To soar" → "To soar"
    }
    if (!body || BAD_DEF.test(body)) continue;
    // Wiktionary-import noise: defs glossing foreign titles in other
    // scripts, and content that has no business on a family puzzle.
    if (/[ɐ-￿]/.test(body)) continue;
    if (/\b(erotic|pornograph|x-rated)/i.test(body)) continue;
    // Wikipedia-style media glosses ("…a 2016 Telugu-language film
    // directed by…") are trivia about titles, not word meanings.
    if (/\ba \d{4}\b.*\b(film|movie|album|song|series)\b|\b(film|movie) directed by\b/i.test(body)) continue;
    out.push(pos ? `${pos}\t${body}` : body);
  }
  // The first def becomes the clue: real meanings outrank name/place
  // glosses ("A surname.") for words that have both.
  out.sort((a, b) => Number(GAZETTEER.test(bodyOf(a))) - Number(GAZETTEER.test(bodyOf(b))));
  return out;
}

export function createDatamuseProvider({ fetchImpl, timeoutMs = 15000, retries = 1, onLookup } = {}) {
  const doFetch = fetchImpl ?? fetch.bind(globalThis);
  const cache = new Map();
  let total = 0;

  // A stalled connection must never hang generation: every request carries
  // an abort timeout, with one retry for transient blips.
  async function fetchRows(url) {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await doFetch(url, { signal: AbortSignal.timeout(timeoutMs) });
        if (!res.ok) throw new Error(`dictionary lookup failed (${res.status})`);
        return await res.json();
      } catch (err) {
        const aborted = err?.name === 'AbortError' || err?.name === 'TimeoutError';
        if (attempt >= retries) {
          throw aborted ? new Error(`dictionary lookup timed out after ${timeoutMs}ms`) : err;
        }
      }
    }
  }

  return {
    async wordsMatching(pattern) {
      const key = pattern.toUpperCase();
      const hit = cache.get(key);
      if (hit) return hit;

      const url = `${API}?sp=${encodeURIComponent(key.toLowerCase())}&md=df&max=1000`;
      const t0 = Date.now();
      const rows = await fetchRows(url);

      const isSeed = !/[A-Z]/.test(key);
      const out = [];
      for (const r of rows) {
        if (typeof r.word !== 'string' ||
            r.word.length !== pattern.length ||
            !/^[a-z]+$/.test(r.word)) continue;
        const rawDefs = r.defs ?? [];
        const defs = usableDefs(rawDefs);
        // Words the dictionary only knows as initialisms/junk are dropped
        // entirely; words with no defs at all pass through (def-less pools
        // are allowed to produce clueless placeholders).
        if (rawDefs.length > 0 && defs.length === 0) continue;
        // Gazetteer-only words ("A surname.") make unguessable answers on
        // any query; the frequency floor applies to broad seeds only so
        // targeted rescues can still save a hard corner.
        if (defs.length > 0 && defs.every(d => GAZETTEER.test(bodyOf(d)))) continue;
        if (isSeed) {
          const f = freqOf(r.tags);
          if (f === null || f < MIN_SEED_FREQ) continue;
        }
        out.push({
          word: r.word.toUpperCase(),
          def: defs[0] ?? null,
          defs,
          score: r.score ?? 0,
        });
      }

      cache.set(key, out);
      total++;
      onLookup?.({ pattern: key, words: out.length, ms: Date.now() - t0, total });
      return out;
    },
  };
}
