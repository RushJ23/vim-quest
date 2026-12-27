/**
 * Daily drills: short random puzzles, one per command. Each generator returns text and the keys
 * that solve it. The goal is whatever the real engine produces from those keys, so a drill can
 * never ask for something its own solution does not do.
 */
import { LEVELS } from '../content';
import { skill } from '../content/skills';
import type { Level } from '../content/types';
import { parseKeys } from '../engine/keys';
import { Pane, resetVim, setRegister, type Spot } from '../engine/pane';
import type { Allowed } from './moves';
import { isLit } from './moves';

export type Rng = () => number;
interface Draft { text: string; at?: Spot; keys: string; say: string; registers?: Record<string, string>; view?: number; moon?: boolean }
type Gen = (r: Rng) => Draft;

const NOUNS = 'lamp moth page shelf ink wick candle drawer ribbon atlas owl kettle ladder window clock bell globe key quill jar'.split(' ');
const VERBS = 'reads hums drips glows sleeps falls turns waits burns sings'.split(' ');
const ADJS = 'quiet amber dusty narrow brave tilted warm crooked pale tiny'.split(' ');

const pick = <X>(r: Rng, list: readonly X[]): X => list[Math.floor(r() * list.length)];
const int = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
const some = (r: Rng, list: string[], n: number) => {
  const left = [...list];
  return Array.from({ length: n }, () => left.splice(Math.floor(r() * left.length), 1)[0]);
};
const phrase = (r: Rng) => `the ${pick(r, ADJS)} ${pick(r, NOUNS)} ${pick(r, VERBS)} by the ${pick(r, NOUNS)}`;
const lines = (r: Rng, n: number) => Array.from({ length: n }, () => phrase(r));

const REACH = 'Get to the lantern.';
const MATCH = 'Make the page match.';

export const GENERATORS: Record<string, Gen> = {
  hl: (r) => { const t = phrase(r); const n = int(r, 2, 6); return r() < 0.5 ? { text: t, keys: 'l'.repeat(n), say: REACH } : { text: t, at: { line: 0, ch: n + 4 }, keys: 'h'.repeat(n), say: REACH }; },
  jk: (r) => { const n = int(r, 2, 4); const t = lines(r, 6).join('\n'); return r() < 0.5 ? { text: t, keys: 'j'.repeat(n), say: REACH } : { text: t, at: { line: 5, ch: 0 }, keys: 'k'.repeat(n), say: REACH }; },
  count: (r) => { const n = int(r, 4, 8); return { text: lines(r, 10).join('\n'), keys: `${n}j${int(r, 4, 9)}l`, say: 'Use counts to reach the lantern.' }; },
  w: (r) => ({ text: phrase(r), keys: pick(r, ['3w', '4w', '5w']), say: REACH }),
  b: (r) => { const t = phrase(r); return { text: t, at: { line: 0, ch: t.length - 1 }, keys: pick(r, ['3b', '4b', '2b']), say: REACH }; },
  e: (r) => ({ text: phrase(r), keys: pick(r, ['3e', '4e', '2e']), say: 'The end of a word this time.' }),
  WBE: (r) => { const [a, b, c, d] = some(r, NOUNS, 4); return { text: `${a}.${b}(1,2) ${c}[${int(r, 1, 9)}].${d}() ${a}-${c}/${d}.txt end`, keys: pick(r, ['3W', '3E', '2W', '2E']), say: 'Big words. Mind the punctuation.' }; },
  '0$': (r) => { const t = phrase(r); return r() < 0.5 ? { text: t, at: { line: 0, ch: 5 }, keys: '$', say: REACH } : { text: t, at: { line: 0, ch: t.length - 4 }, keys: '0', say: REACH }; },
  '^': (r) => { const t = ' '.repeat(int(r, 4, 8)) + phrase(r); return { text: t, at: { line: 0, ch: t.length - 3 }, keys: '^', say: 'First real character on the line.' }; },
  gg: (r) => { const t = lines(r, 11).join('\n'); return r() < 0.5 ? { text: t, at: { line: 5, ch: 0 }, keys: 'gg', say: REACH } : { text: t, at: { line: 4, ch: 0 }, keys: 'G', say: REACH }; },
  nG: (r) => { const n = int(r, 6, 9); return { text: lines(r, 12).join('\n'), keys: `${n}G`, say: `Go to line ${n}.` }; },
  f: (r) => { const t = phrase(r); const c = pick(r, ['y', 'k', 'g', 'b', 'm', 'w'].filter((x) => t.indexOf(x) > 3).concat('b')); return { text: t, keys: `f${c}`, say: REACH }; },
  t: (r) => ({ text: `${pick(r, VERBS)}(${pick(r, NOUNS)}, ${pick(r, NOUNS)}) = ${pick(r, ADJS)}`, keys: pick(r, ['t)', 't,', 't=']), say: 'Stop just before it.' }),
  ';': (r) => { const n = int(r, 1, 3); return { text: some(r, NOUNS, 6).join(', '), keys: `f,${';'.repeat(n)}`, say: 'Find a comma, then repeat.' }; },
  '%': (r) => ({ text: `${pick(r, VERBS)}(${pick(r, NOUNS)}, (${pick(r, NOUNS)}, [1, 2]), "${phrase(r)}")`, keys: '%', say: 'To the matching bracket.' }),
  '/': (r) => { const t = lines(r, 9); const word = pick(r, ['zinc', 'ox', 'fjord']); t[int(r, 4, 7)] = `here a ${word} ${pick(r, VERBS)}`; return { text: t.join('\n'), keys: `/${word}<CR>`, say: `Search for "${word}".` }; },
  '?': (r) => { const t = lines(r, 9); t[int(r, 1, 4)] = `here a zebra ${pick(r, VERBS)}`; return { text: t.join('\n'), at: { line: 8, ch: 0 }, keys: '?zeb<CR>', say: 'The zebra is above you. Search upwards.' }; },
  n: (r) => { const t = lines(r, 8).map((l, i) => ([2, 4, 6].includes(i) ? `a zebra ${pick(r, VERBS)}` : l)); return { text: t.join('\n'), keys: `/zeb<CR>${pick(r, ['n', 'nn'])}`, say: 'Search for the zebra, then next.' }; },
  '*': (r) => { const w = pick(r, NOUNS); const t = [`${w} = 1`, ...some(r, NOUNS.filter((n) => n !== w), 4).map((n) => `${n} = 2`), `use(${w})`]; return { text: t.join('\n'), keys: '*', say: 'Same word, further down.' }; },

  i: (r) => { const w = pick(r, NOUNS); return { text: `the ${w.slice(1)} ${pick(r, VERBS)}`, at: { line: 0, ch: 4 }, keys: `i${w[0]}<Esc>`, say: MATCH }; },
  a: (r) => { const w = pick(r, NOUNS); return { text: `one ${w}`, at: { line: 0, ch: 3 + w.length }, keys: 'as<Esc>', say: MATCH }; },
  I: (r) => ({ text: phrase(r), at: { line: 0, ch: 9 }, keys: `I${pick(r, ['# ', '- ', '> '])}<Esc>`, say: MATCH }),
  A: (r) => ({ text: phrase(r), keys: `A${pick(r, [';', '!', ',', '.'])}<Esc>`, say: MATCH }),
  o: (r) => ({ text: lines(r, 2).join('\n'), keys: `o${pick(r, NOUNS)}<Esc>`, say: MATCH }),
  O: (r) => ({ text: lines(r, 2).join('\n'), keys: `O${pick(r, NOUNS)}<Esc>`, say: MATCH }),
  esc: (r) => ({ text: pick(r, NOUNS), keys: `is<Esc>`, say: MATCH }),

  '{}': (r) => { const t = [2, 3, 2, 2].map((n) => lines(r, n).join('\n')).join('\n\n'); return r() < 0.5 ? { text: t, keys: pick(r, ['}', '}}', '}}}']), say: 'The gaps are the quick way.' } : { text: t, at: { line: 11, ch: 0 }, keys: pick(r, ['{', '{{']), say: 'Back up, gap by gap.' }; },
  'C-d': (r) => { const t = lines(r, 34).join('\n'); const n = pick(r, [2, 3]); return r() < 0.5 ? { text: t, view: 11, keys: '<C-d>'.repeat(n), say: 'Down, half a screen at a time.' } : { text: t, view: 11, at: { line: 28, ch: 0 }, keys: '<C-u>'.repeat(n), say: 'Up, half a screen at a time.' }; },
  zz: (r) => ({ text: lines(r, 30).join('\n'), view: 11, keys: `${int(r, 13, 15)}Gzz`, moon: true, say: 'Get to the moon ember, then bring it into the light.' }),
  r: (r) => { const w = pick(r, NOUNS); const i = int(r, 0, w.length - 1); return { text: `the ${w.slice(0, i)}?${w.slice(i + 1)} ${pick(r, VERBS)}`, at: { line: 0, ch: 4 + i }, keys: `r${w[i]}`, say: 'One letter, one swap.' }; },
  '~': (r) => ({ text: phrase(r), at: { line: 0, ch: 4 }, keys: pick(r, ['~', '~w~']), say: 'Fix the capitals.' }),
  J: (r) => ({ text: some(r, NOUNS, 3).join(',\n  '), keys: 'JJ', say: 'All on one line.' }),
  R: (r) => { const [a, b] = some(r, ['open', 'shut', 'dark', 'glow', 'cold', 'warm'], 2); const t = `| ${pick(r, NOUNS)} | ${a} |`; return { text: t, at: { line: 0, ch: t.lastIndexOf(a) }, keys: `R${b}<Esc>`, say: 'Type over the old word.' }; },
  ':set': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `${a} one\n${a.toUpperCase()} two\n${a[0].toUpperCase()}${a.slice(1)} three`, keys: `:set ic<CR>:%s/${a}/${b}/<CR>`, say: 'Every one of them, capitals or not.' }; },
  'C-o': (r) => ({ text: lines(r, 9).join('\n'), at: { line: 3, ch: int(r, 4, 9) }, keys: 'Gix<Esc><C-o>ay<Esc>', say: 'An x at the start of the last line, then back here for a y.' }),
  x: (r) => { const w = pick(r, NOUNS); return { text: `a ${w[0]}${w} here`, at: { line: 0, ch: 2 }, keys: 'x', say: MATCH }; },
  dd: (r) => { const n = int(r, 1, 3); const t = lines(r, 6); for (let i = 1; i <= n; i++) t[i] = 'blot blot blot'; return { text: t.join('\n'), at: { line: 1, ch: 0 }, keys: `${n > 1 ? n : ''}dd`, say: 'Remove the blots.' }; },
  d: (r) => { const [a, b] = some(r, NOUNS, 2); return pick<Draft>(r, [
    { text: `the junk ${a} ${pick(r, VERBS)}`, at: { line: 0, ch: 4 }, keys: 'dw', say: MATCH },
    { text: `the old, sad, ${a}`, at: { line: 0, ch: 4 }, keys: 'd3w', say: MATCH },
    { text: `${a}(${b}, junk)`, at: { line: 0, ch: a.length + 1 + b.length }, keys: 'dt)', say: MATCH },
  ]); },
  c: (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `the ${a} ${pick(r, VERBS)}`, at: { line: 0, ch: 4 }, keys: `cw${b}<Esc>`, say: MATCH }; },
  DC: (r) => { const a = pick(r, NOUNS); return r() < 0.5 ? { text: `${a} = 1  # not needed`, at: { line: 0, ch: a.length + 4 }, keys: 'D', say: MATCH } : { text: `${a} = wrong answer`, at: { line: 0, ch: a.length + 3 }, keys: `C${int(r, 1, 9)}<Esc>`, say: MATCH }; },
  y: (r) => ({ text: lines(r, 3).join('\n'), keys: 'yyp', say: 'Copy the first line.' }),
  p: (r) => ({ text: lines(r, 3).join('\n'), keys: 'ddp', say: 'Swap the first two lines.' }),
  cc: (r) => ({ text: `if ${pick(r, NOUNS)}:\n    ${phrase(r)}`, at: { line: 1, ch: 10 }, keys: `cc${pick(r, VERBS)}<Esc>`, say: MATCH }),
  iw: (r) => { const [a, b] = some(r, NOUNS.filter((n) => n.length > 3), 2); const t = `the ${a} ${pick(r, VERBS)}`; return r() < 0.6 ? { text: t, at: { line: 0, ch: 6 }, keys: `ciw${b}<Esc>`, say: MATCH } : { text: `the ${a} ${a} ${pick(r, VERBS)}`, at: { line: 0, ch: 6 }, keys: 'daw', say: MATCH }; },
  'i"': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `say("the ${a} ${pick(r, VERBS)}", 1)`, at: { line: 0, ch: 8 }, keys: `ci"${b}<Esc>`, say: MATCH }; },
  'i(': (r) => { const [a, b, c] = some(r, NOUNS, 3); return pick<Draft>(r, [
    { text: `${a}(${b}, ${c})`, at: { line: 0, ch: a.length + 2 }, keys: 'di(', say: MATCH },
    { text: `${a}[${b}]`, at: { line: 0, ch: a.length + 2 }, keys: `ci[${int(r, 0, 9)}<Esc>`, say: MATCH },
    { text: `${a} {\n  ${b}\n  ${c}\n}`, at: { line: 1, ch: 3 }, keys: 'di{', say: MATCH },
  ]); },
  ip: (r) => ({ text: `${lines(r, 2).join('\n')}\n\nblot\nblot blot\n\n${phrase(r)}`, at: { line: 3, ch: 0 }, keys: 'dap', say: 'Remove the blot paragraph.' }),
  '.': (r) => ({ text: some(r, NOUNS, 3).join('\n'), keys: `A${pick(r, [';', ',', '!'])}<Esc>j.j.`, say: 'Change once, then dot.' }),
  v: (r) => { const t = `the ${pick(r, ADJS)} ${pick(r, ADJS)} ${pick(r, NOUNS)}`; return { text: t, at: { line: 0, ch: 4 }, keys: `veec${pick(r, ['red', 'new'])}<Esc>`, say: MATCH }; },
  V: (r) => ({ text: ['blot', 'blot', 'blot', ...lines(r, 2)].join('\n'), keys: 'V2jd', say: 'Select the blots and delete them.' }),
  'C-v': (r) => ({ text: [...some(r, NOUNS, 4), '', 'end'].join('\n'), keys: `<C-v>3jI${pick(r, ['# ', '- ', '> '])}<Esc>`, say: 'All four at once.' }),
  '>': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `if x {\n${a}()\n${b}()\n}`, at: { line: 1, ch: 0 }, keys: 'Vj>', say: 'Indent the body.' }; },
  ':s': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `one ${a}, two ${a}`, keys: `:s/${a}/${b}/<CR>`, say: 'Only the first one.' }; },
  ':s-g': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `${a}, ${a}, ${a}`, keys: `:s/${a}/${b}/g<CR>`, say: 'Every one on this line.' }; },
  ':%s': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `a ${a}\n${a} and ${a}\nno ${a}`, keys: `:%s/${a}/${b}/g<CR>`, say: 'The whole file.' }; },
  '"0': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `${a}\n${b}`, keys: 'yiwjviw"0p', say: 'Copy the first word over the second.' }; },
  '"a': (r) => { const [a, b] = some(r, NOUNS, 2); return { text: `here:\nthere:`, at: { line: 0, ch: 4 }, registers: { a: ` ${a}`, b: ` ${b}` }, keys: '"apj$"bp', say: `Drawer a holds "${a}", drawer b holds "${b}".` }; },
  '"+': (r) => ({ text: 'link: ', at: { line: 0, ch: 5 }, registers: { '+': `lamp.test/${pick(r, NOUNS)}` }, keys: '"+p', say: 'Paste from the system clipboard.' }),
  q: (r) => ({ text: some(r, NOUNS, 6).join('\n'), keys: `qaI${pick(r, ['- ', '* '])}<Esc>A${pick(r, [';', ','])}<Esc>jq4@a`.replace('4@a', '5@a'), say: 'Record it once, then play it down the list.' }),
  '``': (r) => ({ text: lines(r, 9).join('\n'), at: { line: 3, ch: int(r, 4, 9) }, keys: 'Gix<Esc>``ay<Esc>', say: 'An x at the start of the last line, then back here for a y.' }),
  '`': (r) => ({ text: lines(r, 9).join('\n'), at: { line: 3, ch: int(r, 4, 9) }, keys: "maGix<Esc>'aiy<Esc>", say: 'Mark this line, put an x at the start of the last, and come back for a y.' }),
};
GENERATORS['@'] = GENERATORS.q;
GENERATORS['@@'] = GENERATORS.q;
GENERATORS.m = GENERATORS['`'];

/** Motions known to a player who has learned these skills. */
export function allowedFor(known: string[]): Allowed {
  return { moves: [...new Set(known.flatMap((k) => skill(k).moves ?? []))], counts: known.includes('count') };
}

let serial = 0;
/** Build a drill for one command. Falls back to a real level where random text makes no sense. */
export function makeDrill(id: string, known: string[], rng: Rng = Math.random): Level {
  const gen = GENERATORS[id];
  const s = skill(id);
  if (!gen) return { ...(LEVELS.find((l) => l.uses.includes(id) && !l.boss) ?? LEVELS[0]), guided: false, cards: [] };
  for (let tries = 0; tries < 30; tries++) {
    const d = gen(rng);
    const start = d.at ?? { line: 0, ch: 0 };
    resetVim();
    const pane = new Pane(d.text, start);
    if (d.view) pane.showOnly(d.view);
    for (const [n, t] of Object.entries(d.registers ?? {})) setRegister(n, t);
    parseKeys(d.keys).forEach((k) => pane.press(k));
    const end = pane.cursor;
    const after = pane.text;
    pane.destroy();
    resetVim();
    const base = {
      id: `drill-${id}-${++serial}`, unit: s.unit, title: s.name, brief: d.say, cards: [], uses: [id],
      text: d.text, start, solution: d.keys, guided: false,
      hint: `Think of ${s.keys}: ${s.what}`,
    };
    if (s.moves) {
      if (end.line === start.line && end.ch === start.ch) continue;
      if (after === d.text) {
        // Counted drills only make sense once counts are lit.
        if (/^\d/.test(d.keys) && !isLit([d.keys[0]], allowedFor(known))) { d.keys = d.keys.slice(1).repeat(Number(d.keys[0])); }
        return { ...base, solution: d.keys, kind: 'trek', view: d.view, map: { embers: d.moon ? [end] : [], moons: d.moon ? [end] : [], ink: [], pages: [], gate: end } };
      }
    }
    if (after === d.text) continue;
    return { ...base, kind: 'bench', goal: after, registers: d.registers };
  }
  throw new Error(`Drill for ${id} never changed anything`);
}
