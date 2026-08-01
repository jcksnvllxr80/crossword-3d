// Dev fallback shown only if src/data/puzzle.json has not been generated
// yet (npm run validate guards the real data). The Sator square is a
// 2000-year-old Latin palindrome — every row and column is a word, which
// makes it a structurally valid stand-in with obviously placeholder clues.

const SATOR = ['SATOR', 'AREPO', 'TENET', 'OPERA', 'ROTAS'];

const layers = Array.from({ length: 5 }, (_, z) => ({
  name: `Placeholder ${z + 1}`,
  grid: SATOR,
}));

const slots = [];
for (let z = 0; z < 5; z++) {
  for (let i = 0; i < 5; i++) {
    slots.push({ dir: 'x', x: 0, y: i, z, len: 5, answer: SATOR[i], clue: 'Placeholder — run the puzzle generator' });
    slots.push({ dir: 'y', x: i, y: 0, z, len: 5, answer: SATOR.map(r => r[i]).join(''), clue: 'Placeholder — run the puzzle generator' });
  }
}
slots.push({ dir: 'z', x: 2, y: 2, z: 0, len: 5, answer: 'NNNNN', clue: 'Placeholder through word' });

export default {
  title: 'Placeholder — Sator Square',
  size: 5,
  layers,
  slots,
};
