# vim-quest: Plan

## Goal
A free, offline browser game that teaches Vim by playing. Every input is a real Vim keystroke.

## Milestones
| # | Milestone | Status |
|---|-----------|--------|
| 1 | Vim engine wrapper, all 17 units of content, game rules, par solver, tests against real vim | done |
| 2 | The game: scenes, treks, benches, bosses, map, save, sound, Playwright | in progress |
| 3 | Daily drills, cheat sheet, real-Vim practice pack, VS Code guide, README | todo |

Built directly by Claude (Devin was out of quota).

## Decisions
- **One engine.** Treks and edits both run on CodeMirror 6 + `@replit/codemirror-vim`, so motions are never re-implemented for play. `src/engine/patches.ts` fixes the places where it differs from Vim.
- **Real vim is the judge.** `tests/` replays the same keys in the installed `vim` binary and compares buffers.
- **Par = length of the stored solution.** Trek solutions come from a solver (`npm run golf`), edit solutions are hand-written.
- **You are a flame.** The block cursor is Wick, the last flame in a dark archive. Original world, no assets from anywhere else.
