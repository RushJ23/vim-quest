# Brief: Playtest Wick and complete its coverage of Vim basics

**Repo:** RushJ23/vim-quest (private)   **Base branch for the PR:** main   **Work on the existing branch:** devin/vim-basics-audit (it holds this brief)
**Project kind:** learn   **ACU cap:** 25   **Mode:** normal

## Context
Wick is an offline browser game that teaches Vim with real keystrokes: 99 levels in 17 units, daily drills, a cheat sheet, and 17 exercises for real Vim. The owner is a Vim beginner who codes in VS Code. They want it tested properly, and want to be sure it covers everything they need to know of basic Vim. All tests pass, but no person or outside agent has play-tested it. Read `AGENTS.md`, `docs/PLAN.md`, `docs/LEARNING.md`, `src/content/skills.ts` and `src/content/types.ts` first.

## Task
### 1. Coverage audit
Compare what the game teaches with Vim's own `vimtutor` (every lesson) and the everyday commands in `:help quickref`. Write `docs/COVERAGE.md`: a table of command, where it is taught (unit and level), and a verdict of taught / added in this PR / left out, with a reason for each omission. Check that a level really makes the player use the command; being listed is not enough.

The orchestrator read the skill list and believes these are missing. Verify, then add those that are truly missing:
`r`, `J`, `~`, `{` `}`, `Ctrl-d` `Ctrl-u`, `zz`, `Ctrl-o` `Ctrl-i`.
Consider `s`, `R`, `ge`, `gv`, `:noh`, `:help`, `Ctrl-a`; add what a beginner needs weekly and justify the rest as left out. Do not pad the game with rarities.

### 2. Fill the gaps
Each added command gets what existing ones have: a skill entry with a live demo, a guided try and a challenge, a drill, and a cheat sheet line. Place it in the unit where it fits. Existing level ids are keys in the player's save, so append levels or otherwise keep saved progress valid; never renumber silently. A boss should stay last in its unit unless that conflicts with saves; if it does, choose and explain.
If the engine or the game view cannot support a command honestly (scrolling, for instance, needs a page longer than the view), extend it properly, or say so in COVERAGE.md. Do not fake it.

### 3. Playtest
Play in a real browser, as a beginner would, not only by replaying stored solutions. Cover at least: all of units 1-4, one guided level and the boss of every other unit, drills, cheat sheet, lost pages, flame colours, mute, `:hint`, `:restart`, `:solve`, `:map`, losing to a boss, and reload in the middle of progress. Try wrong keys, other valid solutions, holding keys down, Esc spam, clicking, and window sizes 1024x700, 1280x800 and 1920x1080.
Look for: instructions that are unclear or wrong Vim, commands needed before they are taught, valid solutions rejected, unfair bosses, unreadable text, console errors.
Run several practice exercises in real Vim. Also try one in Neovim (`VIM_CMD=nvim`), and check the steps in `docs/VSCODE.md` as far as your machine allows.
Fix what you find. Add a regression test for each logic bug. Record findings in `docs/PLAYTEST.md`: what you did, what you found, fixed or not.

## Acceptance criteria
- [ ] `docs/COVERAGE.md` accounts for every vimtutor lesson, with no unexplained gap
- [ ] Every added command has a card, guided try, challenge, drill and cheat sheet entry
- [ ] Every level is solvable at par, checked against real vim as existing tests do
- [ ] A save made before this change still loads with its progress (test it)
- [ ] `npm run lint`, `npm test`, `npm run build` and `npm run e2e` pass; CI green
- [ ] README, PLAN.md and other counts of levels and commands are correct

## Constraints
- Original content only. Do not copy Vim Adventures' story, characters, art or levels, and do not copy vimtutor's text.
- Match the existing voice: short, plain, a little dry.
- Offline and free: no services, API keys or secrets. No deploy, no GitHub Pages, keep the repo private.
- Do not weaken, skip or delete tests to get green.
- The PR may exceed the usual 600 lines, since level content is bulky. Keep commits separated by topic.

## Testing in your environment
Node 22.13+, `vim` and Neovim via apt, `npm ci`, `npx playwright install --with-deps chromium`, `npm run dev`. After changing a trek, run `ONLY=<level id> npm run golf` to refresh its solution.

## Deliverable
Open ONE PR against `main` titled "Playtest and complete the Vim basics". The description must contain: summary; exact test commands and results; screenshots of each new level kind and each visual fix; decisions; anything you did not test or could not fix.
Do not merge it. You may use child sessions for independent parts, combined into this one PR.
If blocked, say so and stop. Otherwise make reasonable choices and keep going.
