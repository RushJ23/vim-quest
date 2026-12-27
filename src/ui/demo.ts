/** Plays a skill's demo with the real engine and shows it as a little loop. */
import type { Skill } from '../content/skills';
import { keyLabel, parseKeys } from '../engine/keys';
import { Pane, installClipboard, resetVim } from '../engine/pane';
import { cap, h } from './dom';

interface Frame { lines: string[]; line: number; ch: number; key: string; mode: string; sel: [number, number][]; cmd: string; top: number }

function record(s: Skill): Frame[] {
  resetVim();
  installClipboard();
  const p = new Pane(s.demo.text, { line: s.demo.at?.[0] ?? 0, ch: s.demo.at?.[1] ?? 0 });
  p.ex = {
    owns: (l) => /^(w|q|e|ls|b|vs|sp|r|h)/.test(l),
    run: (l) => { if (/^r /.test(l)) p.insertAt(p.view.state.doc.line(p.cursor.line + 1).to, '\nfrom b.txt'); },
  };
  if (s.demo.view) p.showOnly(s.demo.view);
  const shot = (key: string): Frame => ({
    lines: p.lines, ...p.cursor, key, top: p.top, mode: p.mode, cmd: p.cmdline ? p.cmdline.prefix + p.cmdline.text : '',
    sel: p.mode.startsWith('visual') ? p.view.state.selection.ranges.map((r) => [r.from, r.to]) : [],
  });
  const frames = [shot('')];
  for (const k of parseKeys(s.demo.keys)) { p.press(k); frames.push(shot(keyLabel(k))); }
  p.destroy();
  resetVim();
  return frames;
}

export function demo(s: Skill): { el: HTMLElement; stop: () => void } {
  const frames = record(s);
  const screen = h('pre.demo-screen');
  const key = h('div.demo-key');
  const rows = s.demo.view ?? Math.max(...frames.map((f) => f.lines.length));
  screen.style.minHeight = `${rows * 1.6 + 1.6}em`;
  let i = 0;
  let timer = 0;
  const draw = () => {
    const f = frames[i];
    let pos = 0;
    screen.replaceChildren(...f.lines.map((line, l) => {
      const hidden = s.demo.view && (l < f.top || l >= f.top + s.demo.view);
      const row = h('div', { hidden: !!hidden });
      [...line, ' '].forEach((c, ch) => {
        const on = f.line === l && f.ch === ch;
        const sel = f.sel.some(([a, b]) => pos >= a && pos < b);
        pos++;
        if (on || sel) row.append(h('span', { className: on ? (f.mode === 'insert' ? 'thin' : 'block') : 'sel' }, c));
        else row.append(c);
      });
      return row;
    }), h('div.demo-cmd', {}, f.cmd || (f.mode === 'normal' ? '' : `-- ${f.mode.toUpperCase()} --`)));
    key.replaceChildren(f.key ? cap(f.key, 'pressed') : '');
    const wait = i === 0 ? 700 : i === frames.length - 1 ? 1500 : 420;
    i = (i + 1) % frames.length;
    timer = window.setTimeout(draw, wait);
  };
  draw();
  return { el: h('div.demo', { 'aria-hidden': 'true' }, screen, key), stop: () => clearTimeout(timer) };
}
