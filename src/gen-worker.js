// Generation runs off the main thread: the backtracking fill plus its
// dictionary lookups can take a while for big cubes.

import { generatePuzzle } from './gen/core.js';
import { createDatamuseProvider } from './gen/datamuse-provider.js';

self.onmessage = async e => {
  const { size, seed } = e.data;
  try {
    const provider = createDatamuseProvider();
    const puzzle = await generatePuzzle({
      size,
      seed,
      provider,
      // Big cubes make thousands of dictionary lookups — give them longer.
      deadlineMs: size >= 10 ? 540000 : 240000,
      onProgress: p => self.postMessage({ type: 'progress', ...p }),
    });
    self.postMessage({ type: 'done', puzzle });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err?.message ?? err) });
  }
};
