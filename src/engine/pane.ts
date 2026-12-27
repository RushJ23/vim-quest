/**
 * One Vim window: a CodeMirror 6 editor driven by @replit/codemirror-vim.
 *
 * Every key goes through `press`, whether it came from the player's keyboard, a stored
 * solution in a unit test, or the solver. That is what lets the tests promise that each
 * level can be finished with exactly the keys we show the player.
 */
import { history, undoDepth } from '@codemirror/commands';
import { EditorSelection, EditorState, type Extension, type Text, type TransactionSpec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { Vim, getCM, vim } from '@replit/codemirror-vim';
import { patchEngine, patchGlobals } from './patches';

export interface Spot { line: number; ch: number }
export type Mode = 'normal' | 'insert' | 'replace' | 'visual' | 'visual line' | 'visual block';
export interface CmdLine { prefix: string; text: string }

/**
 * An in-game clipboard. The engine talks to navigator.clipboard for "+, which would raise a
 * browser permission prompt mid-level, so we stand in for it. `then` runs synchronously so a
 * paste is finished by the time `press` returns.
 */
export const clipboard = { text: '' };
export function installClipboard() {
  const fake = {
    writeText: (t: string) => { clipboard.text = t; return Promise.resolve(); },
    readText: () => ({ then: (f: (t: string) => void) => f(clipboard.text) }),
  };
  Object.defineProperty(navigator, 'clipboard', { value: fake, configurable: true });
}

/** Registers, macros and searches are global in Vim. Wipe them so levels start clean. */
export function resetVim() {
  (Vim as any).resetVimGlobalState_();
  patchGlobals();
  Vim.setOption('pcre', false); // use Vim's own regex flavour, not JavaScript's
  clipboard.text = '';
}

const vimGlobal = () => (Vim as any).getVimGlobalState_();
export const isRecording = (): boolean => !!vimGlobal().macroModeState.isRecording;
export const recordingInto = (): string => vimGlobal().macroModeState.latestRegister ?? '';

export function register(name: string): string {
  if (name === '+') return clipboard.text;
  return vimGlobal().registerController.registers[name]?.toString() ?? '';
}
export function setRegister(name: string, text: string) {
  if (name === '+') clipboard.text = text;
  vimGlobal().registerController.getRegister(name).setText(text, text.endsWith('\n'));
}

patchEngine();
patchGlobals();

export class Pane {
  readonly view: EditorView;
  /** Last message the engine printed, e.g. "No matches for ...". */
  message = '';
  /** Handles the ":" commands the engine does not have (:q, :e, :sp ...). */
  ex?: { owns: (line: string) => boolean; run: (line: string) => void };

  constructor(text: string, cursor: Spot = { line: 0, ch: 0 }, parent?: HTMLElement, private extra: Extension = []) {
    this.view = new EditorView({ parent, state: this.makeState(text) });
    this.setCursor(cursor);
  }

  private makeState(text: string) {
    return EditorState.create({
      doc: text,
      extensions: [
        vim(),
        history({ newGroupDelay: 0 }), // grouping is done by hand, see edit()
        EditorState.allowMultipleSelections.of(true), // needed for visual block
        EditorView.editable.of(false), // keys arrive through press(), never through the DOM
        keymap.of([
          { key: 'Backspace', run: () => this.erase(-1) },
          { key: 'Delete', run: () => this.erase(1) },
        ]),
        this.extra,
      ],
    });
  }

  get cm(): any { return getCM(this.view); }
  private get vimState(): any { return this.cm.state.vim; }

  get text(): string { return this.view.state.doc.toString(); }
  get lines(): string[] { return this.text.split('\n'); }

  get cursor(): Spot {
    const v = this.vimState;
    if (v?.visualMode && v.sel?.head) {
      const line = Math.min(v.sel.head.line, this.view.state.doc.lines - 1);
      return { line, ch: Math.min(v.sel.head.ch, this.view.state.doc.line(line + 1).length) }; // Ctrl-v $ says Infinity
    }
    const p = this.cm.getCursor();
    return { line: p.line, ch: p.ch };
  }
  setCursor(s: Spot) {
    this.cm.setCursor(s.line, s.ch);
    if (this.vimState) this.vimState.lastHPos = s.ch;
  }

  get mode(): Mode {
    const v = this.vimState;
    if (v.insertMode) return this.cm.state.overwrite ? 'replace' : 'insert';
    if (v.visualMode) return v.visualLine ? 'visual line' : v.visualBlock ? 'visual block' : 'visual';
    return 'normal';
  }

  /** True when Vim is waiting for the rest of a command (after d, 3, f, " and so on). */
  get isPending(): boolean {
    const i = this.vimState.inputState;
    return !!(i.operator || i.keyBuffer.length || i.prefixRepeat.length || i.motionRepeat.length || i.registerName);
  }
  /** True when the very next key starts a new command or motion, not an argument such as f{x}. */
  get atCommandStart(): boolean {
    return this.mode !== 'insert' && this.mode !== 'replace' && !this.cmdline
      && !this.vimState.inputState.keyBuffer.some((k: string) => !/\d/.test(k));
  }

  private get input(): HTMLInputElement | null {
    return this.cm.state.dialog?.querySelector?.('input') ?? null;
  }
  get cmdline(): CmdLine | null {
    const input = this.input;
    if (!input) return null;
    return { prefix: input.parentElement?.textContent ?? '', text: input.value };
  }

  /** The document when the current command began, so an insert session undoes as one step. */
  private before: Text | null = null;
  /** Where a visual-block I or A began. Vim returns there on Esc. */
  private blockHome: Spot | null = null;

  /** Lines the window shows, for levels taller than the screen. 0 means everything fits. */
  rows = 0;
  /** First line on screen. */
  top = 0;
  showOnly(rows: number) {
    this.rows = rows;
    this.cm.rows = rows;
    this.cm.onScroll = (how: number | string) => this.scroll(how);
    this.follow();
  }
  /** The line in the middle of the window, where zz puts you. */
  get middle(): number { return this.top + Math.floor(this.rows / 2); }
  private scroll(how: number | string) {
    const { line } = this.cursor;
    const lowest = Math.max(0, this.lines.length - this.rows);
    if (typeof how === 'number') this.top = Math.max(0, how > 0 ? Math.max(this.top, Math.min(lowest, this.top + how)) : this.top + how);
    else this.top = Math.max(0, line - { top: 0, center: Math.floor(this.rows / 2), bottom: this.rows - 1 }[how]!);
  }
  /** Keep the cursor on screen. Like Vim, a short step scrolls a little and a long jump centres. */
  private follow() {
    if (!this.rows) return;
    const { line } = this.cursor;
    const off = line < this.top ? this.top - line : line - (this.top + this.rows - 1);
    if (off <= 0) return;
    // Vim centres sooner going up than down. Measured in Vim 9.1.
    const half = Math.floor(this.rows / 2);
    if (off >= (line < this.top ? half - 1 : half + 2)) this.top = Math.max(0, Math.min(line - Math.floor(this.rows / 2), Math.max(0, this.lines.length - this.rows)));
    else this.top = line < this.top ? line : line - this.rows + 1;
  }

  /** Where the cursor was before each undo step, so u can go back there. */
  private spots: (Spot | null)[] = [];
  private start: Spot | null = null;
  private depth = 0;
  private noteChanges(key: string, entered: boolean) {
    const was = this.depth;
    const depth = undoDepth(this.view.state);
    this.depth = depth;
    // i, a, A and I change nothing yet: undo returns to where the typing began.
    if (entered && depth === was) this.start = this.cursor;
    // The history drops its oldest steps now and then, and our numbers no longer match.
    if (depth < was && key !== 'u') this.spots = [];
    if (depth <= was || key === '<C-r>') return;
    // One key can make several changes (a count, say), and we only know where the last one was.
    const one = depth === was + 1;
    for (let d = was; d < depth; d++) this.spots[d] = one ? this.cm.changeStart ?? this.start : null;
  }
  /** Each key of a macro counts as a key of its own. */
  private inMacro(key: string, run: () => unknown) {
    this.noteChanges('', false); // what the key before it typed
    if (this.mode === 'normal' && !this.isPending) {
      this.start = '.@:'.includes(key) ? null : this.cursor;
      this.cm.changeStart = undefined;
    }
    const was = this.vimState.insertMode;
    const result = run();
    this.noteChanges(key, !was && this.vimState.insertMode);
    return result;
  }

  /** What R has typed over, so Backspace can give it back. null marks a character added at the end. */
  private over: { was: (string | null)[]; typed: string } | null = null;

  press(key: string) {
    this.message = '';
    // Terminals cannot tell Tab from Ctrl-i, so in Vim they are one key.
    if (key === '<Tab>' && this.mode !== 'insert' && this.mode !== 'replace' && !this.cmdline) key = '<C-i>';
    const input = this.input;
    const wasInsert = this.vimState.insertMode;
    if (!input && this.mode === 'normal' && !this.isPending) {
      this.before = this.view.state.doc;
      this.start = '.@:'.includes(key) ? null : this.cursor;
      this.cm.changeStart = undefined;
      this.cm.undoSpot = () => this.spots[undoDepth(this.view.state)];
    }
    this.depth = undoDepth(this.view.state);
    const { cm } = this;
    cm.aroundKey = (k: string, run: () => unknown) => this.inMacro(k, run);
    if (input) this.pressInCmdline(input, key);
    else this.pressInBuffer(key);
    if (!this.cm) return; // that key closed this window
    if (this.cm === cm) this.noteChanges(key, !wasInsert && this.vimState.insertMode);
    this.message = this.takeNotification();
    this.follow();
  }

  private pressInBuffer(key: string) {
    const inserting = this.vimState.insertMode;
    if (inserting && this.cm.state.overwrite) { this.pressInReplace(key); return; }
    if (inserting && (key === '<BS>' || key === '<Del>')) {
      // The engine records deletions for "." by listening to real keydown events.
      const name = key === '<BS>' ? 'Backspace' : 'Delete';
      this.view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      return;
    }
    const block = this.mode === 'visual block' ? this.vimState.sel : null;
    const handled = Vim.multiSelectHandleKey(this.cm, key, 'user');
    if (block && this.vimState.insertMode && 'IA'.includes(key)) {
      const { anchor, head } = block;
      this.blockHome = { line: Math.min(anchor.line, head.line), ch: Math.min(anchor.ch, head.ch) };
    }
    if (inserting && key === '<Esc>' && this.blockHome) {
      this.setCursor(this.blockHome);
      this.blockHome = null;
    }
    if (handled || !inserting) return;
    if (key === '<CR>') this.edit('\n' + /^\s*/.exec(this.lines[this.cursor.line])![0]);
    else if (key === '<Tab>') this.edit('  ');
    else if (key.length === 1) this.edit(key);
  }

  private pressInReplace(key: string) {
    this.over ??= { was: [], typed: '' };
    const { over } = this;
    const { line, ch } = this.cursor;
    const at = this.view.state.selection.main.head;
    const swap = (from: number, to: number, insert: string, head: number) =>
      this.dispatchEdit({ changes: { from, to, insert }, selection: EditorSelection.cursor(head) });
    if (key === '<BS>') {
      if (!over.was.length) { if (ch) this.setCursor({ line, ch: ch - 1 }); return; }
      swap(at - 1, at, over.was.pop() ?? '', at - 1);
      over.typed = over.typed.slice(0, -1);
    } else if (key.length === 1) {
      const was = this.lines[line][ch] ?? null;
      swap(at, was === null ? at : at + 1, key, at + 1);
      over.was.push(was);
      over.typed += key;
    } else {
      const { typed } = over;
      this.over = null;
      // The dot replays what R typed as one overwrite.
      if (key === '<Esc>') vimGlobal().macroModeState.lastInsertModeChanges.changes = typed ? [[typed]] : [];
      Vim.multiSelectHandleKey(this.cm, key, 'user');
      if (key === '<CR>') this.edit('\n');
    }
  }

  /** compose events join the previous undo step, compose.start opens a new one. */
  private dispatchEdit(spec: TransactionSpec) {
    const fresh = this.before === this.view.state.doc;
    this.view.dispatch(this.view.state.update(spec, { userEvent: fresh ? 'input.type.compose.start' : 'input.type.compose' }));
  }
  private edit(text: string) { this.dispatchEdit(this.view.state.replaceSelection(text)); }

  /** Put text in from outside, as one undo step. */
  insertAt(from: number, insert: string) { this.view.dispatch({ changes: { from, insert }, userEvent: 'input.read' }); }

  private erase(dir: -1 | 1): boolean {
    const { state } = this.view;
    this.dispatchEdit(state.changeByRange((r) => {
      const from = r.empty ? Math.max(0, dir < 0 ? r.head - 1 : r.head) : r.from;
      const to = r.empty ? Math.min(state.doc.length, dir < 0 ? r.head : r.head + 1) : r.to;
      return { changes: { from, to }, range: EditorSelection.cursor(from) };
    }));
    return true;
  }

  private pressInCmdline(input: HTMLInputElement, key: string) {
    const names: Record<string, [string, number]> = {
      '<CR>': ['Enter', 13], '<Esc>': ['Escape', 27], '<BS>': ['Backspace', 8],
      '<Up>': ['ArrowUp', 38], '<Down>': ['ArrowDown', 40],
    };
    const [name, keyCode] = names[key] ?? [key, 0];
    const ctrl = /^<C-(.)>$/.exec(key);
    const init = { key: ctrl ? ctrl[1] : name, ctrlKey: !!ctrl, bubbles: true, cancelable: true };
    const event = (type: string) => {
      const e = new KeyboardEvent(type, init);
      Object.defineProperty(e, 'keyCode', { value: keyCode });
      return e;
    };
    const command = this.cmdline!;
    if (key === '<CR>' && command.prefix === ':' && this.ex?.owns(command.text)) {
      // Close the prompt first: the command may swap this pane's buffer.
      this.pressInCmdline(input, '<Esc>');
      this.ex.run(command.text);
      return;
    }
    // The engine takes one option per :set. Vim takes a list.
    const list = key === '<CR>' && command.prefix === ':' ? /^\s*set?\s+(\S+(?:\s+\S+)+)\s*$/.exec(command.text) : null;
    if (list) {
      this.pressInCmdline(input, '<Esc>');
      for (const option of list[1].split(/\s+/)) (Vim as any).handleEx(this.cm, `set ${option}`);
      return;
    }
    const proceed = input.dispatchEvent(event('keydown'));
    if (proceed && this.input === input) {
      if (key.length === 1) input.value += key;
      else if (key === '<BS>') input.value = input.value.slice(0, -1);
    }
    if (this.input === input) input.dispatchEvent(event('keyup'));
    // Vim parks the cursor at the start of the last line that :s changed.
    if (key === '<CR>' && !this.input && command.prefix === ':' && /^[^a-z]*(s|&)\b/.test(command.text)) {
      const { line } = this.cursor;
      this.setCursor({ line, ch: /^\s*/.exec(this.lines[line])![0].length });
    }
  }

  private takeNotification(): string {
    const close = this.cm.state.currentNotificationClose;
    const el = this.view.dom.querySelector('.cm-vim-message');
    const text = el?.textContent ?? '';
    if (close) close();
    // Say it as Vim says it, so the player can look it up later.
    return text
      .replace(/^Not an editor command ":(.*)"$/, 'E492: Not an editor command: $1')
      .replace(/^No match(?:es)? (?:for|found) .*$|^\(pattern not found.*$/i, () => `E486: Pattern not found: ${register('/').replace(/\/[a-z]*$/, '')}`);
  }

  /** Swap in another buffer, as :e and :b do. */
  loadState(state: EditorState) {
    const old = this.vimState;
    this.view.setState(state);
    this.spots = [];
    this.adoptRepeat(old);
  }
  loadText(text: string) { this.loadState(this.makeState(text)); this.setCursor({ line: 0, ch: 0 }); }

  /** The dot command follows you between files and windows. */
  adoptRepeat(from: Pane | any) {
    const old = from instanceof Pane ? from.vimState : from;
    this.vimState.lastEditInputState = old.lastEditInputState;
    this.vimState.lastEditActionCommand = old.lastEditActionCommand;
  }

  destroy() { this.view.destroy(); }
}
