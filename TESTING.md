# Testing

100% test coverage is the key to great vibe coding. Tests let you move fast,
trust your instincts, and ship with confidence — without them, vibe coding is
just yolo coding. With tests, it's a superpower.

## Framework

**Vitest 3** — Vite-native, zero extra config, ESM out of the box.

```bash
npm test           # run the suite once (vitest run)
npx vitest         # watch mode
```

## Layers

- **Unit tests** (`test/*.test.js`) — the puzzle model in `src/puzzle.js` is
  pure logic (run derivation, numbering, slice math, player state) and is
  covered directly. The deterministic Sator-square placeholder
  (`src/placeholder-puzzle.js`) doubles as a fixture. The generator core
  (`src/gen/core.js`) is seeded-deterministic: `test/gen.test.js` checks
  pattern legality per density (thin/medium sparse lattices, dense classic)
  and generates whole cubes end-to-end over the offline `LocalProvider`.
- **Data validation** (`npm run validate`) — structural rules R1–R9 for
  `src/data/puzzle.json` (grid shape, fully-checked runs, connectivity,
  slot/answer consistency, through words, clue hygiene).
- **E2E / visual** — the Three.js scene needs a real GPU; verify via
  `/design-review` or `/qa` in a headed browser rather than unit tests.

## Conventions

- Files: `test/<module>.test.js`, `describe` per exported area.
- Assert real behavior with concrete values — never `toBeDefined()`.
- Player-state tests inject a fake storage object; never touch real
  localStorage in tests.
- When fixing a bug in `src/puzzle.js`, add a regression test that encodes
  the exact failing input.
