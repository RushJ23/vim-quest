/**
 * Every Vim command the game teaches, in teaching order.
 *
 * One list feeds the intro cards, the cheat sheet, the daily drills and the set of keys that
 * are "lit" in treks. `demo` is played live by the real engine on the intro card.
 */
export interface Skill {
  id: string;
  unit: number;
  /** How the command is written, e.g. "ci\"". */
  keys: string;
  name: string;
  /** One punchy line, plus why it is worth knowing. */
  what: string;
  /** Memory hook. */
  hook: string;
  demo: { text: string; at?: [number, number]; keys: string; view?: number };
  /** Motions this unlocks in treks. {c} stands for any character. */
  moves?: string[];
}

const s = (
  unit: number, id: string, keys: string, name: string, what: string, hook: string,
  demo: Skill['demo'], moves?: string[],
): Skill => ({ id, unit, keys, name, what, hook, demo, moves });

export const SKILLS: Skill[] = [
  // 1 modes
  s(1, 'i', 'i', 'Insert before', 'Vim starts in Normal mode, where keys are commands. Press i and they become letters.', 'i for insert', { text: 'amp', keys: 'il<Esc>' }),
  s(1, 'esc', 'Esc', 'Back to Normal', 'Finished typing? Esc takes you home to Normal mode. When lost, press Esc.', 'Escape the typewriter', { text: 'wick', keys: 'ia <Esc>' }),
  s(1, 'a', 'a', 'Append after', 'Like i, but starts typing after the cursor.', 'a for append (after)', { text: 'lam', at: [0, 2], keys: 'ap<Esc>' }),
  s(1, 'I', 'I', 'Insert at line start', 'Jump to the first character of the line and type.', 'Big I, big jump', { text: 'burns low', at: [0, 6], keys: 'IIt <Esc>' }),
  s(1, 'A', 'A', 'Append at line end', 'Jump to the end of the line and type. You will use this one constantly.', 'Big A, all the way to the end', { text: 'light', keys: 'A up<Esc>' }),
  s(1, 'o', 'o', 'Open line below', 'Make a new line under this one and start typing.', 'o drops below', { text: 'one', keys: 'otwo<Esc>' }),
  s(1, 'O', 'O', 'Open line above', 'Make a new line over this one and start typing.', 'Big O floats up', { text: 'two', keys: 'Oone<Esc>' }),
  s(1, 'w-cmd', ':w', 'Write', 'A colon opens the command line. :w Enter saves the file.', 'w for write', { text: 'saved', keys: ':w<CR>' }),
  s(1, 'q-cmd', ':q', 'Quit', 'Close the file. Vim refuses if you have unsaved changes.', 'q for quit', { text: 'bye', keys: ':q<CR>' }),
  s(1, 'wq-cmd', ':wq', 'Write and quit', 'Save, then leave. Commands stack. ZZ does the same without the colon.', 'write + quit', { text: 'done', keys: ':wq<CR>' }),
  s(1, 'q!-cmd', ':q!', 'Quit, drop changes', 'Leave and throw away your edits. The ! means "I am sure".', 'Slam the door', { text: 'oops', keys: ':q!<CR>' }),

  // 2 hjkl
  s(2, 'hl', 'h l', 'Left and right', 'h goes left, l goes right. Your fingers never leave the home row.', 'h is the left key, l is the right key', { text: 'flicker', at: [0, 2], keys: 'lllhh' }, ['h', 'l']),
  s(2, 'jk', 'j k', 'Down and up', 'j goes down, k goes up.', 'j has a hook that hangs down', { text: 'top\nmid\nlow', keys: 'jjkk' }, ['j', 'k']),
  s(2, 'count', '3l 5j', 'Counts', 'Put a number in front of a command to repeat it. 5j is five j in two keys.', 'Number first, then the verb', { text: 'abcdefgh\n\n\nend', keys: '5l3j' }, []),

  // 3 words
  s(3, 'w', 'w', 'Next word', 'Hop to the start of the next word. Punctuation counts as its own word.', 'w for word', { text: 'dust.falls on oak', keys: 'wwww' }, ['w']),
  s(3, 'b', 'b', 'Back a word', 'Hop back to the start of a word.', 'b for back', { text: 'old oak shelf', at: [0, 11], keys: 'bbb' }, ['b']),
  s(3, 'e', 'e', 'End of word', 'Hop to the last letter of a word. Great before a (append).', 'e for end', { text: 'old oak shelf', keys: 'eee' }, ['e']),
  s(3, 'WBE', 'W B E', 'Big words', 'Same hops, but only spaces count as gaps. foo.bar() is one WORD.', 'Shout to jump further', { text: 'lib/a.ts(x) next/one.md', keys: 'WEB' }, ['W', 'B', 'E']),

  // 4 lines
  s(4, '0$', '0 $', 'Line start and end', '0 goes to the very first column, $ to the last character.', '$ ends the line, as in regex', { text: '  long, long hall', at: [0, 6], keys: '$0' }, ['0', '$']),
  s(4, '^', '^', 'First real character', 'Goes to the first character that is not a space. The one you want in code.', '^ starts the line, as in regex', { text: '    return x', at: [0, 11], keys: '^' }, ['^']),
  s(4, 'gg', 'gg G', 'Top and bottom', 'gg goes to the first line, G to the last.', 'G for ground', { text: 'roof\na\nb\nfloor', keys: 'Ggg' }, ['gg', 'G']),
  s(4, 'nG', '7G', 'Go to line', 'A count before G goes to that line. Compilers give you line numbers. This is how you use them.', 'Number, then Go', { text: 'one\ntwo\nthree\nfour', keys: '3G' }, []),
  s(4, '{}', '{ }', 'Blank line to blank line', '} jumps down to the next blank line, { up to the last one. Code comes in blocks, so this is a fast way through it.', 'Curly like the blocks it skips', { text: 'a\na\n\nb\nb\n\nc', keys: '}}{' }, ['{', '}']),
  s(4, 'C-d', 'Ctrl-d Ctrl-u', 'Half a page', 'Ctrl-d moves down half a screen, Ctrl-u up. You keep your place, because half of what you saw is still there.', 'd for down, u for up', { text: 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\nten', keys: '<C-d><C-d><C-u>', view: 5 }, ['<C-d>', '<C-u>']),
  s(4, 'zz', 'zz', 'Centre the screen', 'Your cursor stays put and the page slides, until your line is in the middle. zt puts it at the top, zb at the bottom.', 'Your eyes can rest: zz', { text: 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight\nnine\nten', keys: 'jjjjjzz', view: 5 }, ['zz', 'zt', 'zb']),

  // 5 find
  s(5, 'f', 'f{c} F{c}', 'Find a character', 'f then a character flies to its next match on this line. F looks backwards.', 'f for find', { text: 'a needle, a stitch', keys: 'f,F ' }, ['f{c}', 'F{c}']),
  s(5, 't', 't{c} T{c}', 'Till a character', 'Like f, but lands just before the match. Useful with d and c later.', 't for till', { text: 'call(first, second)', keys: 't,t)' }, ['t{c}', 'T{c}']),
  s(5, ';', '; ,', 'Repeat the find', '; repeats the last f F t T. A comma repeats it the other way.', '; is easy to mash', { text: 'a,b,c,d', keys: 'f,;;,' }, [';', ',']),
  s(5, '%', '%', 'Matching bracket', 'Jump between matching ( ), [ ] and { }.', 'Two circles, one slash: a pair', { text: 'if (a (b) c) go', at: [0, 3], keys: '%%' }, ['%']),

  // 6 delete / undo
  s(6, 'x', 'x', 'Delete a character', 'Removes the character under the cursor. 3x removes three.', 'x it out', { text: 'flaame', at: [0, 2], keys: 'x' }),
  s(6, 'r', 'r{c}', 'Replace one character', 'r and a letter swaps the one under the cursor. You never leave Normal mode.', 'r for replace', { text: 'lomp', at: [0, 1], keys: 'ra' }),
  s(6, '~', '~', 'Flip the case', 'Turns a into A and A into a, then steps right. 4~ does four.', 'A wave, up and down', { text: 'wick', keys: '~' }),
  s(6, 'dd', 'dd', 'Delete a line', 'Removes the whole line. 3dd removes three.', 'Double d, whole line', { text: 'keep\njunk\nkeep', at: [1, 0], keys: 'dd' }),
  s(6, 'J', 'J', 'Join lines', 'Pulls the next line up on to the end of this one, with a single space between.', 'J for join', { text: 'one\n  two\nthree', keys: 'JJ' }),
  s(6, 'u', 'u', 'Undo', 'Takes back the last change. Press again to go further. Experiment freely.', 'u for undo', { text: 'precious', keys: 'xxuu' }),
  s(6, 'C-r', 'Ctrl-r', 'Redo', 'Undid too far? Ctrl-r brings the change back.', 'r for redo', { text: 'precious', keys: 'xu<C-r>' }),
  s(6, 'R', 'R', 'Type over', 'Replace mode: what you type covers what was there, so columns stay in line. Backspace puts the old letters back.', 'Big R keeps replacing', { text: '| open |', at: [0, 2], keys: 'Rshut<Esc>' }),

  // 7 operators
  s(7, 'd', 'd{motion}', 'Delete over a motion', 'd waits for a motion, then deletes what it crosses. dw, d$, dt) all just work.', 'Verb + distance', { text: 'burn this word', at: [0, 5], keys: 'dw' }),
  s(7, 'c', 'c{motion}', 'Change', 'Delete over a motion and start typing. cw replaces a word.', 'c for change', { text: 'cold flame', keys: 'cwwarm<Esc>' }),
  s(7, 'DC', 'D C', 'To the end of line', 'D deletes to the end of the line, C changes to the end.', 'Short for d$ and c$', { text: 'keep // drop this', at: [0, 4], keys: 'D' }),
  s(7, 'y', 'y{motion} yy', 'Yank (copy)', 'y copies over a motion. yy copies the line.', 'Yank it off the shelf', { text: 'echo', keys: 'yyp' }),
  s(7, 'p', 'p P', 'Put (paste)', 'p pastes after the cursor, P before. Deleted text pastes too, so dd then p moves a line.', 'p for put', { text: 'two\none', keys: 'ddp' }),
  s(7, 'cc', 'cc', 'Change the line', 'Doubling a verb means "this whole line". cc, dd, yy.', 'Double it for the line', { text: 'wrong words', keys: 'ccright<Esc>' }),

  // 8 text objects
  s(8, 'iw', 'iw aw', 'A word, from anywhere', 'After a verb: iw is the word you are in, aw also takes a space. No need to be at the start.', 'inner word, a word', { text: 'the wrong word', at: [0, 6], keys: 'ciwright<Esc>' }),
  s(8, 'i"', 'i" a"', 'Inside quotes', 'ci" replaces what is between the quotes. a" takes the quotes too. Works with \' and ` as well.', 'inside "', { text: 'say("bye")', at: [0, 6], keys: 'ci"hi<Esc>' }),
  s(8, 'i(', 'i( i[ i{', 'Inside brackets', 'di( empties the brackets, even nested or many lines long. Also a( and friends.', 'inside (', { text: 'f(a, g(b))', at: [0, 3], keys: 'di(' }),
  s(8, 'ip', 'ip ap', 'A paragraph', 'A block of lines with no blank line. dap removes a paragraph and the gap after it.', 'inner paragraph', { text: 'a\na\n\nb', keys: 'dap' }),

  // 9 dot
  s(9, '.', '.', 'Repeat last change', 'The dot does your last change again, right here. Change once, dot, dot, dot.', 'The smallest key does the most work', { text: 'a\nb\nc', keys: 'A;<Esc>j.j.' }),

  // 10 visual
  s(10, 'v', 'v', 'Visual', 'Select with motions, then act on the selection. Good when you want to see it first.', 'v for visual', { text: 'cut the middle out', at: [0, 4], keys: 'veed' }),
  s(10, 'V', 'V', 'Visual line', 'Select whole lines at once.', 'Big V, whole lines', { text: 'a\nb\nc\nd', at: [1, 0], keys: 'Vjd' }),
  s(10, 'C-v', 'Ctrl-v', 'Visual block', 'Select a rectangle. Then I types on every row, d cuts the column, c changes it.', 'A column cutter', { text: 'one\ntwo\nsix', keys: '<C-v>jjI- <Esc>' }),
  s(10, '>', '> <', 'Indent', '>> shifts a line right, << left. With a selection, > shifts all of it.', 'The arrows point the way', { text: 'if x {\ny\nz\n}', at: [1, 0], keys: 'Vj>' }),

  // 11 search
  s(11, '/', '/text', 'Search forward', 'Type / and a pattern, then Enter. The quickest way across a big file.', 'A slash through the pages', { text: 'dust\nmore dust\na lamp', keys: '/lamp<CR>' }, ['/']),
  s(11, '?', '?text', 'Search backward', 'The same, upwards.', 'Look back and wonder?', { text: 'a lamp\nmore dust\ndust', at: [2, 0], keys: '?lamp<CR>' }, ['?']),
  s(11, 'n', 'n N', 'Next match', 'n goes to the next match, N to the previous one.', 'n for next', { text: 'moth x moth x moth', keys: '/moth<CR>nN' }, ['n', 'N']),
  s(11, '*', '* #', 'Search this word', '* searches for the word under the cursor. # searches backwards. No typing at all.', 'A star on this word', { text: 'key = 1\nx = 2\nuse(key)', keys: '*' }, ['*', '#']),

  // 12 substitute
  s(12, ':s', ':s/a/b/', 'Substitute', 'Replace the first match on this line.', 's/old/new/', { text: 'red ink, red pen', keys: ':s/red/blue/<CR>' }),
  s(12, ':s-g', ':s/a/b/g', 'Every match on the line', 'The g flag replaces them all, not just the first.', 'g for greedy', { text: 'red ink, red pen', keys: ':s/red/blue/g<CR>' }),
  s(12, ':%s', ':%s/a/b/g', 'The whole file', '% means every line. You can also give a range, like :2,5s.', '% is 100% of the file', { text: 'red\nred red\nred', keys: ':%s/red/blue/g<CR>' }),
  s(12, ':s-c', ':%s/a/b/gc', 'Ask me first', 'The c flag stops at each match. Answer y or n.', 'c for confirm', { text: 'cat cat cat', keys: ':s/cat/dog/gc<CR>yny' }),
  s(12, ':set', ':set ic', 'Ignore capitals', 'Searches care about capitals. :set ic makes them stop, :set noic undoes that. More switches: :set nu for line numbers, and :noh to clear old highlights.', 'ic for ignore case', { text: 'Lamp LAMP', keys: ':set ic<CR>:s/lamp/wick/g<CR>' }),

  // 13 registers
  s(13, '"a', '"ay "ap', 'Named registers', 'Put "a before a yank, delete or put to use drawer a. There are 26 drawers.', 'Open drawer a, then act', { text: 'one\ntwo\nthree', keys: '"ayyjdd"ap' }),
  s(13, '"0', '"0p', 'The last yank', 'Deletes overwrite what p pastes. Your last yank is still safe in register 0.', '0 deletes can touch it', { text: 'new old', keys: 'yiwwdiw"0P' }),
  s(13, '"+', '"+y "+p', 'System clipboard', 'The + register is the clipboard you share with your browser and other apps.', '+ connects to the outside', { text: 'copy me', keys: '"+yiw$"+p' }),

  // 14 macros
  s(14, 'q', 'qa ... q', 'Record a macro', 'qa records every key you press into register a. q stops.', 'q for quill: it writes down what you do', { text: 'a\nb', keys: 'qaA;<Esc>jq' }),
  s(14, '@', '@a', 'Play a macro', '@a replays the keys. 20@a replays them twenty times and stops at the first failure.', '@ the point of need', { text: 'a\nb\nc\nd', keys: 'qaA;<Esc>jq3@a' }),
  s(14, '@@', '@@', 'Play it again', 'Repeats the last macro you played.', 'Double tap', { text: 'a\nb\nc', keys: 'qaA;<Esc>jq@a@@' }),

  // 15 marks
  s(15, 'm', 'ma', 'Set a mark', 'Ties a ribbon named a to this exact spot.', 'm for mark', { text: 'here\nthere', at: [0, 2], keys: 'maj' }, ['m{c}']),
  s(15, '`', '`a \'a', 'Go to a mark', '`a returns to the exact spot. \'a goes to the start of that line.', 'Backtick is precise, quote is roomy', { text: '  here\nthere\nfar', at: [0, 4], keys: 'maG`aG\'a' }, ['`{c}', '\'{c}']),
  s(15, '``', '``', 'Back where I was', 'After a big jump, `` takes you back. Press again to swap.', 'There and back', { text: 'start\n\n\nend', at: [0, 3], keys: 'G````' }, ['`{c}']),
  s(15, 'C-o', 'Ctrl-o Ctrl-i', 'Older, newer', 'Vim remembers every big jump. Ctrl-o walks back through them, Ctrl-i forward again.', 'o for older, i is right beside it', { text: 'start\n\n\nend', at: [0, 3], keys: 'Ggg<C-o><C-o><C-i>' }, ['<C-o>', '<C-i>']),

  // 16 buffers and windows
  s(16, ':e', ':e file', 'Edit another file', 'Opens a file in this window. The old one stays loaded as a buffer.', 'e for edit', { text: 'a.txt', keys: ':e b.txt<CR>' }),
  s(16, ':ls', ':ls :b', 'List and switch', ':ls lists open buffers. :b2 or :b name switches. :bn goes to the next.', 'ls, like the shell', { text: 'a.txt', keys: ':ls<CR>' }),
  s(16, ':sp', ':sp :vs', 'Split the window', ':vs file opens it side by side, :sp one above the other.', 'vs for side versus side', { text: 'a.txt', keys: ':vs<CR>' }),
  s(16, 'C-w', 'Ctrl-w {hjkl}', 'Move between windows', 'Ctrl-w then a direction moves to that window. Ctrl-w w cycles. :q closes one.', 'w for window, hjkl as always', { text: 'a.txt', keys: ':vs<CR>' }),
  s(16, ':r', ':r file', 'Read a file in', 'Puts the text of another file under your line.', 'r for read', { text: 'above\nbelow', keys: ':r b.txt<CR>' }),
  s(16, ':w-name', ':w name', 'Save a copy', 'Writes the text to a new file. You stay in the old one.', 'write, to there', { text: 'draft', keys: ':w copy.txt<CR>' }),
  s(16, ':help', ':help x', 'Ask Vim', 'The whole manual is built in. :help J explains J, :help :w explains :w. It opens in a split, so :q closes it.', 'Help is one colon away', { text: 'lost', keys: ':help J<CR>' }),
];

export const SKILL = new Map(SKILLS.map((k) => [k.id, k]));
export function skill(id: string): Skill {
  const found = SKILL.get(id);
  if (!found) throw new Error(`No skill called ${id}`);
  return found;
}
