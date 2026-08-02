import { describe, it, expect } from 'vitest';
import { generatePuzzle, makePatterns, mulberry32, DENSITY_WHITE_FRAC } from '../src/gen/core.js';
import { LocalProvider } from '../src/gen/local-provider.js';

// --- helpers over row-string grids ('#' = block) ---------------------------

function hRuns(rows) {
  const n = rows.length;
  const out = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (rows[y][x] === '#') { x++; continue; }
      const s = x;
      while (x < n && rows[y][x] !== '#') x++;
      out.push({ x: s, y, len: x - s, dir: 'h' });
    }
  }
  return out;
}

function vRuns(rows) {
  const n = rows.length;
  const out = [];
  for (let x = 0; x < n; x++) {
    let y = 0;
    while (y < n) {
      if (rows[y][x] === '#') { y++; continue; }
      const s = y;
      while (y < n && rows[y][x] !== '#') y++;
      out.push({ x, y: s, len: y - s, dir: 'v' });
    }
  }
  return out;
}

function whiteFrac(rows) {
  const n = rows.length;
  let white = 0;
  for (const r of rows) for (const ch of r) if (ch !== '#') white++;
  return white / (n * n);
}

// Every white cell must sit in at least one run of length >= 3, and no
// maximal run may have length exactly 2 (an unfillable two-letter slot).
function expectSparseLegal(rows) {
  const n = rows.length;
  const covered = new Set();
  for (const r of [...hRuns(rows), ...vRuns(rows)]) {
    expect(r.len).not.toBe(2);
    expect(r.len).toBeLessThanOrEqual(n > 8 ? 8 : n);
    if (r.len >= 3) {
      for (let i = 0; i < r.len; i++) {
        covered.add(r.dir === 'h' ? `${r.x + i},${r.y}` : `${r.x},${r.y + i}`);
      }
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (rows[y][x] !== '#') expect(covered.has(`${x},${y}`)).toBe(true);
    }
  }
}

// --- pattern generation -----------------------------------------------------

describe('makePatterns sparse densities', () => {
  it('thin patterns are sparse lattices: through cells white, runs legal, mostly blank', () => {
    for (const n of [5, 9]) {
      const rng = mulberry32(42);
      const whiteCells = [{ x: 1, y: 1 }, { x: n - 2, y: n - 2 }];
      const patterns = makePatterns(n, rng, { whiteCells, density: 'thin' });
      expect(patterns).toHaveLength(n);
      for (const rows of patterns) {
        for (const c of whiteCells) expect(rows[c.y][c.x]).not.toBe('#');
        expectSparseLegal(rows);
        expect(whiteFrac(rows)).toBeGreaterThan(0);
        expect(whiteFrac(rows)).toBeLessThan(0.55);
      }
    }
  });

  it('places floating words — some strip starts off the grid edge or stops short of it', () => {
    const n = 9;
    const patterns = makePatterns(n, mulberry32(3), { whiteCells: [{ x: 4, y: 4 }], density: 'thin' });
    const strips = patterns.flatMap(rows =>
      [...hRuns(rows), ...vRuns(rows)].filter(r => r.len >= 3));
    const floating = strips.some(r => {
      const start = r.dir === 'h' ? r.x : r.y;
      return start > 0 && start + r.len < n;
    });
    expect(floating).toBe(true);
    // ...and with only one through cell, whole rows carry no word at all.
    const someEmptyLine = patterns.some(rows => rows.some(row => /^#+$/.test(row)));
    expect(someEmptyLine).toBe(true);
  });

  it('medium runs denser than thin for the same seed', () => {
    const n = 7;
    const whiteCells = [{ x: 2, y: 2 }, { x: 5, y: 4 }];
    const avg = density => {
      const patterns = makePatterns(n, mulberry32(7), { whiteCells, density });
      return patterns.reduce((s, p) => s + whiteFrac(p), 0) / patterns.length;
    };
    const thin = avg('thin');
    const medium = avg('medium');
    expect(thin).toBeLessThan(medium);
    expect(DENSITY_WHITE_FRAC.thin).toBeLessThan(DENSITY_WHITE_FRAC.medium);
    for (const rows of makePatterns(n, mulberry32(7), { whiteCells, density: 'medium' })) {
      expectSparseLegal(rows);
    }
  });

  it('dense (the default) keeps fully-checked patterns: every letter crossed both ways', () => {
    const n = 7;
    const patterns = makePatterns(n, mulberry32(11), { whiteCells: [{ x: 3, y: 3 }] });
    for (const rows of patterns) {
      const covered = { h: new Set(), v: new Set() };
      for (const r of [...hRuns(rows), ...vRuns(rows)]) {
        expect(r.len === 1 || r.len >= 3).toBe(true);
        if (r.len >= 3) {
          for (let i = 0; i < r.len; i++) {
            covered[r.dir].add(r.dir === 'h' ? `${r.x + i},${r.y}` : `${r.x},${r.y + i}`);
          }
        }
      }
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          if (rows[y][x] === '#') continue;
          expect(covered.h.has(`${x},${y}`)).toBe(true);
          expect(covered.v.has(`${x},${y}`)).toBe(true);
        }
      }
    }
  });
});

// --- end-to-end generation ---------------------------------------------------

function expectConsistent(p) {
  const n = p.size;
  const covered = new Set();
  for (const s of p.slots) {
    expect(s.len).toBeGreaterThanOrEqual(3);
    const step = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[s.dir];
    for (let i = 0; i < s.len; i++) {
      const x = s.x + step[0] * i, y = s.y + step[1] * i, z = s.z + step[2] * i;
      expect(p.layers[z].grid[y][x]).toBe(s.answer[i]);
      covered.add(`${x},${y},${z}`);
    }
  }
  // Every letter cell is part of at least one clued word.
  for (let z = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (p.layers[z].grid[y][x] !== '#') {
          expect(covered.has(`${x},${y},${z}`)).toBe(true);
        }
      }
    }
  }
}

describe('generatePuzzle densities', () => {
  it('prints a thin 5-cube: every letter clued, layers mostly open, no duplicate answers', async () => {
    const p = await generatePuzzle({
      size: 5, seed: 7, density: 'thin',
      provider: new LocalProvider(), deadlineMs: 60000,
    });
    expect(p.size).toBe(5);
    expect(p.layers).toHaveLength(5);
    expectConsistent(p);
    const throughs = p.slots.filter(s => s.dir === 'z');
    expect(throughs.length).toBeGreaterThanOrEqual(2);
    expect(throughs.length).toBeLessThanOrEqual(4);
    for (const t of throughs) expect(t.len).toBe(5);
    for (const l of p.layers) {
      expect(whiteFrac(l.grid)).toBeLessThan(0.6);
      expectSparseLegal(l.grid);
    }
    const answers = p.slots.map(s => s.answer);
    expect(new Set(answers).size).toBe(answers.length);
  }, 90000);

  it('prints a medium 5-cube with legal sparse layers', async () => {
    const p = await generatePuzzle({
      size: 5, seed: 21, density: 'medium',
      provider: new LocalProvider(), deadlineMs: 60000,
    });
    expectConsistent(p);
    for (const l of p.layers) expectSparseLegal(l.grid);
  }, 90000);

  it('rejects an unknown density before touching the provider', async () => {
    await expect(generatePuzzle({ size: 5, density: 'chunky', provider: new LocalProvider() }))
      .rejects.toThrow(/density/);
  });
});
