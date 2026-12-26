# Vim keys in VS Code

1. Open Extensions (Cmd-Shift-X), search for **Vim** by *vscodevim*, and install it. Or run:
   ```bash
   code --install-extension vscodevim.vim
   ```
2. On a Mac, let held keys repeat, or holding `j` will do nothing. Then restart VS Code:
   ```bash
   defaults write com.microsoft.VSCode ApplePressAndHoldEnabled -bool false
   ```
3. Add this to your settings (Cmd-Shift-P, "Open User Settings (JSON)"):
   ```jsonc
   "vim.incsearch": true,
   "vim.hlsearch": true,
   "vim.useSystemClipboard": false,   // true makes y and p share the Mac clipboard
   "editor.lineNumbers": "relative",  // so you can read off 5j
   "vim.handleKeys": {
     "<C-f>": false                   // leave a Ctrl key to VS Code
   }
   ```

**Need out?** Cmd-Shift-P, then "Vim: Toggle Vim Mode". Turn it off when you are in a hurry and back on after. That is not cheating.

## A gentle first week
| After unit | Turn it on for |
|---|---|
| 4 | Reading code: move with `w b { gg G`, use the mouse when stuck |
| 7 | Small edits: `dd`, `cw`, `p`, `u` |
| 9 | One full hour a day |
| 11 | Leave it on |

## What differs from Vim
- `:w`, `:q`, `:wq`, `:vs`, `:sp`, `:e file` work. `Ctrl-w h/j/k/l` moves between editor groups.
- Undo groups can differ a little from Vim.
- Cmd shortcuts (Cmd-P, Cmd-S, Cmd-C) still work as before.
- `gd` goes to the definition and `gh` shows the hover. You will like both.
