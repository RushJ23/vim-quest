/**
 * Finds the shortest key sequence for each trek and writes src/content/trek-solutions.json.
 * Run with `npm run golf` after changing a trek.
 *
 * It explores (cursor, embers left, last f/t search) with Dijkstra, using the fast
 * model in motions.ts, then replays the winner through TrekRun, so the real engine has the last
 * word and tides count too.
 */
import '../tests/setup';
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { formatKeys, parseKeys } from '../src/engine/keys';
import { installClipboard, resetVim } from '../src/engine/pane';
import { LEVELS } from '../src/content';
import saved from '../src/content/trek-solutions.json';
import type { Trek } from '../src/content/types';
import { allowedMoves } from '../src/game/moves';
import { TrekRun } from '../src/game/trek';
import { Motions, type Find } from './motions';

const only = process.env.ONLY;

function solve(level: Trek): string | null {
  const allowed = allowedMoves(level, LEVELS);
  const model = new Motions(level.text);
  const { lines } = model;
  const ink = new Set(level.map.ink.map((s) => `${s.line}:${s.ch}`));
  const goals = level.map.embers.map((e) => `${e.line}:${e.ch}`);
  const gate = `${level.map.gate.line}:${level.map.gate.ch}`;
  const full = (1 << goals.length) - 1;

  const gaps = lines.includes('');
  // Only motions with a fixed meaning. /, m, ` and * need a human.
  const plain = allowed.moves.filter((m) => (gaps || !'{}'.includes(m)) && !/[/?`'*#]|\{c\}|^m|^z|<C-.>|^[nN]$|^[;,]$/.test(m));
  // { and } on a page without gaps are only an odd way to write gg and G. Leave those to the player.
  const finds = allowed.moves.filter((m) => /^[fFtT]\{/.test(m)).map((m) => m[0]);
  const repeats = allowed.moves.filter((m) => m === ';' || m === ',');
  const maxCount = Math.max(lines.length, ...lines.map((l) => l.length));

  const land = (at: string, last: string, keys: string): string | null => {
    const [line, ch] = at.split(':').map(Number);
    const [, n, m] = /^([1-9]\d*)?(.*)$/.exec(keys.replace('<lt>', '<'))!;
    const to = model.go(line, ch, Number(n ?? 0), m, last ? { cmd: last[0] as Find['cmd'], char: last[1] } : undefined);
    return to && `${to[0]}:${to[1]}`;
  };

  // Searching for a character only helps if it is on, or next to, something we want.
  const wanted = lines.map((row, line) => new Set([...level.map.embers, level.map.gate].filter((s) => s.line === line)
    .flatMap((s) => [row[s.ch - 1], row[s.ch], row[s.ch + 1]]).filter(Boolean)));

  const options = (at: string, last: string): string[] => {
    const line = Number(at.split(':')[0]);
    const base = [...plain, ...(last ? repeats : [])];
    for (const f of finds) for (const c of wanted[line]) base.push(f + (c === '<' ? '<lt>' : c));
    if (!allowed.counts) return base;
    const out = [...base];
    for (let n = 2; n <= Math.min(maxCount, 80); n++) {
      for (const m of base) {
        if (m === 'gg' || m === '0' || m === '^' || m === '%' || m === '$' ) continue;
        if (n > (/^[fFtT]/.test(m) ? 3 : 9) && !['h', 'l', 'j', 'k', 'G'].includes(m)) continue;
        if (n > lines.length && ['j', 'k', 'G'].includes(m)) continue;
        out.push(n + m);
      }
    }
    return out;
  };

  type Node = { at: string; mask: number; last: string; path: string };
  const buckets: Node[][] = [[{ at: `${level.start.line}:${level.start.ch}`, mask: 0, last: '', path: '' }]];
  const seen = new Set<string>();
  const best = new Map<string, number>();
  const candidates: string[] = [];
  const replay = (keys: string) => {
    resetVim();
    const run = new TrekRun(level, allowed);
    const won = parseKeys(keys).flatMap((k) => run.press(k)).some((e) => e.type === 'win');
    const clean = won && run.keys.length === parseKeys(keys).length;
    run.destroy();
    return clean;
  };
  for (let cost = 0; cost < buckets.length && candidates.length < 40; cost++) {
    for (const node of buckets[cost] ?? []) {
      if (node.at === gate && node.mask === full) { candidates.push(node.path); if (replay(node.path)) return node.path; continue; }
      const id = `${node.at}|${node.mask}|${node.last}`;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const keys of options(node.at, node.last)) {
        const to = land(node.at, node.last, keys);
        if (!to || to === node.at || ink.has(to)) continue;
        const hit = goals.indexOf(to);
        const mask = hit >= 0 ? node.mask | (1 << hit) : node.mask;
        const find = /[fFtT](.|<lt>)$/.exec(keys);
        const c = cost + parseKeys(keys).length;
        // Forgetting the search when the line changes keeps the state space small. It can miss a
        // rare trick such as reusing ; one line down, which is why beating par is possible.
        const stays = to.split(':')[0] === node.at.split(':')[0];
        const nextLast = find ? find[0].replace('<lt>', '<') : stays ? node.last : '';
        const nextId = `${to}|${mask}|${nextLast}`;
        if (seen.has(nextId) || (best.get(nextId) ?? Infinity) <= c) continue;
        best.set(nextId, c);
        (buckets[c] ??= []).push({ at: to, mask, last: nextLast, path: node.path + keys });
      }
    }
  }
  return null;
}

it('golf', () => {
  installClipboard();
  const out: Record<string, string> = {};
  const report: string[] = [];
  for (const level of LEVELS) {
    if (level.kind !== 'trek' || (only && !only.split(',').includes(level.id))) continue;
    // Levels with a hand-written solution teach one route on purpose.
    if (level.solution && level.solution !== (saved as Record<string, string>)[level.id]) continue;
    const found = solve(level);
    report.push(`${level.id} ${level.title}: ${found ? `${parseKeys(found).length}  ${found}` : 'NO SOLUTION'}`);
    if (found) out[level.id] = formatKeys(parseKeys(found));
  }
  // Read again just before writing, so several runs with different ONLY can work side by side.
  const now = JSON.parse(readFileSync('src/content/trek-solutions.json', 'utf8'));
  writeFileSync('src/content/trek-solutions.json', JSON.stringify({ ...now, ...out }, null, 2) + '\n');
  writeFileSync(`golf-report${only ? `-${only}` : ''}.txt`, report.join('\n') + '\n');
}, 900_000);
