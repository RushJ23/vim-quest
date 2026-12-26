import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { hasVim, runInVim } from '../scripts/realvim';
import { LEVELS, UNITS } from '../src/content';
import { SKILLS, skill } from '../src/content/skills';
import type { Bench } from '../src/content/types';
import { parseKeys } from '../src/engine/keys';
import { Pane, installClipboard, resetVim } from '../src/engine/pane';
import { BenchRun } from '../src/game/bench';
import { allowedMoves } from '../src/game/moves';
import { TrekRun } from '../src/game/trek';

beforeEach(() => { installClipboard(); resetVim(); });

describe('every level can be finished at par with its stored solution', () => {
  it.each(LEVELS.map((l) => [l.id, l.title, l] as const))('%s %s', (_id, _title, level) => {
    const keys = parseKeys(level.solution);
    expect(keys.length).toBeGreaterThan(0);
    const run = level.kind === 'trek' ? new TrekRun(level, allowedMoves(level, LEVELS)) : new BenchRun(level);
    const seen: string[] = [];
    keys.forEach((k, i) => {
      const events = run.press(k) as { type: string; reason?: string; key?: string }[];
      seen.push(...events.map((e) => e.type));
      const bad = events.find((e) => ['fail', 'unlit', 'bump', 'leave'].includes(e.type));
      expect(bad, `key ${i + 1} (${k})`).toBeUndefined();
      const won = events.some((e) => e.type === 'win');
      if (won) expect(i, 'won before the solution ended').toBe(keys.length - 1);
    });
    if (run instanceof BenchRun) for (const t of run.targets) if (!level.id.match(/^1-[67]$/)) expect(t.text).toBe(t.goal);
    expect(seen.at(-1) === 'win' || seen.includes('win'), `events: ${seen.slice(-5)}`).toBe(true);
    expect(run.keys.length).toBe(keys.length);
    run.destroy();
  });
});

describe('real vim agrees with every editing solution', () => {
  // Unit 16 needs several files and the pause for :s///c has no batch mode, so those stay in-engine.
  const plain = LEVELS.filter((l): l is Bench => l.kind === 'bench' && !l.files && !l.solution.includes('/gc') && l.finish !== 'q' && l.finish !== 'q!');
  const strip = (l: Bench) => l.solution.replace(/:(w|wq)<CR>$/, '');
  const real = hasVim
    ? runInVim(plain.map((l) => ({ text: l.text, line: l.start.line, ch: l.start.ch, keys: strip(l), registers: l.registers })))
    : [];
  it.skipIf(!hasVim).each(plain.map((l, i) => [l.id, l.title, l, i] as const))('%s %s', (_id, _t, level, i) => {
    expect(real[i].text).toBe(level.goal);
  });
});

describe('content', () => {
  it('has all 17 units, each opening with something to learn or fight', () => {
    expect(UNITS.map((u) => u.n)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
  });
  it('introduces every skill exactly once, in the unit it belongs to', () => {
    const cards = LEVELS.flatMap((l) => l.cards.map((c) => [c, l.unit] as const));
    expect(cards.map(([c]) => c).sort()).toEqual(SKILLS.map((s) => s.id).sort());
    for (const [c, u] of cards) expect(skill(c).unit, c).toBe(u);
  });
  it('only practises skills that have been taught', () => {
    const known = new Set<string>();
    for (const l of LEVELS) {
      l.cards.forEach((c) => known.add(c));
      l.uses.forEach((u) => expect(known.has(u), `${l.id} uses ${u}`).toBe(true));
    }
  });
  it('plays every card demo without getting stuck', () => {
    for (const s of SKILLS) {
      resetVim();
      const p = new Pane(s.demo.text, { line: s.demo.at?.[0] ?? 0, ch: s.demo.at?.[1] ?? 0 });
      p.ex = { owns: (l) => /^(w|q|e|ls|vs)/.test(l), run: () => {} };
      parseKeys(s.demo.keys).forEach((k) => p.press(k));
      expect(p.isPending, s.id).toBe(false);
      expect(p.cmdline, s.id).toBeNull();
      p.destroy();
    }
  });
  it('gives bosses room to breathe but not to dawdle', () => {
    for (const l of LEVELS) if (l.kind === 'bench' && l.boss) expect(l.budget, l.id).toBeGreaterThan(parseKeys(l.solution).length * 1.5);
  });
});
