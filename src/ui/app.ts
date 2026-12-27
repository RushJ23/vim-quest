/** Screens, keyboard, save file. */
import { LEVELS, UNITS } from '../content';
import { PAGES } from '../content/pages';
import { SKILLS } from '../content/skills';
import type { Level } from '../content/types';
import { tokenFromEvent } from '../engine/keys';
import { allowedFor, makeDrill } from '../game/drills';
import { FLAMES, finishLevel, learned, load, nextLevel, sparksFor, store, totalSparks, touchStreak, type Save } from '../game/save';
import { INTERVALS, grade, isDue, newCard, pickSession } from '../game/srs';
import { cap, h } from './dom';
import { MapScreen } from './map';
import { PlayScreen } from './play';
import { setMuted, sfx } from './sound';
import { Stage, drawFlame, drawMoth } from './stage';

export interface Screen { el: HTMLElement; key: (token: string) => void; destroy: () => void }

export const DRILL_SIZE = 8;

export class App {
  readonly stage = new Stage();
  save: Save = load();
  private screen: Screen | null = null;
  private modal: Screen | null = null;

  constructor() {
    setMuted(this.save.mute);
    addEventListener('keydown', (e) => this.onKey(e), { capture: true });
    // Leaving a level half way should not leave keys stuck in the browser's own shortcuts.
    if (this.save.seen.includes('title')) this.showMap();
    else this.showTitle();
  }

  private onKey(e: KeyboardEvent) {
    // The engine listens for a few synthetic events of its own. Those are not key presses.
    if (!e.isTrusted) return;
    const token = tokenFromEvent(e);
    if (!token) return;
    const { target } = e;
    if (target instanceof HTMLButtonElement && (token === '<CR>' || token === ' ')) return;
    if (token === '<Tab>' && !(this.screen instanceof PlayScreen)) return;
    e.preventDefault();
    e.stopPropagation();
    if (target instanceof HTMLElement && target !== document.body && !(target instanceof HTMLInputElement)) target.blur();
    if (this.modal) this.modal.key(token);
    else this.screen?.key(token);
  }

  private go(make: () => Screen) {
    this.closeModal();
    this.screen?.destroy();
    this.screen = make();
    document.body.append(this.screen.el);
    window.scrollTo(0, 0);
  }

  commit() { store(this.save); }
  applyPalette() {
    const { bg, deep, glow, accent } = this.stage.palette;
    const s = document.documentElement.style;
    s.setProperty('--bg', bg);
    s.setProperty('--deep', deep);
    s.setProperty('--glow', glow);
    s.setProperty('--accent', accent);
  }

  toggleMute() {
    this.save.mute = !this.save.mute;
    setMuted(this.save.mute);
    this.commit();
    this.toast(this.save.mute ? 'Sound off' : 'Sound on');
  }
  toast(text: string) {
    const el = h('div.toast', { role: 'status' }, text);
    document.body.append(el);
    setTimeout(() => el.remove(), 2600);
  }

  foundPage(unit: number) {
    if (this.save.pages.includes(unit)) return;
    this.save.pages.push(unit);
    this.commit();
    this.toast(`Lost page found: ${UNITS[unit - 1].name}. Read it from the map with p.`);
  }

  // ---- screens ----

  showTitle() {
    this.go(() => {
      const start = () => {
        this.save.seen.push('title');
        this.commit();
        this.play(nextLevel(this.save));
      };
      const el = h('main.title', {},
        h('h1', {}, 'Wick'),
        h('p.tag', {}, 'The last flame in the Archive, and the language that moves it.'),
        h('p.story', {}, UNITS[0].story),
        h('button.go', { type: 'button', onclick: start }, 'Light the first lamp', cap('Enter')),
        h('p.small', {}, 'You will learn Vim. Five or ten minutes a day is plenty.'));
      this.stage.palette = UNITS[0].palette;
      this.applyPalette();
      this.stage.painter = (g, t) => {
        const title = el.querySelector('h1')!.getBoundingClientRect();
        const x = this.stage.w / 2;
        const y = title.top - 6;
        const pool = g.createRadialGradient(x, y, 0, x, y, 420);
        pool.addColorStop(0, '#ffb45455');
        pool.addColorStop(1, '#ffb45400');
        g.fillStyle = pool;
        g.fillRect(0, 0, this.stage.w, this.stage.h);
        drawFlame(g, x, y, 130, t, FLAMES[this.save.flame].colors);
        drawMoth(g, x + 120 + Math.sin(t) * 26, y - 90 + Math.sin(t * 1.7) * 14, 26, t);
      };
      return { el, key: (k) => { if (k === '<CR>' || k === ' ' || k === 'i') start(); }, destroy: () => { this.stage.painter = null; el.remove(); } };
    });
  }

  showMap(at?: Level) { this.go(() => new MapScreen(this, at)); }

  play(level: Level) {
    const after = LEVELS[LEVELS.indexOf(level) + 1];
    this.go(() => new PlayScreen(this, {
      level, label: level.id,
      onWin: ({ keys, par, stumbles }) => {
        const before = this.unlockedFlames();
        const r = finishLevel(this.save, level, keys, par, stumbles);
        const notes: string[] = [];
        if (keys < par) notes.push(`You beat our best by ${par - keys}. We are taking notes.`);
        if (this.save.heat >= 2) notes.push(`${this.save.heat} perfect levels in a row. Wick burns taller.`);
        const flame = this.unlockedFlames();
        if (flame > before) notes.push(`New flame colour: ${FLAMES[flame - 1].name}. Pick it on the map with f.`);
        const lastOfUnit = !after || after.unit !== level.unit;
        if (lastOfUnit) this.foundPage(level.unit);
        if (!after) notes.push('That was the last lamp. The whole Archive is lit. Thank you, Wick.');
        this.commit();
        return { sparks: r.sparks, notes, nextLabel: !after ? 'To the map' : lastOfUnit ? `On to ${UNITS[after.unit - 1].name}` : 'Next' };
      },
      onNext: () => (after && after.unit === level.unit ? this.play(after) : this.showMap(after ?? level)),
      onLeave: () => this.showMap(level),
    }));
  }

  private unlockedFlames() { const n = totalSparks(this.save); return FLAMES.filter((f) => f.need <= n).length; }

  dueCount() {
    if (learned(this.save).length < 3) return 0; // too few to make a session of
    return Object.values(this.save.skills).filter((c) => isDue(c)).length;
  }

  /** A short mixed session, worst commands first. */
  showDrills() {
    const known = learned(this.save);
    const ids = pickSession(this.save.skills, DRILL_SIZE);
    if (ids.length < 3) { this.toast('Finish a few levels first, then drills will know what to ask.'); return; }
    const allowed = allowedFor(known);
    const results: { id: string; sparks: number; slow: boolean }[] = [];
    const next = () => {
      const id = ids[results.length];
      if (id === undefined) return this.showDrillResults(results);
      const level = makeDrill(id, known);
      this.go(() => new PlayScreen(this, {
        level, label: `Drill ${results.length + 1} of ${ids.length}`, allowed, skipCards: true,
        onWin: ({ keys, par, stumbles, ms }) => {
          const sparks = sparksFor(keys, par);
          // About a second a key plus thinking time. Knowing it is not the same as having it.
          const slow = ms > 7000 + par * 1100;
          const g = stumbles > 0 || sparks === 1 ? 'miss' : sparks === 3 ? 'good' : 'ok';
          this.save.skills[id] = grade(this.save.skills[id] ?? newCard(), g, new Date(), slow);
          touchStreak(this.save);
          this.commit();
          results.push({ id, sparks: stumbles > 0 ? Math.min(sparks, 1) : sparks, slow });
          this.toast(keys <= par ? (slow ? 'Right. Now quicker.' : 'Perfect') : `Par was ${par}: ${level.solution}`);
        },
        onNext: next, onLeave: () => this.showMap(),
      }));
    };
    next();
  }

  private showDrillResults(results: { id: string; sparks: number; slow: boolean }[]) {
    const back = () => this.showMap();
    const good = results.filter((r) => r.sparks === 3).length;
    sfx.win(3);
    this.go(() => {
      const el = h('main.drill-done', {}, h('article.result', {},
        h('h2', {}, 'Drills done'),
        h('p.score', {}, h('b', {}, `${good}`), ` of ${results.length} at par`),
        h('p.note', {}, `Day ${this.save.streak.days} in a row. What you missed will be back first.`),
        h('ul.drill-list', {}, ...results.map((r) => {
          const s = SKILLS.find((x) => x.id === r.id)!;
          const { box } = this.save.skills[r.id];
          return h('li', {}, cap(s.keys), h('span', {}, s.name), h('span.when', {}, box === 0 ? 'again next time' : `back in ${INTERVALS[box]} ${INTERVALS[box] === 1 ? 'day' : 'days'}`), h('span.dots', {}, '✦'.repeat(r.sparks)));
        })),
        h('div.actions', {}, h('button.go', { type: 'button', onclick: back }, 'To the map', cap('Enter')), h('button', { type: 'button', onclick: () => this.showDrills() }, 'More drills', cap('d')))));
      this.stage.painter = null;
      return { el, key: (k) => { if (k === '<CR>' || k === '<Esc>') back(); else if (k === 'd') this.showDrills(); }, destroy: () => el.remove() };
    });
  }

  // ---- modals ----

  private closeModal() { this.modal?.destroy(); this.modal = null; }
  private openModal(title: string, ...body: Node[]) {
    this.closeModal();
    const close = () => this.closeModal();
    const scroll = h('div.sheet-body', { tabIndex: -1 }, ...body);
    const el = h('div.overlay.dark', {}, h('section.sheet', { role: 'dialog', 'aria-label': title },
      h('header', {}, h('h2', {}, title), h('button', { type: 'button', onclick: close }, 'Close', cap('q'))), scroll));
    document.body.append(el);
    this.modal = {
      el, destroy: () => el.remove(),
      key: (k) => {
        const step: Record<string, number> = { j: 70, k: -70, '<C-d>': 320, '<C-u>': -320, G: 1e6, g: -1e6, ' ': 320 };
        if (step[k]) scroll.scrollBy({ top: step[k], behavior: 'smooth' });
        else if (k === 'q' || k === '<Esc>' || k === '<CR>') close();
      },
    };
  }

  /** Fills in as you learn. */
  showCheat(fromLevel = false) {
    const known = new Set(learned(this.save));
    this.openModal(fromLevel ? 'Cheat sheet (your level is waiting)' : 'Cheat sheet',
      h('p.sheet-note', {}, `${known.size} of ${SKILLS.length} commands lit. The dots show how well you know each one. Scroll with j and k.`),
      ...UNITS.map((u) => h('section.sheet-unit', {}, h('h3', {}, u.name),
        ...SKILLS.filter((s) => s.unit === u.n).map((s) => {
          const card = this.save.skills[s.id];
          if (!card) return h('div.sheet-row.dark', {}, cap('?'), h('span', {}, 'Still dark'));
          return h('div.sheet-row', {}, h('div.sheet-keys', {}, ...s.keys.split(' ').map((k) => cap(k))),
            h('div', {}, h('b', {}, s.name), h('p', {}, s.what)),
            h('span.dots', { title: `Known ${card.box} of 5` }, '●'.repeat(card.box) + '○'.repeat(5 - card.box)));
        }))));
  }

  showPages() {
    this.openModal('Lost pages',
      h('p.sheet-note', {}, `${this.save.pages.length} of 17 found. Some lie off the path. The rest come from finishing a wing.`),
      ...UNITS.map((u) => (this.save.pages.includes(u.n)
        ? h('div.lore', {}, h('h3', {}, u.name), h('p', {}, PAGES[u.n]))
        : h('div.lore.dark', {}, h('h3', {}, u.name), h('p', {}, 'Not found yet.')))));
  }

  cycleFlame() {
    const n = this.unlockedFlames();
    if (n < 2) return this.toast(`Your next flame colour comes at ${FLAMES[1].need} sparks.`);
    this.save.flame = (this.save.flame + 1) % n;
    this.commit();
    const next = FLAMES[n];
    this.toast(`${FLAMES[this.save.flame].name}${next ? `. Next colour at ${next.need} sparks` : ''}`);
  }
}
