import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../src/content';
import { parseKeys } from '../src/engine/keys';
import { installClipboard, resetVim } from '../src/engine/pane';
import { BenchRun } from '../src/game/bench';
import { allowedMoves } from '../src/game/moves';
import { TrekRun } from '../src/game/trek';

/** Ways a learner might really play a level: clumsier than par, or just different. All must win. */
const WAYS: [string, string, string][] = [
  ['1-1', 'typing at both ends', 'il<Esc>'],
  ['1-1', 'a typo, then Backspace', 'ix<BS>l<Esc>'],
  ['1-1', 'Esc more than once', '<Esc><Esc>il<Esc><Esc>'],
  ['1-2', 'i instead of a', 'a<Esc>ae<Esc>'],
  ['1-3', 'the end first', 'A, friend<Esc>IMind <Esc>'],
  ['1-4', 'the last line first', 'jothree<Esc>kkOone<Esc>'],
  ['1-5', 'saving twice', 'A.<Esc>:w<CR>:w<CR>'],
  ['1-7', 'plain :q first', ':q<CR>:q!<CR>'],
  ['1-8', ':x for :wq', 'iW<Esc>A first<Esc>oTilde was second<Esc>:x<CR>'],
  ['1-8', 'ZZ for :wq', 'iW<Esc>A first<Esc>oTilde was second<Esc>ZZ'],
  ['1-7', 'ZQ for :q!', 'ZQ'],
  ['1-8', ':w then :q', 'iW<Esc>A first<CR>Tilde was second<Esc>:w<CR>:q<CR>'],
  ['4-5', 'line numbers', '3G10G6G'],
  ['4-6', 'line numbers', '11G21G16G'],
  ['4-7', 'the far one first', '9G<C-d>15Gzz9Gzz$'],
  ['4-8', 'with half pages', '}}}}G20Gzz}jj'],
  ['6-1', 'an extra x and u', 'xxufnx'],
  ['6-2', 'the long way, with x and i', 'xiT<Esc>foxia<Esc>'],
  ['6-3', 'one at a time', 'ddjdddddd'],
  ['6-4', 'one count', '3J'],
  ['6-7', 'with r', 'rslrhlrulrt<Esc>jbrglrllrolrw'],
  ['6-8', 'with x and i', '~w~jJJ$hrej^wR1204<Esc>llR77<Esc>'],
  ['7-1', 'with counts', 'd2wWdf,x'],
  ['7-2', 'ce', 'cewarm<Esc>'],
  ['7-4', 'one at a time', 'yypp'],
  ['7-5', 'P from above', 'jddkP2jddp'],
  ['8-2', 'the plain way', '0f"lct"hello<Esc>f\'lct\'Wick<Esc>'],
  ['8-4', 'dip and dd', 'dipdd'],
  ['9-1', 'without the dot', 'A;<Esc>jA;<Esc>jA;<Esc>jA;<Esc>'],
  ['10-2', 'without V', '2ddp'],
  ['10-5', 'x instead of d', '<C-v>2j5lx'],
  ['11-5', 'with :g', ':g/TODO/d<CR>'],
  ['12-1', ':%s', ':%s/red/blue/<CR>'],
  ['12-6', 'a pattern that ignores case', ':%s/\\clamp/wick/<CR>'],
  ['12-6', 'the i flag', ':%s/lamp/wick/i<CR>'],
  ['12-7', '\\c in the search', '/\\cblot<CR>ddn.n.'],
  ['12-7', 'by hand', 'jddj.j.'],
  ['15-5', 'with the back-tick', 'G``?sea<CR>gg'],
  ['16-5', ':w! and :read', ':read recipe.txt<CR>:w! copy.txt<CR>'],
  ['16-6', ':h', ':h J<CR>:q<CR>jA5<Esc>'],
  ['16-7', 'moths first', 'G:r moths.txt<CR>gg:r lamps.txt<CR>:w backup.txt<CR>'],
  ['16-7', 'saving too soon', ':w backup.txt<CR>:r lamps.txt<CR>G:r moths.txt<CR>:w! backup.txt<CR>'],
];

beforeEach(() => { installClipboard(); resetVim(); });

describe('other ways to win', () => {
  it.each(WAYS)('%s, %s', (id, _how, keys) => {
    const level = LEVELS.find((l) => l.id === id)!;
    const run = level.kind === 'trek' ? new TrekRun(level, allowedMoves(level, LEVELS)) : new BenchRun(level);
    const events: string[] = [];
    for (const k of parseKeys(keys)) if (!run.over) events.push(...run.press(k).map((e) => (e.type === 'message' ? e.text : e.type)));
    const text = run instanceof BenchRun ? run.work.pane.text : JSON.stringify(run.pane.cursor);
    expect(events, `${events.slice(-6).join(', ')}\n${text}`).toContain('win');
  });
});
