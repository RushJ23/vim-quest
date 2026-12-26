#!/usr/bin/env node
/**
 * Practise in the real thing.
 *   npm run practice          list the exercises
 *   npm run practice 9        open exercise 9 in vim, then check it and count your keys
 *   npm run check 9           check your last attempt again
 *   npm run check all         see where you stand
 * Set VIM_CMD=nvim to use Neovim.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'practice');
const list = JSON.parse(readFileSync(join(root, 'exercises.json'), 'utf8'));
const [mode, arg] = process.argv.slice(2);
const colour = (n) => (s) => (process.stdout.isTTY ? `\x1b[${n}m${s}\x1b[0m` : s);
const [green, red, dim, bold] = [32, 31, 2, 1].map(colour);

const dir = (e, kind) => join(root, `${String(e.n).padStart(2, '0')}-${e.slug}`, kind);
const work = (e) => join(root, 'work', `${String(e.n).padStart(2, '0')}-${e.slug}`);
const count = (keys) => keys.match(/<(?:C-.|Esc|CR|BS)>|[\s\S]/g).length;

/** Lines that differ, or null when there is no attempt yet. */
function check(e) {
  if (!existsSync(work(e))) return null;
  return e.files.flatMap((f) => {
    const mine = existsSync(join(work(e), f)) ? readFileSync(join(work(e), f), 'utf8').split('\n') : [];
    const goal = readFileSync(join(dir(e, 'goal'), f), 'utf8').split('\n');
    return Array.from({ length: Math.max(mine.length, goal.length) }, (_, i) => ({ f, line: i + 1, mine: mine[i], goal: goal[i] }))
      .filter((d) => d.mine !== d.goal);
  });
}

function report(e) {
  const wrong = check(e);
  if (wrong === null) { console.log(`Nothing to check yet. Start with: npm run practice ${e.n}`); return false; }
  if (!wrong.length) { console.log(green(`Exercise ${e.n} is right.`)); return true; }
  console.log(red(`Not quite. ${wrong.length} ${wrong.length === 1 ? 'line differs' : 'lines differ'}:`));
  for (const d of wrong.slice(0, 8)) {
    console.log(dim(`  ${d.f}, line ${d.line}`));
    console.log(`    yours  ${d.mine ?? dim('(no such line)')}`);
    console.log(`    goal   ${d.goal ?? dim('(should not be here)')}`);
  }
  return false;
}

/** Vim's -W log holds the raw bytes typed. Terminal replies and focus events are not keys. */
function keysIn(log) {
  if (!existsSync(log)) return null;
  const s = readFileSync(log, 'latin1')
    .replace(/\x1b\[[>?]?[\d;]*[cRyu]/g, '').replace(/\x1b[\]P][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x80\xfd./gs, '').replace(/\x80../gs, 'K');
  return Buffer.from(s, 'latin1').toString('utf8').length;
}

if (!arg) {
  console.log(bold('\nPractice in real Vim\n'));
  for (const e of list) {
    const w = check(e);
    console.log(`  ${w === null ? dim('○') : w.length ? red('◐') : green('●')} ${String(e.n).padStart(2)}  ${e.title.padEnd(28)}${dim(`par ${count(e.solution)}`)}`);
  }
  console.log('\nStart one with: npm run practice 1\n');
  process.exit(0);
}

if (arg === 'all') {
  const done = list.filter((e) => check(e)?.length === 0).length;
  console.log(`${done} of ${list.length} exercises done.`);
  process.exit(0);
}

const e = list.find((x) => x.n === Number(arg));
if (!e) { console.error(`There is no exercise ${arg}. They run from 1 to ${list.length}.`); process.exit(1); }

if (mode === 'check') process.exit(report(e) ? 0 : 1);

rmSync(work(e), { recursive: true, force: true });
mkdirSync(work(e), { recursive: true });
cpSync(dir(e, 'start'), work(e), { recursive: true });
console.log(bold(`\n${e.n}. ${e.title}\n`));
console.log(`${e.task}\n`);
console.log(dim('It should end up like this:'));
for (const f of e.files) {
  if (e.files.length > 1) console.log(dim(`  ${f}`));
  console.log(readFileSync(join(dir(e, 'goal'), f), 'utf8').trimEnd().split('\n').map((l) => `  ${l}`).join('\n'));
}
console.log(`\n${dim('Hint:')} ${e.hint}`);
console.log(dim('Vim opens when you press Enter. Save and quit when you are done.'));
if (process.stdin.isTTY) spawnSync('sh', ['-c', 'read _ < /dev/tty'], { stdio: 'inherit' });

const vim = process.env.VIM_CMD || 'vim';
const log = join(root, 'work', 'keys.log');
rmSync(log, { force: true });
const run = spawnSync(vim, ['-W', log, e.files[0]], { cwd: work(e), stdio: 'inherit' });
if (run.error) { console.error(`Could not start ${vim}. Set VIM_CMD to your editor, for example VIM_CMD=nvim.`); process.exit(1); }
const ok = report(e);
const keys = keysIn(log);
const par = count(e.solution);
if (ok) {
  if (keys) console.log(`About ${keys} keys. Par is ${par}${keys <= par ? green('. Well played.') : '.'}`);
  console.log(`One short way: ${e.solution}`);
  if (e.n < list.length) console.log(`Next: npm run practice ${e.n + 1}`);
} else console.log(`Try again with: npm run practice ${e.n}`);
process.exit(ok ? 0 : 1);
