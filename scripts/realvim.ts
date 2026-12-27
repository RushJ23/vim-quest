/** Replays keys in the real vim binary and reports what the buffer looks like afterwards. */
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseKeys } from '../src/engine/keys';

export const hasVim = spawnSync('vim', ['--version']).status === 0;

const BYTES: Record<string, string> = {
  '<Esc>': '\x1b', '<CR>': '\r', '<BS>': '\\<BS>', '<Tab>': '\t', '<Del>': '\\<Del>',
};
function toFeedkeys(tokens: string[]): string {
  return tokens.map((k) => {
    const ctrl = /^<C-(.)>$/.exec(k);
    if (ctrl) return `\\<C-${ctrl[1]}>`;
    if (k === '<BS>' || k === '<Del>') return BYTES[k];
    if (k === '<Esc>') return '\\<Esc>';
    if (k === '<CR>') return '\\<CR>';
    if (k === '<Tab>') return '\\<Tab>';
    return k.replace(/[\\"]/g, '\\$&').replace('<', '\\<lt>');
  }).join('');
}

export interface RealResult { text: string; line: number; ch: number }

export interface Job { text: string; line: number; ch: number; keys: string; registers?: Record<string, string> }

/** Runs many jobs in one vim process: start-up is the slow part. */
export function runInVim(jobs: Job[]): RealResult[] {
  const dir = mkdtempSync(join(tmpdir(), 'vimquest-'));
  try {
    const script = ['set nocompatible autoindent expandtab shiftwidth=2 nohlsearch incsearch backspace=indent,eol,start noswapfile viminfo= belloff=all hidden wrapscan nojoinspaces cpoptions-=_', 'set encoding=utf-8'];
    jobs.forEach((job, i) => {
      const file = join(dir, `in${i}`);
      writeFileSync(file, job.text + '\n');
      script.push(`edit! ${file}`);
      script.push('let @/ = "" | set noignorecase nosmartcase | clearjumps');
      for (const [r, v] of Object.entries(job.registers ?? {})) {
        // The CI box and headless macs have no clipboard, so model "+ with an ordinary register.
        script.push(`call setreg('${r === '+' ? 'z' : r}', ${JSON.stringify(v)})`);
      }
      const keys = parseKeys(job.keys.replace(/"\+/g, '"z'));
      script.push(`call cursor(${job.line + 1}, ${job.ch + 1})`);
      script.push(`call feedkeys("${toFeedkeys(keys)}", 'tx')`);
      script.push(`call writefile(getline(1, '$') + ['@@POS ' . line('.') . ' ' . col('.')], '${join(dir, `out${i}`)}')`);
    });
    script.push('qa!');
    const file = join(dir, 'run.vim');
    writeFileSync(file, script.join('\n') + '\n');
    execFileSync('vim', ['-u', 'NONE', '-i', 'NONE', '-n', '-es', '-S', file], { timeout: 60_000, stdio: 'ignore' });
    return jobs.map((_, i) => {
      const out = readFileSync(join(dir, `out${i}`), 'utf8').replace(/\n$/, '').split('\n');
      const pos = /^@@POS (\d+) (\d+)$/.exec(out.pop()!)!;
      return { text: out.join('\n'), line: +pos[1] - 1, ch: +pos[2] - 1 };
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
