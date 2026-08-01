#!/usr/bin/env node
// ============================================================================
// validate-puzzle.mjs — rule enforcement for puzzle JSON files.
//
// N is derived from data.size (any integer 3..15). Rules enforced:
//   R1: exactly N layers; each grid is N strings of exactly N chars,
//       chars only A-Z or '#'.
//   R2: every maximal across/down run of letters in every layer has
//       length >= 3 (no 1- or 2-letter runs).
//   R3: each layer's letter cells form one orthogonally-connected region.
//   R4: each layer has at least N*N - floor(N*N/3) letter cells (at most
//       ~1/3 blocks; 17 letter cells for N=5, as before).
//   R5: dir x/y slots: exactly one slot per maximal across/down run, no
//       extras; start coords + len match the run; answer matches the grid.
//   R6: dir z slots: exactly 2 of them for N >= 8, else 2-4; z=0, len=N;
//       (x,y) is a letter cell in all N layers; answer matches the letters
//       at (x,y) for z=0..N-1; distinct (x,y) per through slot.
//   R7: every answer is uppercase A-Z only.
//   R8: no duplicate answers — globally for N <= 9; within any single layer
//       and among the through slots for N >= 10.
//   R9: every non-empty clue is <= 90 chars and contains neither the answer
//       itself nor any 4+ letter substring of it (case-insensitive). Empty
//       clue strings are allowed (clues may be filled in later).
//
// Usage: node scripts/validate-puzzle.mjs [path/to/puzzle.json]
// Exits 0 only when fully valid.
// ============================================================================

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILE = process.argv[2] ?? join(HERE, '..', 'src', 'data', 'puzzle.json');

const violations = [];
const fail = (rule, msg) => violations.push(`[${rule}] ${msg}`);

let puzzle;
try {
  puzzle = JSON.parse(readFileSync(FILE, 'utf8'));
} catch (e) {
  console.error(`Cannot read/parse ${FILE}: ${e.message}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Basic shape (reported under R1 where grid-shaped, "SCHEMA" otherwise).
// ---------------------------------------------------------------------------

// Exact key sets: no missing keys, no unknown extras.
function checkKeys(obj, allowed, label) {
  const keys = Object.keys(obj);
  const extra = keys.filter((k) => !allowed.includes(k));
  if (extra.length > 0) {
    fail('SCHEMA', `${label} has unknown key(s): ${extra.join(', ')} (allowed keys are exactly: ${allowed.join(', ')})`);
  }
  const missing = allowed.filter((k) => !keys.includes(k));
  if (missing.length > 0) {
    fail('SCHEMA', `${label} is missing key(s): ${missing.join(', ')}`);
  }
}

if (!puzzle || typeof puzzle !== 'object' || Array.isArray(puzzle)) {
  fail('SCHEMA', 'puzzle must be a JSON object');
  report();
}
checkKeys(puzzle, ['title', 'size', 'layers', 'slots'], 'top level');

if (typeof puzzle.title !== 'string' || puzzle.title.length === 0) {
  fail('SCHEMA', 'title must be a non-empty string');
}
if (!Number.isInteger(puzzle.size) || puzzle.size < 3 || puzzle.size > 15) {
  fail('SCHEMA', `size must be an integer 3..15 (got ${JSON.stringify(puzzle.size)})`);
  report(); // everything below derives from N
}

const N = puzzle.size;

const layersOk =
  Array.isArray(puzzle.layers) &&
  puzzle.layers.length === N &&
  puzzle.layers.every(
    (L) =>
      L &&
      typeof L === 'object' &&
      Array.isArray(L.grid) &&
      L.grid.length === N &&
      L.grid.every((row) => typeof row === 'string' && row.length === N),
  );

// R1 — layer/grid shape and characters.
if (!Array.isArray(puzzle.layers) || puzzle.layers.length !== N) {
  fail('R1', `layers must be an array of exactly ${N} entries (got ${Array.isArray(puzzle.layers) ? puzzle.layers.length : typeof puzzle.layers})`);
} else {
  puzzle.layers.forEach((L, z) => {
    if (!L || typeof L !== 'object') { fail('R1', `layer ${z} is not an object`); return; }
    checkKeys(L, ['name', 'grid'], `layer ${z}`);
    if (typeof L.name !== 'string' || L.name.length === 0) fail('SCHEMA', `layer ${z} name must be a non-empty string`);
    if (!Array.isArray(L.grid) || L.grid.length !== N) {
      fail('R1', `layer ${z} grid must be ${N} strings (got ${Array.isArray(L.grid) ? L.grid.length : typeof L.grid})`);
      return;
    }
    L.grid.forEach((row, y) => {
      if (typeof row !== 'string' || row.length !== N) {
        fail('R1', `layer ${z} row ${y} must be a string of exactly ${N} chars (got ${JSON.stringify(row)})`);
      } else if (!new RegExp(`^[A-Z#]{${N}}$`).test(row)) {
        fail('R1', `layer ${z} row ${y} contains invalid chars: ${JSON.stringify(row)} (only A-Z and #)`);
      }
    });
  });
}

if (!layersOk) {
  report(); // grid-dependent rules can't run on malformed layers
}

const grids = puzzle.layers.map((L) => L.grid);
const isLetter = (z, x, y) => /[A-Z]/.test(grids[z][y][x]);

// ---------------------------------------------------------------------------
// R2 — all maximal runs >= 3.
// ---------------------------------------------------------------------------

function maximalRuns(grid) {
  const across = [];
  const down = [];
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      if (grid[y][x] === '#') { x++; continue; }
      const s = x;
      while (x < N && grid[y][x] !== '#') x++;
      across.push({ x: s, y, len: x - s });
    }
  }
  for (let x = 0; x < N; x++) {
    let y = 0;
    while (y < N) {
      if (grid[y][x] === '#') { y++; continue; }
      const s = y;
      while (y < N && grid[y][x] !== '#') y++;
      down.push({ x, y: s, len: y - s });
    }
  }
  return { across, down };
}

grids.forEach((grid, z) => {
  const { across, down } = maximalRuns(grid);
  for (const r of across) {
    if (r.len < 3) fail('R2', `layer ${z}: across run at (${r.x},${r.y}) has length ${r.len} (< 3)`);
  }
  for (const r of down) {
    if (r.len < 3) fail('R2', `layer ${z}: down run at (${r.x},${r.y}) has length ${r.len} (< 3)`);
  }
});

// ---------------------------------------------------------------------------
// R3 — one orthogonally-connected letter region per layer.
// ---------------------------------------------------------------------------

grids.forEach((grid, z) => {
  const letters = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) if (grid[y][x] !== '#') letters.push(y * N + x);
  }
  if (letters.length === 0) { fail('R3', `layer ${z} has no letter cells`); return; }
  const seen = new Set([letters[0]]);
  const stack = [letters[0]];
  while (stack.length) {
    const i = stack.pop();
    const x = i % N;
    const y = Math.floor(i / N);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
      const j = ny * N + nx;
      if (grid[ny][nx] !== '#' && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
  }
  if (seen.size !== letters.length) {
    fail('R3', `layer ${z}: letter cells form ${'>'}1 region (${seen.size} of ${letters.length} reachable)`);
  }
});

// ---------------------------------------------------------------------------
// R4 — at most ~1/3 blocks per layer.
// ---------------------------------------------------------------------------

const MIN_LETTERS = N * N - Math.floor((N * N) / 3);
grids.forEach((grid, z) => {
  const count = grid.join('').replace(/#/g, '').length;
  if (count < MIN_LETTERS) fail('R4', `layer ${z} has only ${count} letter cells (need >= ${MIN_LETTERS})`);
});

// ---------------------------------------------------------------------------
// Slot sanity shared by R5-R9.
// ---------------------------------------------------------------------------

if (!Array.isArray(puzzle.slots)) {
  fail('SCHEMA', 'slots must be an array');
  report();
}

const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

puzzle.slots.forEach((s, i) => {
  if (!s || typeof s !== 'object') { fail('SCHEMA', `slot ${i} is not an object`); return; }
  checkKeys(s, ['dir', 'x', 'y', 'z', 'len', 'answer', 'clue'], `slot ${i}`);
  if (!['x', 'y', 'z'].includes(s.dir)) fail('SCHEMA', `slot ${i}: dir must be "x", "y" or "z" (got ${JSON.stringify(s.dir)})`);
  for (const c of ['x', 'y', 'z']) {
    if (!intIn(s[c], 0, N - 1)) fail('SCHEMA', `slot ${i}: ${c} must be an integer 0-${N - 1} (got ${JSON.stringify(s[c])})`);
  }
  if (!Number.isInteger(s.len) || s.len < 1) fail('SCHEMA', `slot ${i}: len must be a positive integer`);
  if (typeof s.answer !== 'string') fail('SCHEMA', `slot ${i}: answer must be a string`);
  else if (s.answer.length !== s.len) fail('SCHEMA', `slot ${i}: answer length ${s.answer.length} != len ${s.len}`);
  if (typeof s.clue !== 'string') fail('SCHEMA', `slot ${i}: clue must be a string`);
});

const slotLabel = (s) => `${s.dir}-slot (${s.x},${s.y},${s.z}) "${s.answer}"`;

// ---------------------------------------------------------------------------
// R5 — x/y slots exactly cover the maximal runs.
// ---------------------------------------------------------------------------

const expected = new Map(); // key -> answer
grids.forEach((grid, z) => {
  // Every maximal run needs a slot — no length filter. (R2 separately
  // guarantees no run shorter than 3 exists in a valid grid.)
  const { across, down } = maximalRuns(grid);
  for (const r of across) {
    expected.set(`x|${r.x}|${r.y}|${z}|${r.len}`, grid[r.y].slice(r.x, r.x + r.len));
  }
  for (const r of down) {
    let a = '';
    for (let i = 0; i < r.len; i++) a += grid[r.y + i][r.x];
    expected.set(`y|${r.x}|${r.y}|${z}|${r.len}`, a);
  }
});

const seenRunKeys = new Map(); // key -> count
for (const s of puzzle.slots.filter((s) => s.dir === 'x' || s.dir === 'y')) {
  const key = `${s.dir}|${s.x}|${s.y}|${s.z}|${s.len}`;
  if (!expected.has(key)) {
    fail('R5', `${slotLabel(s)} does not match any maximal ${s.dir === 'x' ? 'across' : 'down'} run`);
    continue;
  }
  seenRunKeys.set(key, (seenRunKeys.get(key) || 0) + 1);
  const gridAnswer = expected.get(key);
  if (s.answer !== gridAnswer) {
    fail('R5', `${slotLabel(s)}: answer does not match grid letters "${gridAnswer}"`);
  }
}
for (const [key, count] of seenRunKeys) {
  if (count > 1) fail('R5', `run ${key} has ${count} slots (must be exactly 1)`);
}
for (const key of expected.keys()) {
  if (!seenRunKeys.has(key)) {
    const [dir, x, y, z, len] = key.split('|');
    fail('R5', `missing ${dir === 'x' ? 'across' : 'down'} slot for run at (${x},${y}) layer ${z} len ${len} ("${expected.get(key)}")`);
  }
}

// ---------------------------------------------------------------------------
// R6 — through slots.
// ---------------------------------------------------------------------------

const zSlots = puzzle.slots.filter((s) => s.dir === 'z');
if (N >= 8) {
  if (zSlots.length !== 2) fail('R6', `must have exactly 2 through slots for size ${N} (got ${zSlots.length})`);
} else if (zSlots.length < 2 || zSlots.length > 4) {
  fail('R6', `must have between 2 and 4 through slots (got ${zSlots.length})`);
}
const zPositions = new Set();
for (const s of zSlots) {
  if (s.z !== 0) fail('R6', `${slotLabel(s)}: through slots must start at z=0`);
  if (s.len !== N) fail('R6', `${slotLabel(s)}: through slots must have len ${N}`);
  const posKey = `${s.x},${s.y}`;
  if (zPositions.has(posKey)) fail('R6', `duplicate through position (${s.x},${s.y})`);
  zPositions.add(posKey);
  if (!intIn(s.x, 0, N - 1) || !intIn(s.y, 0, N - 1)) continue; // reported in SCHEMA
  let column = '';
  let blocked = false;
  for (let z = 0; z < N; z++) {
    if (!isLetter(z, s.x, s.y)) {
      fail('R6', `${slotLabel(s)}: cell (${s.x},${s.y}) is a block in layer ${z}`);
      blocked = true;
      break;
    }
    column += grids[z][s.y][s.x];
  }
  if (!blocked && s.answer !== column) {
    fail('R6', `${slotLabel(s)}: answer does not match through letters "${column}"`);
  }
}

// ---------------------------------------------------------------------------
// R7 — answers uppercase A-Z only.
// ---------------------------------------------------------------------------

for (const s of puzzle.slots) {
  if (typeof s.answer === 'string' && !/^[A-Z]+$/.test(s.answer)) {
    fail('R7', `${slotLabel(s)}: answer must be uppercase A-Z only`);
  }
}

// ---------------------------------------------------------------------------
// R8 — duplicate answers. Global for N <= 9; within a layer and among the
// through slots for N >= 10 (the global pool gets too tight otherwise).
// ---------------------------------------------------------------------------

function reportDups(slots, scope) {
  const byAnswer = new Map();
  for (const s of slots) {
    if (typeof s.answer !== 'string') continue;
    byAnswer.set(s.answer, (byAnswer.get(s.answer) || []).concat(slotLabel(s)));
  }
  for (const [answer, where] of byAnswer) {
    if (where.length > 1) fail('R8', `answer "${answer}" appears ${where.length} times${scope}: ${where.join('; ')}`);
  }
}

if (N <= 9) {
  reportDups(puzzle.slots, '');
} else {
  for (let z = 0; z < N; z++) {
    reportDups(puzzle.slots.filter((s) => (s.dir === 'x' || s.dir === 'y') && s.z === z), ` in layer ${z}`);
  }
  reportDups(zSlots, ' among through slots');
}

// ---------------------------------------------------------------------------
// R9 — clue hygiene (empty clues allowed).
// ---------------------------------------------------------------------------

for (const s of puzzle.slots) {
  if (typeof s.clue !== 'string' || typeof s.answer !== 'string') continue;
  if (s.clue.length === 0) continue; // clues may be filled in later
  if (s.clue.length > 90) fail('R9', `${slotLabel(s)}: clue is ${s.clue.length} chars (max 90)`);
  const clue = s.clue.toLowerCase();
  const answer = s.answer.toLowerCase();
  const forbidden = new Set([answer]);
  for (let L = 4; L <= answer.length; L++) {
    for (let i = 0; i + L <= answer.length; i++) forbidden.add(answer.slice(i, i + L));
  }
  for (const sub of forbidden) {
    if (clue.includes(sub)) {
      fail('R9', `${slotLabel(s)}: clue contains forbidden substring "${sub}": ${JSON.stringify(s.clue)}`);
    }
  }
}

report();

// ---------------------------------------------------------------------------

function report() {
  if (violations.length > 0) {
    for (const v of violations) console.error(`VIOLATION ${v}`);
    console.error(`\n${violations.length} violation(s) in ${FILE}`);
    process.exit(1);
  }
  const x = puzzle.slots.filter((s) => s.dir === 'x').length;
  const y = puzzle.slots.filter((s) => s.dir === 'y').length;
  const z = puzzle.slots.filter((s) => s.dir === 'z').length;
  console.log(`OK: ${FILE} passes R1-R9 (N=${puzzle.size}).`);
  console.log(`"${puzzle.title}" — ${x} across, ${y} down, ${z} through, ${puzzle.slots.length} slots total.`);
  process.exit(0);
}
