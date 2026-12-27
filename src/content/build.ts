/** Small helpers that keep the level files readable. */
import { parseKeys } from '../engine/keys';
import type { Spot } from '../engine/pane';
import solutions from './trek-solutions.json' with { type: 'json' };
import type { Bench, Level, Tide, Trek, Unit } from './types';

/** Tagged template for multi-line text: drops the first newline, the last one, and common indent. */
export function T(strings: TemplateStringsArray): string {
  const lines = strings.raw[0].replace(/\\`/g, '`').replace(/\\\\/g, '\\').replace(/^\n/, '').replace(/\n[ ]*$/, '').split('\n');
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => /^ */.exec(l)![0].length));
  return lines.map((l) => l.slice(indent)).join('\n');
}

/**
 * Find a spot by what is written there, so levels survive text edits.
 *   '2:lamp'   first letter of "lamp" on line 2 (lines count from 0)
 *   '2:lamp$'  last letter of it          '2:lamp~2'  its second occurrence
 *   '2:^' '2:$'  first and last column
 */
export function spot(text: string, ref: string): Spot {
  const [, l, rest] = /^(\d+):([\s\S]*)$/.exec(ref) ?? [];
  const line = Number(l);
  const row = text.split('\n')[line];
  if (row === undefined) throw new Error(`No line for ${ref}`);
  if (rest === '^') return { line, ch: 0 };
  if (rest === '$') return { line, ch: Math.max(0, row.length - 1) };
  const nth = /~(\d)$/.exec(rest);
  let word = nth ? rest.slice(0, -2) : rest;
  const atEnd = word.length > 1 && word.endsWith('$');
  if (atEnd) word = word.slice(0, -1);
  let ch = -1;
  for (let i = 0; i < Number(nth?.[1] ?? 1); i++) {
    ch = row.indexOf(word, ch + 1);
    if (ch < 0) throw new Error(`Cannot find ${ref} in "${row}"`);
  }
  return { line, ch: atEnd ? ch + word.length - 1 : ch };
}

/** All the cells of a word, or of a whole line with '2:*'. */
function cells(text: string, ref: string): Spot[] {
  const whole = /^(\d+):\*$/.exec(ref);
  if (whole) {
    const line = Number(whole[1]);
    return [...text.split('\n')[line]].map((_, ch) => ({ line, ch }));
  }
  const { line, ch } = spot(text, ref);
  const word = ref.replace(/^\d+:/, '').replace(/~\d$/, '');
  return [...word].map((_, i) => ({ line, ch: ch + i }));
}

interface Common {
  cards?: string[]; uses?: string[]; guided?: boolean; hint?: string; solution?: string;
}
interface TrekSpec extends Common {
  text: string; start: string; embers: string[]; gate: string; ink?: string[]; page?: string; tide?: Tide; boss?: string; moons?: string[]; view?: number;
}

type Draft<L> = Omit<L, 'id' | 'unit'>;
const common = (title: string, brief: string, c: Common) => ({
  title, brief, cards: c.cards ?? [], uses: c.uses ?? c.cards ?? [], guided: !!c.guided, hint: c.hint,
});

/** A world made of prose. Trek solutions without a `solution` come from `npm run golf`. */
export function trek(title: string, brief: string, t: TrekSpec): Draft<Trek> {
  return {
    kind: 'trek', ...common(title, brief, t), text: t.text, start: spot(t.text, t.start),
    solution: t.solution ?? '', tide: t.tide, boss: t.boss, view: t.view,
    map: {
      embers: [...t.embers, ...(t.moons ?? [])].map((r) => spot(t.text, r)),
      moons: (t.moons ?? []).map((r) => spot(t.text, r)),
      ink: (t.ink ?? []).flatMap((r) => cells(t.text, r)),
      pages: t.page ? [spot(t.text, t.page)] : [],
      gate: spot(t.text, t.gate),
    },
  };
}

/**
 * A world drawn as a map. S start, G gate, * ember, # ink, P page. The floor is `prose`,
 * poured over the map so every tile is a real character.
 */
export function maze(title: string, brief: string, m: Common & { map: string; prose: string; tide?: Tide }): Draft<Trek> {
  const rows = m.map.split('\n');
  const found: Record<string, Spot[]> = { S: [], G: [], '*': [], '#': [], P: [] };
  let i = 0;
  const text = rows.map((row, line) => [...row].map((c, ch) => {
    found[c]?.push({ line, ch });
    const letter = m.prose[i++ % m.prose.length];
    return letter === ' ' ? '.' : letter;
  }).join('')).join('\n');
  return {
    kind: 'trek', ...common(title, brief, m), text, start: found.S[0], solution: m.solution ?? '', tide: m.tide,
    map: { embers: found['*'], ink: found['#'], pages: found.P, gate: found.G[0], moons: [] },
  };
}

type BenchSpec = Common & { text: string; goal: string; start?: string; solution: string }
  & Partial<Pick<Bench, 'finish' | 'registers' | 'boss' | 'budget' | 'file' | 'files' | 'goalFiles' | 'endIn' | 'endWindows' | 'dirty'>>;

export function bench(title: string, brief: string, b: BenchSpec): Draft<Bench> {
  const { text, goal, solution, finish, registers, boss, file, files, goalFiles, endIn, endWindows, dirty } = b;
  return {
    kind: 'bench', ...common(title, brief, b), start: spot(text, b.start ?? '0:^'),
    // Bosses give you about twice the keys the short way needs.
    budget: b.budget ?? (boss ? parseKeys(solution).length * 2 : undefined),
    text, goal, solution, finish, registers, boss, file, files, goalFiles, endIn, endWindows, dirty,
  };
}

export function unit(n: number, u: Omit<Unit, 'n' | 'levels'> & { levels: (Draft<Trek> | Draft<Bench>)[] }): Unit {
  return {
    ...u, n,
    levels: u.levels.map((draft, i) => {
      const id = `${n}-${i + 1}`;
      const solution = draft.solution || (solutions as Record<string, string>)[id] || '';
      return { ...draft, id, unit: n, solution } as Level;
    }),
  };
}
