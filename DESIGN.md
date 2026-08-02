# Design System — Crossword 3D ("OVERPRINT")

## Product Context
- **What this is:** A 3D crossword puzzle web app (Three.js + Vite). A 5×5×5 cube of interlocking mini-crosswords: rotate the cube, pull a colorized layer, type answers in a 2D press-sheet panel, with "through" words piercing all five layers.
- **Who it's for:** Crossword and puzzle enthusiasts on desktop browsers.
- **Space/industry:** Daily puzzle games — peers: NYT Games, Puzzmo, Crosshare, Down for Across.
- **Project type:** Web app (single-page, canvas-centric).
- **The memorable thing:** THE CUBE YOU CAN SPIN. Every decision serves the moment a visitor grabs the object and turns it.

## Aesthetic Direction
- **Direction:** Risograph print shop — the cube is a collectible riso print object; each layer is one ink pass; solving is completing the print run. Interface pretends to be paper, lead type, and ink.
- **Decoration level:** Intentional — subtle paper grain (SVG turbulence at ~3.5% alpha), hairline rules, registration-mark (⌖) details. No gradients, no glassmorphism, no drop-shadow soup.
- **Mood:** Toy-lust meets morning-paper calm. "Wait — I can touch this?" then a quiet, focused solve.
- **Reference sites:** nytimes.com/crosswords (paper + flat bold color), puzzmo.com (tactile indie newspaper), crosshare.org (the utilitarian baseline to beat).
- **The one rule:** Nothing in the UI may be more saturated than the cube. The five riso hues belong exclusively to the puzzle object and its flattened layer. Chrome stays in ink and paper tones.

## Typography
- **Display/Masthead:** Fraunces (variable; weight 700–900, high optical size) — wonky press-serif; print heritage without NYT cosplay. Layer names use Fraunces italic 600.
- **Clues:** Newsreader italic (400–600) — newspaper DNA, set like classifieds, with Azeret Mono clue numbers.
- **UI/Labels/Data:** Azeret Mono — wide geometric mono; small caps-style tracking (letter-spacing .1–.18em, uppercase) for labels, buttons, colophons.
- **Tile faces (user-selectable, named like ink cartridges):**
  - **Press** — Azeret Mono 600 (default)
  - **Foundry** — Instrument Serif
  - **Studio** — Bricolage Grotesque 600
  - **Terminal** — VT323 (pixel face; render ~1.25× to compensate for its small x-box)
- **Loading:** Google Fonts `<link>` (Fraunces, Newsreader, Azeret Mono, Instrument Serif, Bricolage Grotesque, VT323). Canvas textures must wait for `document.fonts.ready` before stamping letters.
- **Scale:** User size detents 14 / 16 / 18 / 21 pt (default 16) driving `--type-scale`; masthead clamp(34px, 6vw, 56px); clues 14.5–18px; labels 10–11px.

## Color
- **Approach:** Expressive-within-rules. Neutral ink/paper chrome; saturation reserved for the five layer inks.
- **Light mode ("fresh off the press"):** bg `#FAF6EE` · panel `#FFFCF5` · ink `#1A1714` (riso black, never `#000`) · secondary ink `#6B6257` · hairlines ink @ 12% · accent `#FF48B0`.
- **Dark mode ("printed on black stock"):** bg `#17141B` · panel `#211D26` · ink `#F4EDE0` (unbleached paper) · secondary `#9C9489` · hairlines ink @ 14% · accent `#FF6EC0`.
- **The five ink drums** (tile tint / full-strength accent):

  | Pass | Ink | Light tile | Light accent | Dark tile | Dark accent |
  |---|---|---|---|---|---|
  | 1 | Fluoro Pink | `#FFD6EA` | `#FF48B0` | `#52203D` | `#FF6EC0` |
  | 2 | Orange | `#FFE0C2` | `#FF6C2F` | `#4E2A14` | `#FF9147` |
  | 3 | Yellow | `#FFF3B8` | `#FFE800` | `#4A3F12` | `#FFD91A` |
  | 4 | Green | `#CBEED3` | `#00A95C` | `#143A26` | `#2FC97C` |
  | 5 | Blue | `#C9DFF5` | `#0078BF` | `#142F4A` | `#4FA3E8` |

- **Tile letters:** `#1A1714` on light tiles, `#F4EDE0` on dark tiles. Selected cell inverts to full-strength accent with opposing ink — black-on-fluoro-pink is the signature combo. All pairs clear 4.5:1.
- **Blocks:** riso black (`#1A1714`) in light mode; unprinted cream (`#F4EDE0`) in dark mode — blocks read as "no ink here" on black stock.
- **Errors:** NO red X, no semantic red. A wrong letter renders as ink **misregistration** — the letter double-prints slightly offset in the layer accent + ink, snapping into register when corrected.

## Spacing
- **Base unit:** 8px.
- **Density:** Comfortable stage, compact clue columns.
- **Scale:** 2xs(2) xs(4) sm(8) md(16) lg(24) xl(32) 2xl(48) 3xl(64).

## Layout
- **Approach:** Stage + press bed. Left ~60%: grainy paper void where the cube idles with soft studio lighting and an elliptical shadow. Right ~40%: press-sheet panel (layer tabs, 5×5 grid, actions, clue columns). Slim colophon masthead on top.
- **Max content width:** none for the stage (fluid); press sheet 380–440px.
- **Border radius:** tiles 6–8px, cards 10–14px, pills 999px. Radii stay modest — print objects, not bubbles.

## Motion
- **Approach:** Intentional. Motion sells the object; UI itself barely moves.
- **Layer pull:** spring fan-out of layers along the slice axis, ~450ms, ease-out with slight overshoot; other layers desaturate to paper ghosts (~13% opacity).
- **Letters:** stamp in with a fast scale-settle (~120ms).
- **Victory:** the passes slam back into register, then the cube slow-rotates while layers pulse; a Fraunces "Solved" colophon card. Confetti is banned.
- **Reduced motion:** `prefers-reduced-motion` skips springs — states jump.
- **Easing/durations:** enter ease-out, exit ease-in; micro 50–100ms, short 150–250ms, medium 250–450ms.

## Decisions Log
| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-08-01 | Initial system created by /design-consultation | Research (NYT/Puzzmo/Crosshare screenshots) + independent outside-voice proposal ("OVERPRINT") synthesized; user approved proposal and HTML preview in both themes |
| 2026-08-01 | AI mockups skipped | No OpenAI key configured; HTML preview page used instead (`~/.gstack/projects/crossword-3d/designs/overprint-preview.html`) |
| 2026-08-01 | Kept slim header despite outside voice's zero-chrome pitch | User explicitly wants visible theme + font controls |
| 2026-08-01 | Sound design + downloadable victory poster deferred | Stretch goals; not v1 |
| 2026-08-01 | Ink palette extended to 15 drums | User wants cubes up to 15×15×15; drums 6–15 are real riso ink colors (Purple, Red, Teal, Flat Gold, Cornflower, Burgundy, Turquoise, Apricot, Violet, Raspberry) derived from the hand-tuned formula in theme.js; CSS pass vars now generated from JS tokens (closes the dual-source debt for pass colors) |
| 2026-08-01 | "Print shop" section in the overview sheet | Size stepper + regeneration via Datamuse dictionary API (pattern search + definitions-as-clues), on-voice status lines ("Cutting stencils…", "The press jammed") |
| 2026-08-02 | Fill density selector (Thin / Medium / Dense) in the print shop | User wants sparse editions: words float (any start, any length ≥3), unchecked cells allowed, most rows/columns empty. Thin ≈30% letters, Medium ≈52%, Dense = classic packed grid. Buttons reuse the `.axis-btn` pill style (ink/paper chrome, Azeret Mono uppercase) |
| 2026-08-02 | Blank-square markers in the cube OFF by default, "Blanks" pill toggle in the stage controls | With markers on, sparse cubes read as a solid block of grey pips; off, the cube reads as a floating 3D lattice of words you can spin and click directly. Persisted in settings, `aria-pressed` announced |
