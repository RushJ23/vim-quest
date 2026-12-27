import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../src/content';
import { SKILLS } from '../src/content/skills';
import type { Bench, Trek } from '../src/content/types';
import { parseKeys } from '../src/engine/keys';
import { Pane, installClipboard, resetVim } from '../src/engine/pane';
import { Workspace } from '../src/engine/workspace';
import { BenchRun, distance, pairLines, wrongLines } from '../src/game/bench';
import { GENERATORS, allowedFor, makeDrill } from '../src/game/drills';
import { allowedMoves, isLit } from '../src/game/moves';
import { finishLevel, isOpen, load, sparksFor, store, touchStreak } from '../src/game/save';
import { grade, isDue, newCard, pickSession } from '../src/game/srs';
import { TrekRun } from '../src/game/trek';

const level = (id: string) => LEVELS.find((l) => l.id === id)!;
const type = (run: { press: (k: string) => any[] }, keys: string) => parseKeys(keys).flatMap((k) => run.press(k));

/** Small seeded generator, so a failure can be repeated. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

beforeEach(() => { installClipboard(); resetVim(); localStorage.clear(); });

describe('treks', () => {
  const start = (id: string) => new TrekRun(level(id) as Trek, allowedMoves(level(id), LEVELS));

  it('refuses motions that have not been taught, for free', () => {
    const run = start('2-3');
    expect(type(run, 'w')).toEqual([{ type: 'unlit', key: 'w' }]);
    expect(type(run, '3')[0].type).toBe('unlit');
    expect(run.keys).toEqual([]);
    expect(type(run, 'l')[0].type).toBe('move');
  });
  it('bounces off ink but lets a count jump over it', () => {
    const run = start('2-5');
    type(run, 'l');
    expect(type(run, 'l')[0].type).toBe('bump');
    expect(run.pane.cursor).toEqual({ line: 0, ch: 1 });
    expect(type(run, '6l').map((e) => e.type)).toContain('ember');
  });
  it('keeps the lantern shut until every ember is in', () => {
    const run = start('2-1');
    expect(type(run, 'hhhh').at(-1).type).toBe('locked');
  });
  it('drowns you if you dawdle', () => {
    const run = start('4-10');
    const events = type(run, 'l'.repeat(40));
    expect(events.at(-1).type).toBe('fail');
    expect(run.press('l')).toEqual([]);
  });
  it('treats : as the way to talk to the game, and does not charge for it', () => {
    const run = start('2-3');
    type(run, 'l');
    expect(type(run, ':hint<CR>')).toEqual([{ type: 'game', command: 'hint' }]);
    expect(type(run, ':q<CR>')).toEqual([{ type: 'game', command: 'map' }]);
    expect(run.keys).toEqual(['l']);
  });
  it('does not charge for a spare Esc', () => {
    const run = start('2-3');
    type(run, '<Esc><Esc>l');
    expect(run.keys.length).toBe(1);
  });
  it('knows which partial commands are lit', () => {
    const allowed = { moves: ['gg', 'G', 'f{c}'], counts: true };
    expect(isLit(['g'], allowed)).toBe(true);
    expect(isLit(['g', 'j'], allowed)).toBe(false);
    expect(isLit(['f', 'x'], allowed)).toBe(true);
    expect(isLit(['w'], allowed)).toBe(false);
  });
});

describe('a window shorter than the page', () => {
  // [keys, line, first line shown] measured in Vim 9.1 with 11 rows and 31 lines.
  const REAL: [string, number, number][][] = [
    [['<C-d>', 6, 6], ['<C-d>', 11, 11], ['<C-d>', 16, 16], ['<C-d>', 21, 21], ['<C-u>', 16, 16]],
    [['15G', 15, 5], ['zz', 15, 10], ['9G', 9, 9], ['zz', 9, 4], ['$', 9, 4]],
    [['12G', 12, 2], ['22G', 22, 17], ['1G', 1, 1], ['17G', 17, 7]],
    [['G', 31, 21], ['gg', 1, 1], ['6G', 6, 1], ['16G', 16, 6]],
    [['18G', 18, 13]], [['31G', 31, 21], ['18G', 18, 18]], [['31G', 31, 21], ['17G', 17, 12]], [['31G', 31, 21], ['9G', 9, 4]],
  ];
  it.each(REAL.map((r) => [r.map(([k]) => k).join(' '), r] as const))('scrolls as Vim does: %s', (_name, steps) => {
    const p = new Pane(Array.from({ length: 31 }, (_, i) => `line ${i}`).join('\n'));
    p.showOnly(11);
    for (const [keys, line, top] of steps) {
      parseKeys(keys).forEach((k) => p.press(k));
      expect([p.cursor.line + 1, p.top + 1], keys).toEqual([line, top]);
    }
  });
  it('gives up a moon ember only in the moonbeam', () => {
    const run = new TrekRun(level('4-7') as Trek, allowedMoves(level('4-7'), LEVELS));
    expect(type(run, '15G').at(-1).type).toBe('cold');
    expect(type(run, 'zz').map((e) => e.type)).toEqual(['scroll', 'ember']);
  });
});

describe('what Vim says back', () => {
  const said = (events: any[]) => events.find((e) => e.type === 'message')?.text;
  it('answers a command it does not have, and a pattern that is not there', () => {
    const bench = new BenchRun(level('12-1') as Bench);
    expect(said(type(bench, ':foo<CR>'))).toBe('E492: Not an editor command: foo');
    expect(said(type(bench, '/zebra<CR>'))).toBe('E486: Pattern not found: zebra');
    expect(said(type(bench, ':s/zebra/x/g<CR>'))).toBe('E486: Pattern not found: zebra');
  });
});

describe('benches', () => {
  it('reads files in, saves copies, and will not overwrite one by accident', () => {
    const w = new Workspace({ file: 'a', text: 'one\ntwo', files: { b: '  bee\nbop' } });
    const go = (keys: string) => parseKeys(keys).forEach((k) => w.press(k));
    go(':r b<CR>');
    expect(w.pane.text).toBe('one\n  bee\nbop\ntwo');
    expect(w.pane.cursor).toEqual({ line: 1, ch: 2 });
    go('u'); expect(w.pane.text).toBe('one\ntwo');
    go(':w c<CR>'); expect(w.textOf('c')).toBe('one\ntwo');
    go(':w b<CR>'); expect(w.message).toMatch(/^E13/);
    go(':r nope<CR>'); expect(w.message).toMatch(/^E484/);
    // Overwriting a file that is open, hidden or in a window, changes what you see of it.
    go(':e c<CR>:sp a<CR>Ax<Esc>:w! c<CR>');
    expect(w.message).toBe('"c" written');
    expect([w.textOf('c'), w.isModified('c')]).toEqual(['onex\ntwo', false]);
    go(':on<CR>:w<CR>Ay<Esc>:w! c<CR>:w<CR>:e c<CR>');
    expect(w.pane.text).toBe('onexy\ntwo');
  });
  it(':q refuses when there are changes, as Vim does', () => {
    const run = new BenchRun(level('1-7') as Bench);
    const events = type(run, ':q<CR>');
    expect(events.find((e) => e.type === 'message').text).toMatch(/^E37/);
    expect(run.over).toBe(false);
    expect(type(run, ':q!<CR>').at(-1).type).toBe('win');
  });
  it('will not accept :wq on a wrong page', () => {
    const run = new BenchRun(level('1-8') as Bench);
    expect(type(run, ':wq<CR>').some((e) => e.type === 'fail')).toBe(true);
  });
  it('accepts :w then :q in place of :wq, and :x too', () => {
    for (const out of [':w<CR>:q<CR>', ':x<CR>']) {
      const l = level('1-8') as Bench;
      const run = new BenchRun(l);
      expect(type(run, l.solution.replace(':wq<CR>', out)).at(-1).type).toBe('win');
    }
  });
  it('ends a boss fight when the keys run out', () => {
    const run = new BenchRun(level('7-8') as Bench);
    expect(type(run, 'l'.repeat(200)).at(-1)).toMatchObject({ type: 'fail' });
  });
  it('counts any correct route, not just ours', () => {
    const run = new BenchRun(level('9-1') as Bench);
    expect(type(run, ':%s/$/;/<CR>').at(-1).type).toBe('win');
  });
  it('does not charge for :hint', () => {
    const run = new BenchRun(level('6-1') as Bench);
    type(run, 'x:hint<CR>');
    expect(run.keys.length).toBe(1);
  });
  it('sees which lines are wrong even after an insertion shifts them', () => {
    expect(wrongLines('a\nb\nc', 'a\nc')).toEqual([1]);
    expect(wrongLines('a\nc', 'a\nb\nc')).toEqual([]);
    expect(distance('a\nc', 'a\nb\nc')).toBe(1);
    expect(pairLines('x\nreturn 1', 'return 2')).toEqual([{ goalLine: 0, line: 1 }]);
  });
});

describe('windows and buffers', () => {
  const make = () => new Workspace({ file: 'a', text: 'aaa', files: { b: 'bbb' } });
  const go = (w: Workspace, keys: string) => parseKeys(keys).forEach((k) => w.press(k));

  it('moves between splits by direction', () => {
    const w = make();
    go(w, ':vs b<CR>');
    expect(w.windows.map((x) => x.buffer)).toEqual(['b', 'a']);
    go(w, '<C-w>l'); expect(w.active.buffer).toBe('a');
    go(w, '<C-w>l'); expect(w.active.buffer).toBe('a');
    go(w, '<C-w>h'); expect(w.active.buffer).toBe('b');
    go(w, '<C-w>w'); expect(w.active.buffer).toBe('a');
    go(w, '<C-w>s<C-w>j'); expect(w.windows.length).toBe(3);
    go(w, '<C-w>o'); expect(w.windows.length).toBe(1);
  });
  it('shares text between two windows on one buffer', () => {
    const w = make();
    go(w, ':sp<CR>x');
    expect(w.windows.map((x) => x.pane.text)).toEqual(['aa', 'aa']);
  });
  it('keeps edits and undo when you switch away and back', () => {
    const w = make();
    go(w, 'x:e b<CR>dd:b1<CR>');
    expect(w.pane.text).toBe('aa');
    go(w, 'u');
    expect(w.pane.text).toBe('aaa');
    expect(w.textOf('b')).toBe('');
  });
  it('lists buffers and complains about ones that are not there', () => {
    const w = make();
    go(w, ':e b<CR>:ls<CR>');
    expect(w.message).toContain('"b"');
    go(w, ':b9<CR>');
    expect(w.message).toMatch(/^E86/);
  });
});

describe('drills', () => {
  const known = SKILLS.map((s) => s.id);
  it.each(known)('%s: random drills are solvable at par', (id) => {
    for (let seed = 1; seed <= (GENERATORS[id] ? 25 : 1); seed++) {
      const l = makeDrill(id, known, seeded(seed * 7919));
      resetVim();
      const run = l.kind === 'trek' ? new TrekRun(l, allowedFor(known)) : new BenchRun(l);
      const events = type(run, l.solution);
      const at = `${id} seed ${seed}: ${l.solution} on ${JSON.stringify(l.text)}`;
      expect(events.some((e) => e.type === 'win'), at).toBe(true);
      expect(run.keys.length, at).toBe(parseKeys(l.solution).length);
      run.destroy();
    }
  });
  it('avoids counts until they are taught', () => {
    for (let seed = 1; seed < 20; seed++) expect(makeDrill('w', ['w'], seeded(seed)).solution).toMatch(/^w+$/);
  });
});

describe('progress', () => {
  const now = new Date(2026, 0, 10, 21, 0);
  it('gives sparks for par, near par, and finishing', () => {
    expect([sparksFor(5, 6), sparksFor(6, 6), sparksFor(9, 6), sparksFor(30, 6)]).toEqual([3, 3, 2, 1]);
  });
  it('opens levels in order and survives a reload', () => {
    const save = load();
    expect(isOpen(save, LEVELS[0])).toBe(true);
    expect(isOpen(save, LEVELS[1])).toBe(false);
    finishLevel(save, LEVELS[0], 3, 3, 0, now);
    store(save);
    expect(isOpen(load(), LEVELS[1])).toBe(true);
  });
  it('keeps your best and resets the hot streak on a poor run', () => {
    const save = load();
    finishLevel(save, LEVELS[0], 3, 3, 0, now);
    finishLevel(save, LEVELS[0], 30, 3, 0, now);
    expect(save.levels['1-1']).toEqual({ sparks: 3, best: 3, plays: 2 });
    expect(save.heat).toBe(0);
  });
  it('moves progress from the first version to the new level numbers', () => {
    const done = { sparks: 3, best: 4, plays: 1 };
    const old = { v: 1, levels: { '4-4': done, '4-5': { ...done, best: 11 }, '4-6': done, '6-5': done, '15-4': done, '16-5': done, '12-6': done }, skills: { i: newCard(now) }, pages: [1, 4], heat: 3, mute: true };
    localStorage.setItem('vim-quest', JSON.stringify(old));
    const save = load();
    expect(Object.keys(save.levels).sort()).toEqual(['12-8', '15-6', '16-8', '4-10', '4-4', '4-9', '6-9']);
    expect(save.levels['4-9'].best).toBe(11);
    expect([save.pages, save.heat, save.mute, Object.keys(save.skills)]).toEqual([[1, 4], 3, true, ['i']]);
    store(save);
    expect(load()).toEqual(save); // and only once
    // Everything finished before is still open.
    for (const l of LEVELS) if (save.levels[l.id]) expect(isOpen(save, l)).toBe(true);
  });
  it('starts again on a corrupt save', () => {
    localStorage.setItem('vim-quest', '{nope');
    expect(load().levels).toEqual({});
  });
  it('counts days in a row', () => {
    const save = load();
    touchStreak(save, new Date(2026, 1, 28)); touchStreak(save, new Date(2026, 1, 28)); touchStreak(save, new Date(2026, 2, 1));
    expect(save.streak.days).toBe(2);
    touchStreak(save, new Date(2026, 2, 5));
    expect(save.streak).toMatchObject({ days: 1, best: 2 });
  });
  it('spaces good answers out and brings misses straight back', () => {
    let c = grade(newCard(now), 'good', now);
    expect(c.box).toBe(1);
    expect(isDue(c, now)).toBe(false);
    expect(grade(c, 'good', now).box).toBe(1); // twice in one evening does not count twice
    const tomorrow = new Date(2026, 0, 11, 8, 0);
    expect(isDue(c, tomorrow)).toBe(true);
    c = grade(c, 'good', tomorrow);
    expect(c.box).toBe(2);
    c = grade(c, 'miss', tomorrow);
    expect(c.box).toBe(0);
    expect(isDue(c, tomorrow)).toBe(true);
    expect(grade(newCard(now), 'good', now, true).box).toBe(1);
  });
  it('drills what you miss first', () => {
    const base = newCard(now);
    const cards = {
      easy: { ...base, box: 4, seen: 10, due: now.getTime() + 1e9 },
      hard: { ...base, box: 1, seen: 10, missed: 6 },
      fine: { ...base, box: 2, seen: 10 },
    };
    expect(pickSession(cards, 2, now)).toEqual(['hard', 'fine']);
  });
});
