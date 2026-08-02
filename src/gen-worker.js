// Generation runs off the main thread: the backtracking fill plus its
// dictionary lookups can take a while for big cubes. Every dictionary call
// is logged to the console and surfaced to the status line so the print is
// never a silent spinner.

import { generatePuzzle } from './gen/core.js';
import { createDatamuseProvider } from './gen/datamuse-provider.js';

self.onmessage = async e => {
  const { size, seed, density } = e.data;
  try {
    const provider = createDatamuseProvider({
      onLookup: ({ pattern, words, ms, total }) => {
        console.log(`[print shop] dictionary sp=${pattern.toLowerCase()} → ${words} words · ${ms}ms · lookup #${total}`);
        if (total <= 10 || total % 10 === 0) {
          self.postMessage({ type: 'progress', stage: 'lookup', detail: total });
        }
      },
    });
    const puzzle = await generatePuzzle({
      size,
      seed,
      density,
      provider,
      // Big cubes make thousands of dictionary lookups — give them longer.
      deadlineMs: size >= 10 ? 540000 : 240000,
      onProgress: p => {
        console.log(`[print shop] stage: ${p.stage}`, p.detail ?? '');
        self.postMessage({ type: 'progress', ...p });
      },
    });
    console.log(`[print shop] done — ${puzzle.slots.length} slots`);
    self.postMessage({ type: 'done', puzzle });
  } catch (err) {
    console.error('[print shop] failed:', err);
    self.postMessage({ type: 'error', message: String(err?.message ?? err) });
  }
};
