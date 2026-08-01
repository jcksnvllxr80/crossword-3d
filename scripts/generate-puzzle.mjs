#!/usr/bin/env node
// ============================================================================
// generate-puzzle.mjs — thin CLI wrapper around src/gen/core.js.
//
// Usage:  node scripts/generate-puzzle.mjs [seed] [size] [--out path]
//
//   seed   32-bit integer (default 74125)
//   size   cube edge length 3..15 (default 5)
//   --out  write the JSON to a file instead of stdout
//
// Prints puzzle.json-shaped output to STDOUT (progress goes to stderr). It
// NEVER writes src/data/puzzle.json — the curated puzzle lives there; use
// --out with some other path if you want a file.
//
// Uses the offline LocalProvider (embedded 3/4/5-letter lists, no defs), so
// clues are empty and only sizes 3-5 can generate. The dictionary-API
// provider used by the app is injected separately in the browser.
// ============================================================================

import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generatePuzzle } from '../src/gen/core.js';
import { LocalProvider } from '../src/gen/local-provider.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const CURATED = resolve(join(HERE, '..', 'src', 'data', 'puzzle.json'));

const args = process.argv.slice(2);
let out = null;
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i];
  else if (args[i].startsWith('--out=')) out = args[i].slice('--out='.length);
  else positional.push(args[i]);
}

const seed = positional.length > 0 ? Number(positional[0]) : 74125;
const size = positional.length > 1 ? Number(positional[1]) : 5;
if (!Number.isInteger(seed) || !Number.isInteger(size)) {
  console.error('Usage: node scripts/generate-puzzle.mjs [seed] [size] [--out path]');
  process.exit(1);
}
if (out && resolve(out) === CURATED) {
  console.error('Refusing to overwrite src/data/puzzle.json (the curated puzzle). Pick another --out path.');
  process.exit(1);
}

try {
  const puzzle = await generatePuzzle({
    size,
    seed,
    provider: new LocalProvider(),
    onProgress: ({ stage, detail }) => {
      if (stage === 'layer') console.error(`  layer ${detail.layer + 1}/${detail.of} filled (attempt ${detail.attempt})`);
    },
  });
  const named = {
    title: `Generated ${size}×${size}×${size} (seed ${seed})`,
    size: puzzle.size,
    layers: puzzle.layers.map((L, z) => ({ name: `Layer ${z + 1}`, grid: L.grid })),
    slots: puzzle.slots,
  };
  const json = JSON.stringify(named, null, 2) + '\n';
  if (out) {
    writeFileSync(out, json);
    console.error(`Wrote ${out}`);
  } else {
    process.stdout.write(json);
  }
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exit(1);
}
