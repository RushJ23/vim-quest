# Wick (vim-quest)

[![CI](https://github.com/RushJ23/vim-quest/actions/workflows/ci.yml/badge.svg)](https://github.com/RushJ23/vim-quest/actions/workflows/ci.yml)

A browser game that teaches Vim by playing it. You are the last flame in a dark archive, and the only way to move is with real Vim keys. Free, no account.

![A tide level, then recording a macro](docs/img/play.gif)

## Play
**[Play it in your browser](https://rushj23.github.io/vim-quest/)**. Nothing to install. You need a keyboard and a wide window.

To run it on your own machine, you need Node 22.13 or newer:
```bash
npm ci
npm run dev
```
Progress is saved in your browser. Five or ten minutes a day is plenty.

Already know some Vim? Press `U` on the map to open every room.

## What is in it
- **114 levels in 17 units**, from `i` and `:wq` to macros, marks and splits. [What is covered, and what is not](docs/COVERAGE.md). Each new command gets a short card with a live demo, a guided try, then a challenge.
- **Two kinds of level.** In a *trek* the page is the world: collect embers, avoid ink, reach the lantern. At a *bench* you edit a messy page until it matches the clean one.
- **Bosses** with a budget of keys, and rising ink.
- **Par for every level.** Match it for three sparks. Afterwards you see the shortest route we know, and can watch it played.
- **Daily drills** with fresh text. Commands you miss or take too long over come back sooner.
- **A cheat sheet** that fills in as you learn, flame colours to unlock, and a lost page of true Vim lore in every unit.

| | |
|---|---|
| ![Trek](docs/img/trek.png) | ![Boss](docs/img/boss.png) |
| ![A page taller than the window](docs/img/moonbeam.png) | ![Small repairs](docs/img/proofreader.png) |
| ![Map](docs/img/map.png) | ![New command card](docs/img/card.png) |

During a level, type `:hint`, `:restart`, `:solve`, `:mute` or `:map`.

## Practise in real Vim
```bash
npm run practice      # list the 19 exercises
npm run practice 9    # open number 9 in vim, then check it and count your keys
npm run check 9       # check your last attempt again
```
For Neovim: `VIM_CMD=nvim npm run practice 9`.

Moving on to the real editor: [docs/REAL-VIM.md](docs/REAL-VIM.md). Vim keys in VS Code: [docs/VSCODE.md](docs/VSCODE.md).

## How it works
Every key goes to one Vim engine (CodeMirror 6 with `@replit/codemirror-vim`, plus fixes in `src/engine/patches.ts`). The tests hold it to the real thing:
- the same keys are replayed in the installed `vim` and the results compared;
- random keys are thrown at every level, and none may crash it;
- every level's stored solution is replayed and must win at par;
- Playwright plays all 114 levels in a browser with real key presses.

```bash
npm test            # unit tests, compared with real vim if it is installed
npm run e2e         # needs: npx playwright install chromium
npm run golf        # search for the shortest trek solutions again (several minutes)
```
More in [docs/LEARNING.md](docs/LEARNING.md).
