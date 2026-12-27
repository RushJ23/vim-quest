# vim-quest: Plan

## Goal
A free, offline browser game that teaches Vim by playing. Every input is a real Vim keystroke.

## Milestones
| # | Milestone | Status |
|---|-----------|--------|
| 1 | Vim engine wrapper, all 17 units of content, game rules, par solver, tests against real vim | done |
| 2 | The game: scenes, treks, benches, bosses, map, drills, cheat sheet, save, sound, Playwright | done |
| 3 | Real-Vim practice pack, VS Code guide, README | done |
| 4 | Vim basics audit: 15 levels, 12 commands, engine fixes, playtest ([coverage](COVERAGE.md), [playtest](PLAYTEST.md)) | done |

Built directly by Claude (Devin was out of quota).

## Decisions
- **One engine.** Treks and edits both run on CodeMirror 6 + `@replit/codemirror-vim`, so motions are never re-implemented for play. `src/engine/patches.ts` fixes the places where it differs from Vim.
- **Real vim is the judge.** `tests/` replays the same keys in the installed `vim` binary and compares buffers.
- **Par = length of the stored solution.** Trek solutions come from a solver (`npm run golf`), edit solutions are hand-written.
- **You are a flame.** The block cursor is Wick, the last flame in a dark archive. Original world, no assets from anywhere else.

- **Old saves move.** Version 2 of the save maps old level numbers to new ones (`MOVED` in `src/game/save.ts`).

## Known gaps
- Ctrl-o stays within one file. In Vim it can take you back to another one.
- Engine: `&` in a `:s` replacement and tag objects (`it`, `at`) differ from Vim. The cursor after `:g` or `:d` can too. None of these are taught in the game.
- `:set invic`, the `I` flag of `:s` and `\C` in a pattern do nothing. After `:set ic`, search again before `n`.
- `:w! name` works even while that file is open. Vim says E139.
- `daw` on an empty line, `v$d`, and the cursor after redo, or after undoing a `.`, can differ slightly.
- `:saveas` and a line number before `:r` (`:0r`) are not there.
- After a macro, `.` can repeat an older change.
- Needs a keyboard and a window at least about 1000 px wide.
