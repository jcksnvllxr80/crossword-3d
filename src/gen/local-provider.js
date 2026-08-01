// ============================================================================
// src/gen/local-provider.js — offline word provider over the embedded lists.
//
// Wraps the curated RAW3/RAW4/RAW5 lists from core.js with def = null (no
// definitions, so generated clues are empty strings). Used ONLY by tests and
// as a last resort when no dictionary API provider is available; it can only
// serve word lengths 3-5, so puzzle sizes above 5 will fail with it.
//
// Pure ESM, zero node imports, zero network.
// ============================================================================

import { WORDS_BY_LEN } from './core.js';

export class LocalProvider {
  // pattern: uppercase string like "A??LE" ('?' = unknown cell).
  // Returns [{ word, def: null }] for every embedded word that matches.
  async wordsMatching(pattern) {
    const words = WORDS_BY_LEN[pattern.length] ?? [];
    const out = [];
    for (const w of words) {
      let ok = true;
      for (let i = 0; i < pattern.length; i++) {
        if (pattern[i] !== '?' && pattern[i] !== w[i]) { ok = false; break; }
      }
      if (ok) out.push({ word: w, def: null });
    }
    return out;
  }
}
