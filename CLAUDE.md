# crossword-3d

A 3D crossword puzzle web app built with Three.js + Vite. A 5×5×5 cube of
interlocking crosswords: rotate the cube, select colorized layers, type answers
in a 2D layer panel, with light/dark themes and adjustable fonts.

## Commands

- `npm run dev` — start the Vite dev server
- `npm run build` — production build
- `npm run validate` — validate `src/data/puzzle.json` against the puzzle rules

## Design System

Always read DESIGN.md before making any visual or UI decisions.
All font choices, colors, spacing, and aesthetic direction are defined there.
Do not deviate without explicit user approval.
In QA mode, flag any code that doesn't match DESIGN.md.

## Testing

- `npm test` runs the Vitest suite in `test/`; `npm run validate` checks the
  puzzle data against rules R1–R9. See TESTING.md for layers and conventions.
- 100% test coverage is the goal — tests make vibe coding safe.
- When writing new functions, write a corresponding test.
- When fixing a bug, write a regression test.
- When adding error handling, write a test that triggers the error.
- When adding a conditional, write tests for BOTH paths.
- Never commit code that makes existing tests fail.

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. When in doubt, invoke the skill.

Key routing rules:
- Product ideas/brainstorming → invoke /office-hours
- Strategy/scope → invoke /plan-ceo-review
- Architecture → invoke /plan-eng-review
- Design system/plan review → invoke /design-consultation or /plan-design-review
- Full review pipeline → invoke /autoplan
- Bugs/errors → invoke /investigate
- QA/testing site behavior → invoke /qa or /qa-only
- Code review/diff check → invoke /review
- Visual polish → invoke /design-review
- Ship/deploy/PR → invoke /ship or /land-and-deploy
- Save progress → invoke /context-save
- Resume context → invoke /context-restore
