/** The Archive from the outside: 17 wings on a winding stair. Moves with h j k l, of course. */
import { LEVELS, UNITS } from '../content';
import type { Level } from '../content/types';
import { FLAMES, isDone, isOpen, nextLevel, totalSparks } from '../game/save';
import { DRILL_SIZE, type App, type Screen } from './app';
import { cap, h } from './dom';
import { sfx } from './sound';
import { drawFlame } from './stage';

export class MapScreen implements Screen {
  readonly el = h('main.map');
  private unit: number;
  private level: number;
  private at = { x: 0, y: 0, ready: false };
  private count = '';
  private g = false;
  private path = h('div.path', { role: 'list', 'aria-label': 'Wings of the Archive' });
  private panel = h('section.wing');

  constructor(private app: App, start?: Level) {
    const here = start ?? nextLevel(app.save);
    this.unit = here.unit - 1;
    this.level = Math.max(0, UNITS[this.unit].levels.indexOf(here));
    const { save } = app;
    const due = Math.min(DRILL_SIZE, app.dueCount());
    this.el.append(
      h('header.map-bar', {}, h('h1', {}, 'Wick'),
        h('div.stats', {},
          h('span', {}, h('b', {}, String(totalSparks(save))), ` of ${LEVELS.length * 3} sparks`),
          h('span', {}, h('b', {}, String(save.streak.days)), save.streak.days === 1 ? ' day' : ' days in a row'),
          h('span', {}, h('b', {}, String(save.pages.length)), ' of 17 pages'))),
      this.path, this.panel,
      h('footer.map-keys', {},
        this.action('d', due ? `Daily drills (${due} due)` : 'Drills', () => app.showDrills(), due > 0),
        this.action('c', 'Cheat sheet', () => app.showCheat()),
        this.action('p', 'Lost pages', () => app.showPages()),
        this.action('f', 'Flame colour', () => app.cycleFlame()),
        this.action('s', 'Sound', () => app.toggleMute()),
        h('span.map-help', {}, 'Move with ', cap('h'), cap('j'), cap('k'), cap('l'), ', go in with ', cap('Enter'))));
    this.draw();
    app.stage.painter = (_g, _t, dt) => {
      const node = this.path.children[this.unit]?.getBoundingClientRect();
      if (!node) return;
      const x = node.left + node.width / 2;
      const y = node.top + 26;
      if (!this.at.ready) this.at = { x, y, ready: true };
      const k = Math.min(1, dt * 10);
      this.at.x += (x - this.at.x) * k;
      this.at.y += (y - this.at.y) * k;
    };
    app.stage.overlay = (g, t) => {
      if (this.at.ready) drawFlame(g, this.at.x, this.at.y, 40, t, FLAMES[app.save.flame].colors, { heat: app.save.heat });
    };
  }

  private action(k: string, label: string, onclick: () => void, hot = false) {
    return h('button', { type: 'button', onclick, className: hot ? 'hot' : '' }, cap(k), label);
  }

  private draw() {
    const { save, stage } = this.app;
    const u = UNITS[this.unit];
    stage.palette = u.palette;
    this.app.applyPalette();
    this.path.replaceChildren(...UNITS.map((x, i) => {
      const done = x.levels.filter((l) => isDone(save, l.id)).length;
      const open = isOpen(save, x.levels[0]);
      const el = h('button', {
        type: 'button', className: `node ${done === x.levels.length ? 'lit' : open ? 'open' : 'shut'} ${i === this.unit ? 'here' : ''}`,
        onclick: () => { this.unit = i; this.level = this.firstTodo(i); this.draw(); },
      }, h('span.lamp', { style: `--c:${x.palette.accent}` } as any), h('span.n', {}, String(x.n)), h('span.node-name', {}, x.topic));
      el.setAttribute('role', 'listitem');
      return el;
    }));
    const open = isOpen(save, u.levels[0]);
    this.panel.replaceChildren(
      h('div.wing-story', {}, h('h2', {}, u.name), h('p.topic', {}, u.topic), h('p', {}, open || save.unlocked ? u.story : 'Still dark. Finish the wing before it, or type U to unlock everything.')),
      h('ol.levels', {}, ...u.levels.map((l, i) => {
        const s = save.levels[l.id];
        const ok = isOpen(save, l);
        const li = h('li', {}, h('button', {
          type: 'button', className: `${i === this.level ? 'here' : ''} ${ok ? '' : 'shut'}`, disabled: !ok,
          onclick: () => { this.level = i; this.enter(); },
        }, h('span.lv', {}, l.id), h('span.lt', {}, l.title), l.boss ? h('span.boss-tag', {}, 'boss') : null,
        h('span.sp', {}, s ? '✦'.repeat(s.sparks) + '✧'.repeat(3 - s.sparks) : '')));
        return li;
      })));
    this.panel.querySelector('.levels .here')?.scrollIntoView({ block: 'nearest' });
  }

  private firstTodo(unit: number) {
    const i = UNITS[unit].levels.findIndex((l) => !isDone(this.app.save, l.id));
    return i < 0 ? 0 : i;
  }

  private enter() {
    const l = UNITS[this.unit].levels[this.level];
    if (!isOpen(this.app.save, l)) { sfx.no(); this.app.toast('That one is still dark. Take them in order, or press U to unlock everything.'); return; }
    this.app.play(l);
  }

  key(k: string) {
    if (/^\d$/.test(k) && (k !== '0' || this.count)) { this.count += k; return; }
    const n = Number(this.count) || 1;
    const had = this.count !== '';
    this.count = '';
    const wasG = this.g;
    this.g = false;
    const toUnit = (i: number) => { this.unit = Math.max(0, Math.min(UNITS.length - 1, i)); this.level = this.firstTodo(this.unit); };
    const last = UNITS[this.unit].levels.length - 1;
    switch (k) {
      case 'h': case 'b': toUnit(this.unit - n); break;
      case 'l': case 'w': toUnit(this.unit + n); break;
      case 'j': this.level = Math.min(last, this.level + n); break;
      case 'k': this.level = Math.max(0, this.level - n); break;
      case '0': toUnit(0); break;
      case '$': toUnit(UNITS.length - 1); break;
      case 'G': toUnit(had ? n - 1 : UNITS.length - 1); break;
      case 'g': if (wasG) toUnit(0); else this.g = true; break;
      case '<CR>': case 'i': return this.enter();
      case 'd': return this.app.showDrills();
      case 'c': case '?': return this.app.showCheat();
      case 'p': return this.app.showPages();
      case 'f': return this.app.cycleFlame();
      case 's': return this.app.toggleMute();
      case 'U':
        this.app.save.unlocked = !this.app.save.unlocked;
        this.app.commit();
        this.app.toast(this.app.save.unlocked ? 'Every wing is open. Press U again to go back to the path.' : 'Back to the path.');
        break;
      default: return;
    }
    sfx.menu();
    this.draw();
  }

  destroy() { this.app.stage.painter = null; this.app.stage.overlay = null; this.el.remove(); }
}
