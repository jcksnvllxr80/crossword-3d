# Crossword 3D

A crossword puzzle you can hold. Five interlocking 5×5 crosswords are stacked
into a 5×5×5 cube — drag it to spin, pull out a colorized layer, and solve it
on the press sheet. **Through words** pierce all five layers front-to-back and
tie the whole cube together.

The visual language is a risograph print shop ("OVERPRINT", see
[DESIGN.md](DESIGN.md)): each layer is one fluorescent ink pass, the interface
stays in ink-and-paper tones, and a wrong letter doesn't get a red X — it
prints *out of register* until you fix it.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Requires Node 18+ (tested on Node 20). `npm run build` produces a static
production build in `dist/`.

## How to play

- **Drag** the cube to spin it · **scroll** to zoom.
- **Click any tile** (or a numbered layer tab) to pull that layer out of the
  stack and print it onto the press sheet.
- **Slice direction:** the cube cuts three ways — **Layers** (front→back),
  **Floors** (top→bottom), **Walls** (left→right). Every slice is a solvable
  2D grid; words that run perpendicular to the slice are listed under
  "…crosses this slice", and typing along one hops you from slice to slice.
- **Type** to fill the active word. The tile with a **⌖ registration mark**
  belongs to a through word.

### Keyboard

| Key | Action |
|---|---|
| `A–Z` | enter a letter and advance |
| `Backspace` | erase (steps back at an empty square) |
| Arrows | move around the slice (skips blocks) |
| `Space` / `Enter` | rotate direction: across → down → through |
| `Tab` / `Shift+Tab` | next / previous word |
| `[` / `]` | previous / next slice |
| `Esc` | re-stack the cube (overview) |

**Check** marks misprints, **Reveal** helps you out of a corner, and progress
autosaves to localStorage. Light/dark mode, four tile typefaces, and a
14–21 pt size rule live in the masthead.

## The print shop — choose a size, print a new puzzle

The overview panel's **Print shop** regenerates the whole cube at any size
from **3×3×3 to 15×15×15**. Generation runs in a web worker: it queries the
[Datamuse](https://www.datamuse.com/api/) dictionary API with letter
patterns (`sp=a??le`-style wildcard searches) to find words that fit each
slot, and extracts each placed word's dictionary definition as its clue —
so fresh editions need an internet connection. The curated *No. 001 — Core
Sample* is always one click away via "Return to No. 001". Bigger cubes take
noticeably longer to print; that's the constraint solver earning its keep.

A **Fill** selector picks how compact each edition is. **Dense** is the
classic packed crossword. **Thin** and **Medium** print sparse lattices
instead: words float anywhere in a layer (no edge anchoring, any length
from 3 up), unchecked letters are allowed, and most rows and columns stay
empty — the cube becomes an open 3D structure of crossing words. Blank
squares aren't drawn in the cube by default (a **Blanks** toggle under the
axis switch brings the markers back), so sparse editions spin as airy
lattices of type rather than a solid block.

## Puzzle data

The puzzle lives in `src/data/puzzle.json`: five 5×5 grids (`#` = block) plus
a slot list — `dir` `x`/`y`/`z` (across/down/through), start cell, answer,
clue. Structural rules (fully-checked grids, min word length 3, connected
whites, 2–4 through words spanning all five layers, no duplicate answers…)
are enforced by:

```bash
npm run validate
```

`scripts/generate-puzzle.mjs` is a backtracking generator with an embedded
word list that produces new valid cubes; if the data file is missing the app
boots with a Sator-square placeholder so the front end never breaks.

## Project layout

```
index.html            app shell (masthead, stage, press sheet)
src/main.js           state + orchestration, keyboard, settings
src/puzzle.js         data model: runs, numbering, slices, player state
src/scene.js          Three.js cube: orbit, explode, picking, highlights
src/textures.js       canvas letter-tile textures (cached per look)
src/panel.js          2D press-sheet grid + clue lists
src/theme.js          OVERPRINT tokens, fonts, settings persistence
src/style.css         both themes, layout, print-shop chrome
scripts/              puzzle generator + validator
```
