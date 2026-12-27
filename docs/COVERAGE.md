# What the game covers

Checked against every lesson in `vimtutor` (Vim 9.1, both chapters) and the everyday parts of `:help quickref`.
"Added" means it was missing until this audit. Levels are named as unit-level.

## vimtutor, chapter 1
| Lesson | Commands | Where | Verdict |
|---|---|---|---|
| 1.1 Moving | `h j k l` | 2-1, 2-2, 2-3 | taught |
| 1.2 Leaving | `:q!` | 1-6, 1-7 | taught |
| 1.3 Deleting a character | `x` | 6-1 | taught |
| 1.4 Inserting | `i` `Esc` | 1-1 | taught |
| 1.5 Appending | `A` | 1-3 | taught |
| 1.6 Editing a file | `:wq` | 1-8 | taught |
| 2.1 to 2.3 Operators and motions | `dw` `d$` `de` | 7-1, 7-3 (`D` for `d$`) | taught |
| 2.4, 2.5 Counts | `2w` `d2w` `3dd` | 2-4, 3-5, 6-3 | taught (`d2w` is accepted, never required) |
| 2.6 Whole lines | `dd` | 6-3 | taught |
| 2.7 Undo | `u` `Ctrl-r` | 6-5, 6-6 | taught |
| 2.7 Undo a line | `U` | | left out: `u` does the job, few people use it |
| 3.1 Put | `p` | 7-4, 7-5 | taught |
| 3.2 Replace one | `r` | 6-2, 6-8 | **added** |
| 3.3, 3.4 Change | `ce` `c$` | 7-2, 7-3 (`C` for `c$`) | taught |
| 4.1 Where am I | `gg` `G` `42G` | 4-3, 4-4 | taught |
| 4.1 File status | `Ctrl-g` | | left out: the line number is always on screen. In [REAL-VIM.md](REAL-VIM.md) |
| 4.2 Search | `/` `?` `n` `N` | 11-1, 11-2, 11-3 | taught |
| 4.2 Jump list | `Ctrl-o` `Ctrl-i` | 15-4, 15-5 | **added** |
| 4.3 Matching bracket | `%` | 5-4 | taught |
| 4.4 Substitute | `:s` `/g` `:%s` `/gc` `:2,4s` | 12-1 to 12-5 | taught |
| 5.1 Shell command | `:!cmd` | | left out: a browser has no shell. In REAL-VIM.md |
| 5.2 Save a copy | `:w name` | 16-5, 16-7 | **added** |
| 5.3 Save part of a file | `v` then `:w name` | | left out: rare. In REAL-VIM.md |
| 5.4 Read a file in | `:r name` | 16-5, 16-7 | **added** (`:r !cmd` needs a shell) |
| 6.1 Open a line | `o` `O` | 1-4 | taught |
| 6.2 Append | `a` | 1-2 | taught |
| 6.3 Replace mode | `R` | 6-7, 6-8 | **added** |
| 6.4 Copy | `y` `yy` | 7-4 | taught |
| 6.5 Options | `:set ic` `:set noic` | 12-6, 12-7 | **added**. `\c` works, but no level asks for it |
| 6.5 Options | `:set hls is` `:noh` | | left out: display only. `:noh` is on the 12-6 card, all are in REAL-VIM.md |
| 7.1 Help | `:help x` | 16-6 | **added**, with a page of our own in place of the manual |
| 7.2 Startup file | vimrc | | left out: needs a real file. A starter one is in REAL-VIM.md |
| 7.3 Completion | `:e` + `Tab` | | left out: needs real folders. In REAL-VIM.md |

## vimtutor, chapter 2
| Lesson | Commands | Where | Verdict |
|---|---|---|---|
| 2.1.1 Named registers | `"a` | 13-1, 13-3, 13-5 | taught |
| 2.1.2 Expression register | `Ctrl-r =` | | left out: not basic |
| 2.1.3 Numbered registers | `"0` | 13-2 | `"0` taught. `"1` to `"9` left out: `u` is the usual way back |
| 2.1.4 Marks | `ma` `` `a `` `'a` | 15-1, 15-2, 15-6 | taught |

## The rest of everyday Vim
| Commands | Where | Verdict |
|---|---|---|
| `I` | 1-3 | taught |
| `:w` `:q` | 1-5, 1-6 | taught |
| `ZZ` `ZQ` | card in 1-8 | **added**: they work, and the card mentions `ZZ` |
| `w b e` `W B E` | 3-1 to 3-6 | taught |
| `0 ^ $` | 4-1, 4-2 | taught |
| `{ }` | 4-5, 4-8 | **added** |
| `Ctrl-d` `Ctrl-u` | 4-6, 4-8 | **added** |
| `zz` (`zt` `zb` on the card) | 4-7, 4-8 | **added** |
| `f F t T ; ,` | 5-1 to 5-3 | taught |
| `~` | 6-2, 6-8 | **added** |
| `J` | 6-4, 6-8 | **added** |
| `cc` `D` `C` `P` | 7-3 to 7-8 | taught |
| `iw aw i" i( i{ i[ ip ap` | 8-1 to 8-7 | taught |
| `.` | 9-1 to 9-5 | taught |
| `v V Ctrl-v` `>` `<` | 10-1 to 10-7 | taught |
| `*` `#` | 11-4, 11-6 | taught |
| `"+` | 13-4, 13-5 | taught |
| `q @ @@` | 14-1 to 14-5 | taught |
| ` `` ` | 15-3 | taught |
| `:e :ls :b` `:sp :vs` `Ctrl-w` | 16-1 to 16-4 | taught |
| `:g/x/d` | | left out: works at a bench, but not basic |
| `s` `S` | | left out: same as `cl` and `cc` |
| `H M L` `Ctrl-f` `Ctrl-b` | | left out: `Ctrl-d` and `zz` cover it. `Ctrl-f` is Find in many browsers |
| `ge` `gv` `gu` `gU` | | left out: handy later, not basic |
| `=` | | left out: depends on the file type |
| `Ctrl-a` `Ctrl-x` | | left out: not basic. `Ctrl-a` is taken in many setups |
| `it` `at` | | left out: only for HTML, and the engine gets them wrong |
| Folds, tabs, quickfix, plugins | | left out: not basic |

Every command marked taught or added has a card with a demo, a level that uses it, and a cheat sheet line. All but `ZZ` have a drill; `:r`, `:w name` and `:help` drill by replaying their level.
