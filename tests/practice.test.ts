import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import exercises from '../practice/exercises.json';
import { hasVim } from '../scripts/realvim';
import { parseKeys } from '../src/engine/keys';

const bytes = (keys: string) => parseKeys(keys).map((k) => {
  const ctrl = /^<C-(.)>$/.exec(k);
  if (ctrl) return String.fromCharCode(ctrl[1].charCodeAt(0) & 31);
  return { '<Esc>': '\x1b', '<CR>': '\r', '<BS>': '\x08' }[k] ?? k;
}).join('');

describe('the practice pack can be solved in real vim, as printed', () => {
  it.skipIf(!hasVim).each(exercises.map((e) => [e.n, e.title, e] as const))('%s %s', (_n, _t, e) => {
    const home = join('practice', `${String(e.n).padStart(2, '0')}-${e.slug}`);
    const dir = mkdtempSync(join(tmpdir(), 'practice-'));
    try {
      cpSync(join(home, 'start'), dir, { recursive: true });
      writeFileSync(join(dir, 'keys'), bytes(e.solution));
      spawnSync('vim', ['-N', '-u', 'NONE', '-i', 'NONE', '-n', '--not-a-term', '-s', 'keys', e.files[0]], { cwd: dir, timeout: 8000, input: '', env: { ...process.env, TERM: 'xterm' } });
      for (const f of e.files) expect(readFileSync(join(dir, f), 'utf8')).toBe(readFileSync(join(home, 'goal', f), 'utf8'));
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
