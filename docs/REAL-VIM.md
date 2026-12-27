# From the game to the real thing

Things a browser cannot teach. Ten minutes, in a terminal.

## Two traps
- **Ctrl-w in the game.** Some browsers on Windows and Linux close the tab on Ctrl-w and will not let a page stop them. If yours does, skip 16-3 or use a Mac.
- **Ctrl-z in Vim** does not undo. It parks Vim in the background. Type `fg` to bring it back.

## Worth trying once
| Type | What happens |
|---|---|
| `Ctrl-g` | File name, line, how far down you are |
| `:!ls` | Runs a shell command, then Enter brings you back |
| `:r !date` | Puts a command's output in your file |
| `:e ` then `Tab` | Completes file names. `Ctrl-d` lists them |
| `:help Ctrl-o` | The manual. `:q` closes it |
| `V`, move, `:w part.txt` | Saves only the lines you selected |
| `:noh` | Clears search highlights until the next search |

## A small vimrc
Vim starts plain. Put this in `~/.vimrc` (Neovim: `~/.config/nvim/init.vim`):
```vim
syntax on
filetype plugin indent on
set number            " line numbers, for 42G
set hlsearch incsearch
set ignorecase smartcase   " capitals only matter when you type one
set scrolloff=3       " keep a little room above and below
set expandtab shiftwidth=4
set hidden            " leave a changed file without saving first
```

## Then
Run `vimtutor`. You will know most of it, which is a nice half hour.
The game's own exercises for real Vim are `npm run practice`.
