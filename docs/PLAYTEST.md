# Playtest, December 2026

Played by Claude with a scripted Chromium (Playwright), looking at screenshots. **No person has played this version yet**, so "is it fun" and "is it clear" are still open questions.

## What was done
- All 114 levels, start to finish, in a browser at par, with the locks between levels on.
- 35 random keys on each level in the browser, and 150 on each in the unit tests, several rounds.
- 42 other ways to win: clumsy ones, other commands, a different order.
- The first level as a newcomer: wrong keys, Esc many times, clicking, `:restart` by mouse, reload.
- Held keys, `:hint`, `:solve` and stopping it, `:map`, mute, lost pages, flame colours, cheat sheet, losing to a boss.
- Nine new kinds of drill, and the levels that stand in for the other three. Four of these were watched in the browser.
- Every level and card at 1024x700, 1280x800 and 1920x1080, checked for overlap and overflow.
- The scrolling rules against real Vim 9.1 in a terminal.
- `npm run practice` typed into real Vim 9.1: exercises 3, 9, 14, 16, 18, 19, and 6 done wrong on purpose. All 19 are also solved in real Vim by the tests.

## Found and fixed
| Problem | Test |
|---|---|
| Searches, `*` and `:s` ignored capitals | engine |
| `J`, `R` with Backspace, `5rx`, `~`, `}`, `d}`, `dG`, `dap`, undo cursor differed from Vim | engine |
| After a review: `9}` past the end, undo column, `O` indent, `cw` on an empty line, `ved` at a line end, `>` on empty lines | engine |
| `:w! name` did not update a file that was already open | game |
| `\c` in a pattern threw an error | engine |
| Crash: going back with `Ctrl-o` after opening another file | fuzz |
| Crash: `@x` on a register that was yanked, not recorded | fuzz |
| Crash: `#` on a `-`; errors while typing a pattern such as `/(` | engine, fuzz |
| `ZZ` did nothing | other-ways |
| The map said "1 due", then refused to start drills | e2e |
| An unknown `:command` got no answer while moving | e2e |
| `:help` drew its page over the window below | seen in screenshots |
| The card in 4-5 was taller than a 1024x700 window | layout sweep |
| "1 left" under the lantern was hard to read on top of text | seen in screenshots |

## Not fixed
- Ctrl-w closes the tab in some browsers on Windows and Linux. See [REAL-VIM.md](REAL-VIM.md).

## Not tested
- Neovim and VS Code: neither is installed here. [VSCODE.md](VSCODE.md) is unchecked.
- Firefox, Safari, Windows and Linux desktops, keyboards other than US.
- Sound, by ear.
