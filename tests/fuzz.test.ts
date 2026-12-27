import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { LEVELS } from '../src/content';
import { SKILLS } from '../src/content/skills';
import { parseKeys } from '../src/engine/keys';
import { installClipboard, resetVim } from '../src/engine/pane';
import { BenchRun } from '../src/game/bench';
import { allowedMoves } from '../src/game/moves';
import { TrekRun } from '../src/game/trek';

/** A cat on the keyboard: nothing anyone types may throw, or put the cursor off the page. */
const LOOSE = parseKeys('hjklwbeWBE0$^%{}GgxXrRsSJ~iaoIAOdcyYpPuvV.;,ftFTnN*#/?:"\'`mq@z><1235 (){}aqw<Esc><Esc><Esc><Esc><CR><CR><BS><Tab><C-d><C-u><C-r><C-v><C-w><C-o><C-i><C-f>');
const WHOLE = [...SKILLS.map((s) => s.demo.keys), ':w<CR>', ':sp<CR>', ':vs<CR>', ':q<CR>', ':wq<CR>', ':e x<CR>', ':bn<CR>', ':g/a/d<CR>', ':999<CR>', ':zzz<CR>', ':set foo<CR>', '/(<CR>', '/[<CR>', ':%s/(/x/<CR>', ':noh<CR>'].map(parseKeys);

const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

beforeEach(() => { installClipboard(); resetVim(); });

// Found by a longer run (FUZZ=10). Round 8 on 16-1 is a macro recorded from inside a visual block.
const EXTRA: Record<string, number[]> = { '16-1': [8] };

describe('random keys never break a level', () => {
  it.each(LEVELS.map((l, i) => [l.id, l, i] as const))('%s', (_id, level, i) => {
    const rounds = Array.from({ length: Number(process.env.FUZZ ?? 3) }, (_, n) => n);
    for (const round of new Set([...rounds, ...(EXTRA[level.id] ?? [])])) {
      const r = seeded(i * 1000 + round * 77 + 5);
      resetVim();
      const run = level.kind === 'trek' ? new TrekRun(level, allowedMoves(level, LEVELS)) : new BenchRun(level);
      const log: string[] = [];
      for (let n = 0; n < 150 && !run.over; n++) {
        const keys = r() < 0.25 ? WHOLE[Math.floor(r() * WHOLE.length)] : [LOOSE[Math.floor(r() * LOOSE.length)]];
        for (const k of keys) {
          if (run.over) break;
          log.push(k);
          try { run.press(k); } catch (e) { throw new Error(`${level.id} round ${round} after ${log.slice(-25).join(' ')}: ${(e as Error).stack?.slice(0, 700)}`); }
          const pane = run instanceof TrekRun ? run.pane : run.work.pane;
          const { line, ch } = pane.cursor;
          const at = `${level.id} round ${round} after ${log.slice(-25).join(' ')}`;
          expect(line >= 0 && line < pane.lines.length && ch >= 0 && ch <= pane.lines[line].length, at).toBe(true);
          if (level.kind === 'trek') expect(pane.text, at).toBe(level.text);
        }
      }
      run.destroy();
    }
  });
});
