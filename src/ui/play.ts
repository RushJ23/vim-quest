/** Runs one level: cards, play, result. Shared by the campaign and the drills. */
import { LEVELS, UNITS } from '../content';
import { skill } from '../content/skills';
import type { Level } from '../content/types';
import { keyLabel, parseKeys } from '../engine/keys';
import { Pane, installClipboard, isRecording, recordingInto, register, resetVim } from '../engine/pane';
import { BenchRun, type BenchEvent } from '../game/bench';
import { allowedMoves, type Allowed } from '../game/moves';
import { FLAMES, sparksFor } from '../game/save';
import { TrekRun, type TrekEvent } from '../game/trek';
import type { App, Screen } from './app';
import { BenchView, editorLook } from './bench-view';
import { demo } from './demo';
import { cap, h } from './dom';
import { sfx } from './sound';
import { drawFlame, drawMoth } from './stage';
import { TrekView } from './trek-view';

export interface Outcome { keys: number; par: number; stumbles: number; ms: number }
export interface PlayOptions {
  level: Level;
  /** Text in the top left, such as "2-3" or "Drill 4 of 10". */
  label: string;
  /** Motions allowed in treks. Defaults to what the campaign has taught by this level. */
  allowed?: Allowed;
  skipCards?: boolean;
  onWin: (o: Outcome) => WinInfo | void;
  /** Called by Enter on the result, or straight away if onWin returned nothing. */
  onNext: () => void;
  onLeave: () => void;
}
export interface WinInfo { sparks: number; notes: string[]; nextLabel: string }

/** Solution keys as caps, with typed text folded into one wide cap. */
export function capsFor(level: Level): { label: string; count: number; typed: boolean }[] {
  const keys = parseKeys(level.solution);
  resetVim();
  const pane = new Pane(level.text, level.start);
  pane.ex = { owns: (l) => /^(w|q|e|ls|b|vs|sp|r|h)/.test(l), run: () => {} };
  const out: { label: string; count: number; typed: boolean }[] = [];
  let afterCtrlW = false;
  for (const k of keys) {
    const typing = (pane.mode === 'insert' || !!pane.cmdline) && (k.length === 1);
    const prev = out[out.length - 1];
    if (typing && prev?.typed) { prev.label += k; prev.count++; }
    else out.push({ label: typing ? k : keyLabel(k), count: 1, typed: typing });
    if (k === '<C-w>' || afterCtrlW) afterCtrlW = k === '<C-w>';
    else pane.press(k);
  }
  pane.destroy();
  resetVim();
  return out;
}

export class PlayScreen implements Screen {
  readonly el = h('main.play');
  private run!: TrekRun | BenchRun;
  private view!: TrekView | BenchView;
  private overlay: { el: HTMLElement; key: (k: string) => void; close: () => void } | null = null;
  private stumbles = 0;
  private started = 0;
  private message = '';
  private messageBad = false;
  private speech = '';
  private auto = 0;
  private solving = false;
  private gone = false;
  private readonly par: number;
  private readonly caps: ReturnType<typeof capsFor> | null;

  private counter = h('div.counter');
  private candle = h('div.candle');
  private strip = h('div.strip');
  private line = h('footer.statusline', { role: 'status' });
  private bubble = h('div.bubble');
  private slot = h('div.slot');
  private drawers = h('div.drawers');

  constructor(private app: App, private opts: PlayOptions) {
    const { level } = opts;
    this.par = parseKeys(level.solution).length;
    installClipboard();
    this.caps = level.guided ? capsFor(level) : null;
    app.stage.palette = UNITS[level.unit - 1].palette;
    app.applyPalette();
    this.el.append(
      h('header.bar', {},
        h('div.where', {}, h('span.label', {}, opts.label), h('h1', {}, level.kind === 'bench' && level.boss ? level.boss : level.title)),
        this.candle, this.counter,
        h('nav.tools', {}, ...(['hint', 'restart', 'map'] as const).map((c) =>
          h('button', { type: 'button', onclick: () => this.command(c), title: `or type :${c}` }, `:${c}`)))),
      this.slot, this.drawers, this.strip, this.bubble, this.line);
    this.begin();
    if (level.cards.length && !opts.skipCards) this.showCards();
  }

  private get level() { return this.opts.level; }

  /** (Re)start the level from scratch. */
  private begin() {
    clearTimeout(this.auto);
    this.solving = false;
    this.run?.destroy();
    resetVim();
    installClipboard();
    const { level, app } = this;
    if (level.kind === 'trek') {
      this.run = new TrekRun(level, this.opts.allowed ?? allowedMoves(level, LEVELS));
      this.view = new TrekView(app.stage, this.run, level, FLAMES[app.save.flame].colors, app.save.heat);
      this.slot.replaceChildren();
    } else {
      this.run = new BenchRun(level, editorLook);
      this.view = new BenchView(app.stage, this.run, level);
      this.slot.replaceChildren(this.view.el);
    }
    this.message = '';
    this.started = performance.now();
    this.say(level.brief);
    app.stage.painter = (g, t, dt) => this.view.paint(g, t, dt);
    app.stage.overlay = (g, t) => {
      const r = this.bubble.getBoundingClientRect();
      drawMoth(g, r.left - 34, r.top + 26 + Math.sin(t * 2) * 5, 24, t);
      this.overlayPaint?.(g, t);
    };
    this.refresh();
  }
  private overlayPaint: ((g: CanvasRenderingContext2D, t: number) => void) | null = null;

  key(token: string) {
    if (this.overlay) return this.overlay.key(token);
    if (this.solving) { if (token === '<Esc>') this.begin(); return; }
    this.feed(token);
  }

  private feed(token: string) {
    const { run, view } = this;
    if (run.over) return;
    if (/^<(Up|Down|Left|Right)>$/.test(token)) {
      sfx.no();
      this.say('Arrows? Up here we use h j k l. Your fingers will thank you in a week.');
      return;
    }
    // Tab and Ctrl-i are the same key to Vim, so either follows the guide.
    const vimPane = run instanceof TrekRun ? run.pane : run.work.pane;
    if (token === '<Tab>' && vimPane.mode !== 'insert' && vimPane.mode !== 'replace' && !vimPane.cmdline) token = '<C-i>';
    const events = run.press(token) as (TrekEvent | BenchEvent)[];
    const silent = events.some((e) => ['move', 'bump', 'unlit'].includes(e.type));
    if (!silent) sfx.key();
    this.message = '';
    for (const e of events) this.react(e);
    if (this.gone || this.run !== run) return; // that key left the level or restarted it
    if (view instanceof TrekView) view.query = run instanceof TrekRun && run.pane.cmdline && '/?'.includes(run.pane.cmdline.prefix) ? run.pane.cmdline.text : '';
    view.apply(events as any);
    this.refresh();
  }

  private react(e: TrekEvent | BenchEvent) {
    switch (e.type) {
      case 'message': this.message = e.text; this.messageBad = /^E\d+|not|No /.test(e.text); break;
      case 'unlit': {
        const known = e.key.length === 1 && /[iaoIAOxdcypP.vVrRJ~]/.test(e.key);
        this.say(known ? 'Nothing to edit out here. This part is all about moving.' : `"${keyLabel(e.key)}" is not lit yet. Use the moves you have learned so far.`);
        break;
      }
      case 'bump': this.stumbles += 0.34; this.say('Ink! You cannot land there. Jump past it, or go around.'); break;
      case 'cold': this.say('A moon ember. It comes loose only in the moonbeam, so bring this line to the middle: zz.'); break;
      case 'locked': this.say('The lantern is still shut. Collect every ember first.'); break;
      case 'ember': if (e.left === 0) this.say('That is all of them. The lantern is open.'); break;
      case 'page': this.app.foundPage(this.level.unit); break;
      case 'game': this.command(e.command); break;
      case 'leave': this.opts.onLeave(); break;
      case 'win': this.win(); break;
      case 'fail': this.fail(e.reason); break;
    }
  }

  private command(c: string) {
    switch (c.trim()) {
      case 'hint':
        this.stumbles++;
        this.say(this.level.hint ?? `The shortest way we know starts with ${parseKeys(this.level.solution).slice(0, 2).map(keyLabel).join(' ')}.`);
        break;
      case 'restart': this.stumbles++; this.closeOverlay(); this.begin(); break;
      case 'solve': this.stumbles += 2; this.closeOverlay(); this.solve(); break;
      case 'map': this.opts.onLeave(); break;
      case 'mute': this.app.toggleMute(); break;
      case 'cheat': case 'help': this.app.showCheat(true); break;
      case 'drills': this.app.showDrills(); break;
      case '': break;
      default: // only treks send these on: at a bench Vim itself answers
        if (/^([\d%.,$'<>]|w|x|e|s|r|g|b|ls|sp|vs|set|noh|d|m|norm)/.test(c)) this.say('A real command, but there is nothing here to use it on. This part is all about moving.');
        else { this.message = `E492: Not an editor command: ${c}`; this.messageBad = true; }
    }
  }

  /** Let Tilde play the stored solution. */
  private solve() {
    this.begin();
    this.solving = true;
    this.say('Watch my wings. Esc stops me.');
    const keys = parseKeys(this.level.solution);
    const step = () => {
      const k = keys.shift();
      if (!k) { this.auto = window.setTimeout(() => { this.begin(); this.say('Your turn.'); }, 1300); return; }
      const events = this.run.press(k) as (TrekEvent | BenchEvent)[];
      sfx.key();
      this.view.apply(events as any);
      this.message = '';
      this.refresh();
      this.strip.replaceChildren(cap(keyLabel(k), 'pressed'));
      this.auto = window.setTimeout(step, keys.length > 40 ? 150 : 330);
    };
    this.auto = window.setTimeout(step, 600);
  }

  private say(text: string) {
    if (text === this.speech) return;
    this.speech = text;
    this.bubble.textContent = text;
    this.bubble.classList.remove('pop');
    void this.bubble.offsetWidth;
    this.bubble.classList.add('pop');
  }

  // ---- HUD ----

  private refresh() {
    const { run, level, par } = this;
    const n = run.keys.length;
    this.counter.replaceChildren(h('b', { className: n > par ? 'over' : '' }, String(n)), h('span', {}, `keys, par ${par}`));
    const budget = run instanceof BenchRun ? run.budgetLeft : null;
    this.candle.hidden = budget === null && !(run instanceof TrekRun && level.kind === 'trek' && level.tide);
    if (budget !== null && level.kind === 'bench') {
      const k = budget / level.budget!;
      const health = this.view instanceof BenchView ? this.view.health : 0;
      this.candle.replaceChildren(
        h('div.meter.ink', { title: 'Boss health' }, h('i', { style: `width:${health * 100}%` } as any)),
        h('div.meter.wax', { title: 'Keystrokes left', className: `meter wax ${k < 0.25 ? 'low' : ''}` }, h('i', { style: `width:${k * 100}%` } as any), h('span', {}, `${budget} keys left`)));
    } else if (run instanceof TrekRun && run.keysToFlood !== null) {
      this.candle.replaceChildren(h('div.tide-note', {}, `ink moves in ${Math.max(1, run.keysToFlood)}`));
    }
    this.refreshStrip();
    this.refreshDrawers();

    const pane = run instanceof TrekRun ? run.pane : run.work.pane;
    if (!pane.cm) return;
    const cmd = pane.cmdline;
    const { line, ch } = pane.cursor;
    const mode = pane.mode;
    this.line.className = `statusline mode-${mode.split(' ')[0]}`;
    const pending = run instanceof BenchRun && run.work.pendingWindowKey ? '^W' : this.pendingText(pane);
    this.line.replaceChildren(
      h('span.mode', {}, mode === 'normal' ? 'NORMAL' : mode.toUpperCase()),
      isRecording() ? h('span.rec', {}, `recording @${recordingInto()}`) : '',
      cmd ? h('span.cmd', {}, cmd.prefix, cmd.text, h('i.caret')) : h('span.msg', { className: `msg${this.messageBad ? ' bad' : ''}` }, this.message),
      h('span.pending', {}, pending), h('span.ruler', {}, `${line + 1},${ch + 1}`));
  }

  private lastKeys: string[] = [];
  private pendingText(pane: Pane): string {
    if (!pane.isPending) { this.lastKeys = []; return ''; }
    this.lastKeys.push(this.run.keys[this.run.keys.length - 1] ?? '');
    return this.lastKeys.join('');
  }

  private refreshStrip() {
    if (!this.caps || this.solving) { if (!this.solving) this.strip.replaceChildren(); return; }
    const want = parseKeys(this.level.solution);
    const typed = this.run.keys;
    const on = typed.every((k, i) => want[i] === k);
    this.strip.classList.toggle('lost', !on);
    if (!on) {
      this.strip.replaceChildren(h('span.strip-note', {}, 'Your own way now. That is fine. ', h('code', {}, ':restart'), ' brings the keys back.'));
      return;
    }
    let at = 0;
    const els = this.caps.map((c) => {
      const from = at;
      at += c.count;
      const state = typed.length >= at ? 'done' : typed.length >= from ? 'next' : '';
      return cap(c.typed ? (c.label === ' ' ? 'Space' : c.label.replace(/ /g, '␣')) : c.label, `${state}${c.typed ? ' typed' : ''}`);
    });
    const now = Math.max(0, els.findIndex((e) => e.classList.contains('next')));
    this.strip.replaceChildren(h('span.strip-note', {}, 'Press'), ...els.slice(Math.max(0, now - 3), now + 12));
  }

  /** Registers matter from unit 13, so show them. */
  private refreshDrawers() {
    const { level } = this;
    const show = level.kind === 'bench' && level.uses.some((u) => u.startsWith('"'));
    this.drawers.hidden = !show;
    if (!show) return;
    const names = ['"', '0', 'a', 'b', '+'].filter((n) => register(n));
    this.drawers.replaceChildren(...names.map((n) => h('div.drawer', {}, h('b', {}, n === '"' ? 'p' : n), register(n).replace(/\n$/, '↵').slice(0, 40))));
  }

  // ---- overlays ----

  private open(el: HTMLElement, key: (k: string) => void, onClose?: () => void) {
    this.closeOverlay();
    this.el.append(el);
    this.overlay = { el, key, close: () => { onClose?.(); el.remove(); } };
  }
  private closeOverlay() { this.overlay?.close(); this.overlay = null; this.overlayPaint = null; }

  private showCards() {
    const { cards } = this.level;
    let i = 0;
    const show = () => {
      const s = skill(cards[i]);
      const d = demo(s);
      const go = (step: number) => {
        sfx.menu();
        i += step;
        if (i < 0) i = 0;
        if (i >= cards.length) { this.closeOverlay(); resetVim(); this.begin(); } else show();
      };
      this.open(h('div.overlay', {}, h('article.card', {},
        h('p.card-kind', {}, cards.length > 1 ? `New command, ${i + 1} of ${cards.length}` : 'New command'),
        h('div.card-keys', {}, ...s.keys.split(' ').map((k) => cap(k, 'big'))),
        h('h2', {}, s.name), h('p.card-what', {}, s.what), h('p.card-hook', {}, s.hook), d.el,
        h('button.go', { type: 'button', onclick: () => go(1) }, i === cards.length - 1 ? 'Try it' : 'Next', cap('Enter')))),
      (k) => { if (k === '<CR>' || k === ' ' || k === 'l') go(1); else if (k === 'h') go(-1); else if (k === '<Esc>') { this.closeOverlay(); this.begin(); } },
      d.stop);
    };
    show();
  }

  private win() {
    const { run, level, par } = this;
    const keys = run.keys.length;
    const outcome: Outcome = { keys, par, stumbles: Math.floor(this.stumbles), ms: performance.now() - this.started };
    const typed = [...run.keys];
    const info = this.opts.onWin(outcome);
    sfx.win(sparksFor(keys, par));
    if (!info) { this.auto = window.setTimeout(() => this.opts.onNext(), 900); return; }
    this.auto = window.setTimeout(() => {
      const title = keys < par ? 'Under par!' : keys === par ? 'Par. Perfect.' : info.sparks === 2 ? 'Close to par' : 'Lit';
      const sparks = [0, 1, 2].map((i) => h('span', { className: `spark ${i < info.sparks ? 'on' : ''}`, style: `animation-delay:${i * 180}ms` } as any));
      sparks.forEach((_, i) => { if (i < info.sparks) window.setTimeout(() => sfx.spark(i), 120 + i * 180); });
      const caps = capsFor(level);
      this.restoreRun();
      const canvas = this.app.save;
      this.open(h('div.overlay', {}, h('article.result', {},
        h('div.sparks', { 'aria-label': `${info.sparks} of 3 sparks` }, ...sparks),
        h('h2', {}, title),
        h('p.score', {}, h('b', {}, String(keys)), ` ${keys === 1 ? 'key' : 'keys'}, par ${par}`),
        ...info.notes.map((n) => h('p.note', {}, n)),
        h('div.compare', {},
          h('div', {}, h('h3', {}, 'The shortest way we know'), h('div.keys', {}, ...caps.map((c) => cap(c.typed ? c.label.replace(/ /g, '␣') : c.label, c.typed ? 'typed' : '')))),
          keys > par ? h('div', {}, h('h3', {}, 'You pressed'), h('div.keys.yours', {}, typed.slice(0, 160).map((k) => (k === ' ' ? '␣' : k.length > 1 ? keyLabel(k) + ' ' : k)).join(''))) : null),
        h('div.actions', {},
          h('button.go', { type: 'button', onclick: () => this.opts.onNext() }, info.nextLabel, cap('Enter')),
          h('button', { type: 'button', onclick: () => this.again() }, 'Again', cap('r')),
          h('button', { type: 'button', onclick: () => this.command('solve') }, 'Watch it', cap('s')),
          h('button', { type: 'button', onclick: () => this.opts.onLeave() }, 'Map', cap('m'))))),
      (k) => {
        if (k === '<CR>') this.opts.onNext();
        else if (k === 'r') this.again();
        else if (k === 's') this.command('solve');
        else if (k === 'm' || k === '<Esc>') this.opts.onLeave();
      });
      const box = this.overlay!.el.querySelector('.result')!;
      this.overlayPaint = (g, t) => {
        const r = box.getBoundingClientRect();
        drawFlame(g, r.left + r.width / 2, r.top + 4, 62, t, FLAMES[canvas.flame].colors, { mood: 'joy', heat: canvas.heat });
      };
    }, level.kind === 'bench' && level.boss ? 1100 : 650);
  }
  /** capsFor resets Vim's global state. The run is over, so there is nothing to restore but the hook. */
  private restoreRun() { installClipboard(); }
  private again() { this.stumbles = 0; this.closeOverlay(); this.begin(); }

  private fail(reason: string) {
    this.stumbles++;
    sfx.fail();
    this.app.stage.shake(0.5);
    this.auto = window.setTimeout(() => {
      this.open(h('div.overlay.dark', {}, h('article.result.failed', {},
        h('h2', {}, 'Snuffed out'), h('p.note', {}, reason),
        h('p.note', {}, this.level.hint ?? 'Tilde relights you. Look for the move that covers the most ground.'),
        h('div.actions', {},
          h('button.go', { type: 'button', onclick: () => { this.closeOverlay(); this.begin(); } }, 'Light up again', cap('Enter')),
          h('button', { type: 'button', onclick: () => this.command('solve') }, 'Watch it', cap('s')),
          h('button', { type: 'button', onclick: () => this.opts.onLeave() }, 'Map', cap('m'))))),
      (k) => {
        if (k === '<CR>' || k === 'r') { this.closeOverlay(); this.begin(); }
        else if (k === 's') this.command('solve');
        else if (k === 'm' || k === '<Esc>') this.opts.onLeave();
      });
    }, 500);
  }

  destroy() {
    this.gone = true;
    clearTimeout(this.auto);
    this.closeOverlay();
    this.run.destroy();
    this.app.stage.painter = null;
    this.app.stage.overlay = null;
    this.el.remove();
  }
}
