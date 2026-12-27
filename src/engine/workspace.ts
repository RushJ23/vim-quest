/**
 * Buffers, windows and splits. CodeMirror is one editor on one file, so this layer adds the
 * Vim commands that sit above it: :w :q :e :ls :b :sp :vs and Ctrl-w.
 */
import type { EditorState, Extension } from '@codemirror/state';
import { Pane, type Spot } from './pane';

interface Buffer { name: string; text: string; saved: string; state?: EditorState }
export interface Win { pane: Pane; buffer: string; el: HTMLElement; bar: HTMLElement }
type Layout = Win | { dir: 'row' | 'column'; kids: Layout[] };
type Rect = { x: number; y: number; w: number; h: number };

const isWin = (l: Layout): l is Win => 'pane' in l;

export type ExEvent =
  | { type: 'write'; file: string }
  | { type: 'quit'; forced: boolean }
  /** A command for the game itself, such as ":hint". */
  | { type: 'game'; command: string };

const EX = /^\s*(w|write|wa|wall|q|quit|clo|close|qa|qall|wq|x|xit|wqa|xa|e|edit|sp|split|new|vs|vsp|vsplit|on|only|winc|wincmd|ls|buffers|files|b|buffer|bn|bnext|bp|bprevious|r|read|h|help)(!|\s|\d|$)/;
/** Commands for the game rather than for Vim. They cost no keystrokes. */
export const GAME_COMMANDS = /^\s*(hint|restart|map|mute|cheat|drills|help|solve)\s*$/;

export interface WorkspaceOptions {
  file?: string;
  text: string;
  start?: Spot;
  files?: Record<string, string>;
  dirty?: boolean;
  extra?: Extension;
  onEx?: (e: ExEvent) => void;
}

export class Workspace {
  readonly root = document.createElement('div');
  readonly buffers = new Map<string, Buffer>();
  private layout: Layout;
  active: Win;
  message = '';
  private ctrlW = false;

  constructor(private opts: WorkspaceOptions) {
    this.root.className = 'workspace';
    const name = opts.file ?? 'page.txt';
    this.buffers.set(name, { name, text: opts.text, saved: opts.dirty ? '\0' : opts.text });
    for (const [n, text] of Object.entries(opts.files ?? {})) {
      // Files on disk. They become listed buffers once opened.
      if (n !== name) this.disk.set(n, text);
    }
    this.active = this.makeWin(name);
    if (opts.start) this.active.pane.setCursor(opts.start);
    this.layout = this.active;
    this.render();
  }

  private disk = new Map<string, string>();
  get fileNames(): string[] { return [...this.buffers.keys(), ...[...this.disk.keys()].filter((k) => !this.buffers.has(k))]; }

  get pane(): Pane { return this.active.pane; }
  get windows(): Win[] {
    const walk = (l: Layout): Win[] => (isWin(l) ? [l] : l.kids.flatMap(walk));
    return walk(this.layout);
  }

  textOf(name: string): string {
    const win = this.windows.find((w) => w.buffer === name);
    return win ? win.pane.text : this.buffers.get(name)?.text ?? this.disk.get(name) ?? '';
  }
  isModified(name: string): boolean {
    const b = this.buffers.get(name);
    return !!b && this.textOf(name) !== b.saved;
  }
  savedText(name: string): string | undefined { return this.buffers.get(name)?.saved ?? this.disk.get(name); }

  /** ZZ is :x and ZQ is :q!. */
  private bigZ = false;

  press(key: string) {
    this.message = '';
    const { pane } = this;
    const last = this.active;
    if (this.ctrlW) {
      this.ctrlW = false;
      this.windowCommand(key.replace(/^<C-(.)>$/, '$1'));
    } else if (this.bigZ) {
      this.bigZ = false;
      if (key === 'Z') this.ex('x');
      else if (key === 'Q') this.ex('q!');
    } else if (key === 'Z' && pane.mode === 'normal' && !pane.isPending && !pane.cmdline) {
      this.bigZ = true;
    } else if (key === '<C-w>' && pane.mode !== 'insert' && !pane.cmdline) {
      this.ctrlW = true;
    } else {
      pane.press(key);
      this.message ||= pane.message;
      this.syncTwins();
    }
    if (this.active !== last && last.pane.cm) this.pane.adoptRepeat(last.pane);
    this.updateBars();
  }
  get isPending(): boolean { return this.ctrlW || this.bigZ || this.pane.isPending; }
  get pendingWindowKey(): boolean { return this.ctrlW; }

  // ---- windows ----

  private makeWin(buffer: string): Win {
    const el = document.createElement('div');
    el.className = 'win';
    const bar = document.createElement('div');
    bar.className = 'winbar';
    const b = this.buffers.get(buffer)!;
    const pane = new Pane(b.text, undefined, el, this.opts.extra);
    el.append(bar);
    pane.ex = { owns: (line) => EX.test(line) || GAME_COMMANDS.test(line), run: (line) => this.ex(line) };
    return { pane, buffer, el, bar };
  }

  private split(dir: 'row' | 'column', file?: string) {
    const old = this.active;
    this.stash(old);
    const win = this.makeWin(old.buffer);
    win.pane.setCursor(old.pane.cursor);
    // New windows open above or to the left, as Vim does by default.
    this.layout = this.replace(this.layout, old, { dir, kids: [win, old] });
    this.active = win;
    if (file) this.open(file);
    this.render();
  }

  private replace(l: Layout, target: Win, by: Layout | null): Layout {
    if (l === target) return by!;
    if (isWin(l)) return l;
    const kids = l.kids.flatMap((k) => (k === target && by === null ? [] : [this.replace(k, target, by)]));
    return kids.length === 1 ? kids[0] : { dir: l.dir, kids };
  }

  private close(win: Win) {
    this.stash(win);
    const list = this.windows;
    const next = list[(list.indexOf(win) + 1) % list.length];
    this.layout = this.replace(this.layout, win, null);
    win.pane.destroy();
    this.active = next;
    this.render();
  }

  private rects(l: Layout = this.layout, r: Rect = { x: 0, y: 0, w: 1, h: 1 }, out = new Map<Win, Rect>()) {
    if (isWin(l)) return out.set(l, r);
    l.kids.forEach((k, i) => {
      const n = l.kids.length;
      this.rects(k, l.dir === 'row' ? { ...r, x: r.x + (r.w * i) / n, w: r.w / n } : { ...r, y: r.y + (r.h * i) / n, h: r.h / n }, out);
    });
    return out;
  }

  private windowCommand(key: string) {
    const list = this.windows;
    const step: Record<string, [number, number]> = { h: [-1, 0], l: [1, 0], j: [0, 1], k: [0, -1] };
    if (step[key]) {
      const rects = this.rects();
      const me = rects.get(this.active)!;
      const [dx, dy] = step[key];
      const mid = (r: Rect) => [r.x + r.w / 2, r.y + r.h / 2];
      const [mx, my] = mid(me);
      const target = list.filter((w) => w !== this.active).map((w) => ({ w, r: rects.get(w)! }))
        .filter(({ r }) => (dx ? Math.sign(mid(r)[0] - mx) === dx && r.y < me.y + me.h && r.y + r.h > me.y
          : Math.sign(mid(r)[1] - my) === dy && r.x < me.x + me.w && r.x + r.w > me.x))
        .sort((a, b) => Math.hypot(mid(a.r)[0] - mx, mid(a.r)[1] - my) - Math.hypot(mid(b.r)[0] - mx, mid(b.r)[1] - my))[0];
      if (target) this.active = target.w;
    } else if (key === 'w') this.active = list[(list.indexOf(this.active) + 1) % list.length];
    else if (key === 'v') this.split('row');
    else if (key === 's') this.split('column');
    else if (key === 'o') list.filter((w) => w !== this.active).forEach((w) => this.close2(w));
    else if (key === 'c' || key === 'q') { if (list.length > 1) this.close(this.active); else this.message = 'E444: Cannot close last window'; }
    this.updateBars();
  }
  private close2(w: Win) { const keep = this.active; this.close(w); this.active = keep; }

  // ---- buffers ----

  private stash(win: Win) {
    const b = this.buffers.get(win.buffer)!;
    b.text = win.pane.text;
    b.state = win.pane.view.state;
  }

  private open(name: string) {
    if (!this.buffers.has(name)) {
      const text = this.disk.get(name) ?? '';
      if (!this.disk.has(name)) this.message = `"${name}" [New]`;
      this.buffers.set(name, { name, text, saved: text });
    }
    const win = this.active;
    if (win.buffer === name) return;
    this.stash(win);
    const b = this.buffers.get(name)!;
    const twin = this.windows.find((w) => w !== win && w.buffer === name);
    if (twin) this.stash(twin);
    win.buffer = name;
    if (b.state) win.pane.loadState(b.state);
    else win.pane.loadText(b.text);
    this.updateBars();
  }

  /** Two windows on one buffer show the same text. */
  /** :w! over a file that is already open: every window on it shows the new text. */
  private reload(name: string, text: string) {
    const b = this.buffers.get(name);
    if (!b) return;
    b.text = b.saved = text;
    // Its undo history belongs to the old text.
    b.state = undefined;
    for (const w of this.windows) if (w.buffer === name) w.pane.loadText(text);
  }

  private syncTwins() {
    const text = this.pane.text;
    for (const w of this.windows) {
      if (w === this.active || w.buffer !== this.active.buffer || w.pane.text === text) continue;
      const old = w.pane.text;
      let a = 0;
      while (a < old.length && a < text.length && old[a] === text[a]) a++;
      let z = 0;
      while (z < old.length - a && z < text.length - a && old[old.length - 1 - z] === text[text.length - 1 - z]) z++;
      w.pane.view.dispatch({ changes: { from: a, to: old.length - z, insert: text.slice(a, text.length - z) } });
    }
  }

  // ---- command line ----

  private ex(line: string): void {
    // Levels that teach :help bring a page of it. Elsewhere it opens the cheat sheet.
    if (/^\s*h(elp)?(\s|$)/.test(line)) {
      if (!this.disk.has('help.txt')) this.opts.onEx?.({ type: 'game', command: 'help' });
      else if (this.active.buffer !== 'help.txt') this.split('column', 'help.txt');
      return;
    }
    if (GAME_COMMANDS.test(line)) return this.opts.onEx?.({ type: 'game', command: line.trim() });
    const [, cmd, bang, arg] = /^\s*([a-zA-Z]*)(!?)\s*(.*?)\s*$/.exec(line) ?? [];
    const emit = (e: ExEvent) => this.opts.onEx?.(e);
    const name = this.active.buffer;
    const write = (n: string) => { const b = this.buffers.get(n); if (b) b.saved = this.textOf(n); };
    const quit = (forced: boolean) => {
      if (this.windows.length > 1) return this.close(this.active);
      const dirty = [...this.buffers.keys()].find((n) => this.isModified(n));
      if (dirty && !forced) { this.message = 'E37: No write since last change (add ! to override)'; return; }
      emit({ type: 'quit', forced });
    };
    const list = [...this.buffers.keys()];
    switch (cmd) {
      case 'w': case 'write':
        if (arg && arg !== name) {
          if (this.fileNames.includes(arg) && !bang) { this.message = 'E13: File exists (add ! to override)'; return; }
          const known = this.fileNames.includes(arg);
          const text = this.textOf(name);
          this.disk.set(arg, text);
          this.message = `"${arg}"${known ? '' : ' [New]'} written`;
          this.reload(arg, text);
          return;
        }
        write(name);
        this.message = `"${name}" written`;
        emit({ type: 'write', file: name });
        return;
      case 'wa': case 'wall':
        list.forEach(write);
        this.message = `${list.length} files written`;
        emit({ type: 'write', file: name });
        return;
      case 'q': case 'quit': case 'close': case 'clo': quit(!!bang); return;
      case 'qa': case 'qall':
        if (!bang && list.some((n) => this.isModified(n))) this.message = 'E37: No write since last change (add ! to override)';
        else emit({ type: 'quit', forced: !!bang });
        return;
      case 'wq': case 'x': case 'xit': case 'wqa': case 'xa':
        if (cmd.endsWith('a')) list.forEach(write); else write(name);
        emit({ type: 'write', file: name });
        if (cmd.endsWith('a')) emit({ type: 'quit', forced: false }); else quit(false);
        return;
      case 'r': case 'read': {
        if (!this.fileNames.includes(arg)) { this.message = arg ? `E484: Can't open file ${arg}` : 'E32: No file name'; return; }
        const at = this.pane.view.state.doc.line(this.pane.cursor.line + 1).to;
        const text = this.textOf(arg);
        this.pane.insertAt(at, `\n${text}`);
        this.pane.setCursor({ line: this.pane.cursor.line + 1, ch: /^\s*/.exec(text)![0].length });
        return;
      }
      case 'e': case 'edit':
        if (arg) this.open(arg);
        else if (bang) { const b = this.buffers.get(name)!; this.pane.loadText(b.saved === '\0' ? b.text : b.saved); }
        return;
      case 'sp': case 'split': case 'new': this.split('column', arg); return;
      case 'vs': case 'vsp': case 'vsplit': this.split('row', arg); return;
      case 'on': case 'only': this.windowCommand('o'); return;
      case 'winc': case 'wincmd': this.windowCommand(arg); return;
      case 'ls': case 'buffers': case 'files':
        this.message = list.map((n, i) => `${i + 1} ${n === name ? '%a' : '  '} "${n}"${this.isModified(n) ? ' +' : ''}`).join('\n');
        return;
      case 'b': case 'buffer': {
        const target = /^\d+$/.test(arg) ? list[Number(arg) - 1] : list.filter((n) => n.includes(arg))[0];
        if (target) this.open(target);
        else this.message = `E86: Buffer ${arg} does not exist`;
        return;
      }
      case 'bn': case 'bnext': this.open(list[(list.indexOf(name) + 1) % list.length]); return;
      case 'bp': case 'bprevious': this.open(list[(list.indexOf(name) - 1 + list.length) % list.length]); return;
    }
  }

  // ---- DOM ----

  private render() {
    const build = (l: Layout): HTMLElement => {
      if (isWin(l)) return l.el;
      const box = document.createElement('div');
      box.className = `split ${l.dir}`;
      box.append(...l.kids.map(build));
      return box;
    };
    this.root.replaceChildren(build(this.layout));
    this.updateBars();
  }
  private updateBars() {
    const many = this.windows.length > 1 || this.fileNames.length > 1;
    for (const w of this.windows) {
      w.el.classList.toggle('active', w === this.active);
      w.bar.textContent = many ? `${w.buffer}${this.isModified(w.buffer) ? ' [+]' : ''}` : '';
      w.bar.hidden = !many;
    }
  }

  destroy() { this.windows.forEach((w) => w.pane.destroy()); this.root.remove(); }
}
