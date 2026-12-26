# Wick (vim-quest)

[![CI](https://github.com/RushJ23/vim-quest/actions/workflows/ci.yml/badge.svg)](https://github.com/RushJ23/vim-quest/actions/workflows/ci.yml)

A browser game that teaches Vim by playing it. You are the last flame in a dark archive, and the only way to move is with real Vim keys. Free, offline, no account.

![A tide level, then recording a macro](docs/img/play.gif)

## Play
Needs Node 22.13 or newer.
```bash
npm ci
npm run dev
```
Progress is saved in your browser. Five or ten minutes a day is plenty.

Already know some Vim? Press `U` on the map to open every room.

## What is in it
- **99 levels in 17 units**, from `i` and `:wq` to macros, marks and splits. Each new command gets a short card with a live demo, a guided try, then a challenge.
- **Two kinds of level.** In a *trek* the page is the world: collect embers, avoid ink, reach the lantern. At a *bench* you edit a messy page until it matches the clean one.
- **Bosses** with a budget of keys, and rising ink.
- **Par for every level.** Match it for three sparks. Afterwards you see the shortest route we know, and can watch it played.
- **Daily drills** with fresh text. Commands you miss or take too long over come back sooner.
- **A cheat sheet** that fills in as you learn, flame colours to unlock, and a lost page of true Vim lore in every unit.

| | |
|---|---|
| ![Trek](docs/img/trek.png) | ![Boss](docs/img/boss.png) |
| ![Map](docs/img/map.png) | ![New command card](docs/img/card.png) |

During a level, type `:hint`, `:restart`, `:solve`, `:mute` or `:map`.

## Practise in real Vim
```bash
npm run practice      # list the 17 exercises, one per unit
npm run practice 9    # open number 9 in vim, then check it and count your keys
npm run check 9       # check your last attempt again
```
For Neovim: `VIM_CMD=nvim npm run practice 9`.

To use Vim keys in VS Code, see [docs/VSCODE.md](docs/VSCODE.md).

## How it works
Every key goes to one Vim engine (CodeMirror 6 with `@replit/codemirror-vim`, plus fixes in `src/engine/patches.ts`). The tests hold it to the real thing:
- the same keys are replayed in the installed `vim` and the results compared;
- every level's stored solution is replayed and must win at par;
- Playwright plays all 99 levels in a browser with real key presses.

```bash
npm test            # unit tests, compared with real vim if it is installed
npm run e2e         # needs: npx playwright install chromium
npm run golf        # search for the shortest trek solutions again (several minutes)
```
More in [docs/LEARNING.md](docs/LEARNING.md).
