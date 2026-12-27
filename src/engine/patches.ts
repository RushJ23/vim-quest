/**
 * Places where the CodeMirror Vim engine differs from real Vim in ways a learner would notice.
 * tests/engine.test.ts replays the same keys in the real vim binary to keep us honest.
 */
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { CodeMirror, Vim, getCM, vim as stockVim } from '@replit/codemirror-vim';

let done = false;
export function patchEngine() {
  if (done) return;
  done = true;

  // The stock version asks the browser where lines are on screen. We never wrap lines, so
  // plain arithmetic is both exact and independent of layout (tests run without any).
  const proto = CodeMirror.prototype as any;
  const findPosV = proto.findPosV;
  proto.findPosV = function (start: any, amount: number, unit: string, goal?: number) {
    if (unit !== 'line') return findPosV.call(this, start, amount, unit, goal);
    const line = Math.max(0, Math.min(this.lastLine(), start.line + amount));
    return { line, ch: Math.min(start.ch, this.getLine(line).length) };
  };

  // Positions remembered from a longer text must not throw.
  const posFromIndex = proto.posFromIndex;
  proto.posFromIndex = function (offset: number) {
    return posFromIndex.call(this, Math.max(0, Math.min(offset, this.cm6.state.doc.length)));
  };

  // A replayed block insert can ask for no selections at all. Then keep the one we have.
  const setSelections = proto.setSelections;
  proto.setSelections = function (ranges: any[], ...rest: any[]) {
    if (ranges.length) setSelections.call(this, ranges, ...rest);
  };

  // Searching: \c anywhere in a pattern ignores case, and "#" on a "-" must not become an invalid \-.
  const getSearchCursor = proto.getSearchCursor;
  proto.getSearchCursor = function (query: RegExp | string, ...rest: any[]) {
    if (query instanceof RegExp) {
      const plain = query.source.replace(/(^|[^\\])\\c/g, '$1');
      const flags = plain === query.source || query.ignoreCase ? query.flags : `${query.flags}i`;
      const loose = plain.replace(/\\([^\w\s^$\\.*+?()[\]{}|/])/g, '$1');
      const valid = [plain, loose].find((s) => { try { return new RegExp(s, 'u'); } catch { return false; } });
      query = new RegExp(valid ?? '(?!)', flags);
    }
    return getSearchCursor.call(this, query, ...rest);
  };

  // The search prompt compiles the pattern at every key, and "/(" is not a pattern yet.
  const openDialog = proto.openDialog;
  proto.openDialog = function (template: any, callback: any, options: any = {}) {
    const calm = (f: any) => f && ((...args: any[]) => {
      try { return f(...args); } catch (e) { if (!(e instanceof SyntaxError)) throw e; }
    });
    return openDialog.call(this, template, calm(callback), { ...options, onKeyDown: calm(options.onKeyDown), onKeyUp: calm(options.onKeyUp) });
  };

  const { motions, actions, operators } = grabInternals();

  // @x plays any register. The engine assumes it was recorded, and trips when it was only yanked.
  const replayMacro = actions.replayMacro;
  let playing = 0;
  actions.replayMacro = function (cm: any, args: any, vim: any) {
    const { registerController, macroModeState } = (Vim as any).getVimGlobalState_();
    const name = args.selectedCharacter === '@' ? macroModeState.latestRegister : args.selectedCharacter;
    // A macro that calls itself has to end some time: ours do not stop at the first failure.
    if (!name || playing > 20 || !registerController.isValidRegister(name)) return;
    const register = registerController.getRegister(name);
    const real = register.insertModeChanges;
    if (!real) return;
    register.insertModeChanges = new Proxy(real, {
      get: (t, k) => Reflect.get(t, k) ?? (typeof k === 'string' && /^\d+$/.test(k) ? { changes: [] } : undefined),
    });
    playing++;
    try { replayMacro.call(this, cm, args, vim); } finally { playing--; register.insertModeChanges = real; }
  };

  // di{ on a multi-line block works on whole lines in Vim: the braces keep their own lines.
  // da" also takes the white space after the closing quote (or before, if there is none after).
  const textObject = motions.textObjectManipulation;
  motions.textObjectManipulation = function (cm: any, head: any, args: any, vim: any, input: any) {
    if (args.textObjectInner && 'wW'.includes(args.selectedCharacter) && !vim.visualMode && !cm.getLine(head.line)) return [head, head];
    const range = textObject.call(this, cm, head, args, vim, input);
    if (!Array.isArray(range) || vim.visualMode) return range;
    const [start, end] = range;
    const inner = args.textObjectInner;
    // dap on the last paragraph takes the gap before it, there being none after.
    if (!inner && args.selectedCharacter === 'p' && end.line >= cm.lastLine() && cm.getLine(cm.lastLine()) && cm.getLine(start.line)) {
      let { line } = start;
      while (line > 0 && !cm.getLine(line - 1)) line--;
      return [{ line, ch: 0 }, end];
    }
    if (inner && '(){}[]bB'.includes(args.selectedCharacter)) {
      const opensLine = cm.getLine(start.line).slice(start.ch) === '';
      const closesLine = /^\s*$/.test(cm.getLine(end.line).slice(0, end.ch));
      if (opensLine && closesLine && end.line - start.line > 1) {
        args.linewise = true;
        if (input?.operatorArgs) input.operatorArgs.linewise = true;
        return [{ line: start.line + 1, ch: 0 }, { line: end.line - 1, ch: 0 }];
      }
    } else if (!inner && `"'\``.includes(args.selectedCharacter)) {
      const line = cm.getLine(end.line);
      const after = /^\s*/.exec(line.slice(end.ch))![0].length;
      if (after) return [start, { line: end.line, ch: end.ch + after }];
      const before = /\s*$/.exec(line.slice(0, start.ch))![0].length;
      return [{ line: start.line, ch: start.ch - before }, end];
    }
    return range;
  };

  // Deleting the last line stored it with a stray leading newline, so ddkP pasted a blank line.
  const del = operators.delete;
  operators.delete = function (cm: any, args: any, ranges: any[], ...rest: any[]) {
    const last = cm.lastLine();
    takeBlankLine(cm, args, ranges);
    // dG, and dj near the end, must not leave an empty line behind.
    const { line: from } = ranges[0].anchor;
    const toEnd = args.linewise && from > 0 && from < last && ranges[0].head.line > last && !cm.state.vim.visualBlock;
    if (toEnd) {
      const text = cm.getRange({ line: from, ch: 0 }, { line: last, ch: Infinity }) + '\n';
      cm.replaceRange('', { line: from - 1, ch: cm.getLine(from - 1).length }, { line: last, ch: cm.getLine(last).length });
      (Vim as any).getVimGlobalState_().registerController.pushText(args.registerName, 'delete', text, true, false);
      return { line: from - 1, ch: Math.max(0, cm.getLine(from - 1).search(/\S/)) };
    }
    const fromLast = args.linewise && ranges[0].anchor.line === last && last > 0 && !cm.state.vim.visualBlock;
    const result = del.call(this, cm, args, ranges, ...rest);
    // v$d and viwd must not leave the cursor past the last character.
    if (result && cm.state.vim.visualMode) result.ch = Math.max(0, Math.min(result.ch, cm.getLine(result.line).length - 1));
    if (fromLast) {
      const regs = (Vim as any).getVimGlobalState_().registerController;
      for (const reg of new Set([regs.unnamedRegister, regs.getRegister(args.registerName || '1')]) as Set<any>) {
        const text = reg.toString();
        if (text.startsWith('\n')) reg.setText(text.slice(1), true);
      }
    }
    return result;
  };

  // Yanking backwards (yb, y{) leaves the cursor at the start of what was yanked.
  const yank = operators.yank;
  operators.yank = function (cm: any, args: any, ranges: any[], oldAnchor: any, ...rest: any[]) {
    takeBlankLine(cm, args, ranges);
    const to = yank.call(this, cm, args, ranges, oldAnchor, ...rest);
    const { anchor, head } = ranges[0];
    const start = anchor.line < head.line || (anchor.line === head.line && anchor.ch <= head.ch) ? anchor : head;
    if (cm.state.vim.visualMode || args.linewise ? start.line >= oldAnchor.line : start.line === oldAnchor.line && start.ch >= oldAnchor.ch) return to;
    return { line: start.line, ch: args.linewise ? Math.min(oldAnchor.ch, Math.max(0, cm.getLine(start.line).length - 1)) : start.ch };
  };

  // P leaves the cursor on the last pasted character, not after it.
  const paste = actions.continuePaste;
  actions.continuePaste = function (cm: any, args: any, vim: any, text: string, reg: any) {
    const visual = vim.visualMode;
    paste.call(this, cm, args, vim, text, reg);
    if (text && !visual && !args.after && !reg.linewise && !reg.blockwise && !text.includes('\n')) {
      const c = cm.getCursor();
      cm.setCursor(c.line, c.ch - 1);
    }
  };

  // j on the last line and k on the first do nothing in Vim (the stock engine slides sideways).
  const byLines = motions.moveByLines;
  motions.moveByLines = function (cm: any, head: any, args: any, vim: any, input: any) {
    const target = head.line + (args.forward ? 1 : -1);
    if (target < cm.firstLine() || target > cm.lastLine()) return null;
    return byLines.call(this, cm, head, args, vim, input);
  };

  // } past the last paragraph goes to the last character of the file. With an operator, a motion
  // that ends in column 1 stops at the line before, and takes whole lines if it began at the
  // start of one (:help exclusive-linewise). That is what makes d} tidy.
  const byParagraph = motions.moveByParagraph;
  motions.moveByParagraph = function (cm: any, head: any, args: any, vim: any, input: any) {
    // A count that runs out of paragraphs fails, and nothing moves.
    const step = args.forward ? 1 : -1;
    const off = (l: number) => l < 0 || l > cm.lastLine();
    for (let i = 1, l = head.line; i < (args.repeat || 1); i++) {
      while (!off(l) && !cm.getLine(l)) l += step;
      while (!off(l) && cm.getLine(l)) l += step;
      if (off(l)) return null;
    }
    const to = byParagraph.call(this, cm, head, args, vim, input);
    const operator = input?.operator && !vim.visualMode;
    const last = cm.lastLine();
    if (args.forward && to.line > last) {
      const { length } = cm.getLine(last);
      if (operator && input.operator === 'delete' && last > head.line && /^\s*$/.test(cm.getLine(head.line).slice(0, head.ch))) {
        args.linewise = true;
        input.operatorArgs = { ...input.operatorArgs, linewise: true };
      }
      return { line: last, ch: operator ? length : Math.max(0, length - 1) };
    }
    if (to.line < 0) return { line: 0, ch: 0 };
    if (!operator || to.line === head.line) return to;
    args.toJumplist = false; // the jump list wants a spot, not a range
    const [start, end] = args.forward ? [head, to] : [to, head];
    if (end.ch !== 0) return to;
    if (/^\s*$/.test(cm.getLine(start.line).slice(0, start.ch))) {
      args.linewise = true;
      input.operatorArgs = { ...input.operatorArgs, linewise: true };
      if (args.forward) return { line: end.line - 1, ch: 0 };
      return [{ line: start.line, ch: 0 }, { line: end.line - 1, ch: 0 }];
    }
    return args.forward ? { line: end.line - 1, ch: cm.getLine(end.line - 1).length } : to;
  };

  // Ctrl-d and Ctrl-u move by half the window. The stock version measures pixels. We know how
  // many lines a window shows, so count them. The cursor goes to the first character, as in Vim.
  motions.moveByScroll = function (cm: any, head: any, args: any) {
    const rows = cm.rows || cm.lineCount();
    if (args.repeat) cm.scrollBy = args.repeat;
    const n = cm.scrollBy || Math.max(1, Math.floor(rows / 2));
    const last = cm.lastLine();
    const line = Math.max(0, Math.min(last, head.line + (args.forward ? n : -n)));
    if (line === head.line) return null;
    cm.onScroll?.(args.forward ? n : -n);
    return { line, ch: Math.max(0, cm.getLine(line).search(/\S/)) };
  };
  const scrollToCursor = actions.scrollToCursor;
  actions.scrollToCursor = function (cm: any, args: any, vim: any) {
    if (cm.onScroll) cm.onScroll(args.position);
    else scrollToCursor.call(this, cm, args, vim);
  };

  // Undo goes to the first line it changed.
  const undo = actions.undo;
  actions.undo = function (cm: any, ...rest: any[]) {
    const was = cm.getValue().split('\n');
    undo.call(this, cm, ...rest);
    const now = cm.getValue().split('\n');
    if (now.length === was.length && now.every((l: string, i: number) => l === was[i])) return; // nothing left to undo
    // Vim remembers where the cursor was before each change.
    const spot = cm.undoSpot?.();
    if (spot && spot.line < now.length) {
      cm.setCursor(spot.line, Math.max(0, Math.min(spot.ch, now[spot.line].length - 1)));
      return;
    }
    let line = 0;
    while (line < now.length && line < was.length && now[line] === was[line]) line++;
    if (now.length === was.length && line === now.length) return;
    // Taking back added lines leaves you on the line above them.
    if (now.length < was.length && now.slice(line).join('\n') === was.slice(line + was.length - now.length).join('\n')) line--;
    line = Math.max(0, Math.min(line, now.length - 1));
    if (cm.getCursor().line !== line) cm.setCursor(line, Math.max(0, now[line].search(/\S/)));
  };

  // J puts no space after a line that already ends in one, nor before a closing bracket.
  actions.joinLines = function (this: any, cm: any, args: any, vim: any) {
    let first = cm.getCursor().line;
    let count = Math.max(args.repeat || 0, 2);
    if (vim.visualMode) {
      const [a, b] = [vim.sel.anchor.line, vim.sel.head.line];
      first = Math.min(a, b);
      count = Math.max(2, Math.abs(a - b) + 1);
    }
    let ch = cm.getCursor().ch;
    for (let i = 1; i < count && first < cm.lastLine(); i++) {
      const line = cm.getLine(first);
      const next = cm.getLine(first + 1);
      const skip = args.keepSpaces ? 0 : /^\s*/.exec(next)![0].length;
      const gap = !args.keepSpaces && line && !/\s$/.test(line) && next.slice(skip) && next[skip] !== ')' ? ' ' : '';
      ch = line.length;
      cm.replaceRange(gap, { line: first, ch }, { line: first + 1, ch: skip });
    }
    if (vim.visualMode) (Vim as any).exitVisualMode(cm, false);
    cm.setCursor(first, Math.min(ch, Math.max(0, cm.getLine(first).length - 1)));
  };

  // 5rx does nothing when there are not five characters left.
  const replace = actions.replace;
  actions.replace = function (cm: any, args: any, vim: any) {
    const { line, ch } = cm.getCursor();
    if (!vim.visualMode && ch + args.repeat > cm.getLine(line).length) return;
    replace.call(this, cm, args, vim);
  };

  // ~ on the last character stays there.
  const changeCase = operators.changeCase;
  operators.changeCase = function (cm: any, args: any, ...rest: any[]) {
    const { visualLine } = cm.state.vim;
    const to = changeCase.call(this, cm, args, ...rest);
    if (visualLine && to) return { line: to.line, ch: 0 };
    if (!args.shouldMoveCursor || !to) return to;
    return { line: to.line, ch: Math.max(0, Math.min(to.ch, cm.getLine(to.line).length - 1)) };
  };

  // Vim minds capitals unless you say :set ignorecase. The stock engine guesses from the pattern.
  const V = Vim as any;
  V.defineOption('ignorecase', false, 'boolean', ['ic']);
  V.defineOption('smartcase', false, 'boolean', ['scs']);
  // Accepted so that trying them is not an error. The game always shows both.
  V.defineOption('number', true, 'boolean', ['nu']);
  V.defineOption('hlsearch', true, 'boolean', ['hls']);
  V.defineOption('incsearch', true, 'boolean', ['is']);
  const addOverlay = proto.addOverlay;
  proto.addOverlay = function (overlay: any, ...rest: any[]) {
    if (overlay?.query instanceof RegExp) overlay.query = withCase(overlay.query);
    return addOverlay.call(this, overlay, ...rest);
  };

  // A macro stops at its first failed motion. That is why 100@q is safe to type in Vim.
  let failed = false;
  let inMacro = false;
  let lastMotion: { motion: string; motionArgs: any } | null = null;
  const macro = () => (Vim as any).getVimGlobalState_().macroModeState;
  for (const name of Object.keys(motions)) {
    const motion = motions[name];
    if (typeof motion !== 'function') continue;
    motions[name] = function (this: any, cm: any, head: any, ...rest: any[]) {
      const result = motion.call(this, cm, head, ...rest);
      lastMotion = { motion: name, motionArgs: rest[0] };
      const stuck = !result || (name === 'moveToCharacter' && result === head);
      if (stuck && inMacro) failed = true;
      return result;
    };
  }
  const handleKey = (Vim as any).handleKey;
  (Vim as any).handleKey = function (cm: any, key: string, origin: string) {
    if (origin === 'macro' && failed) return true;
    if (origin === 'macro' && cm.aroundKey) return cm.aroundKey(key, () => handleKey.call(this, cm, key, origin));
    return handleKey.call(this, cm, key, origin);
  };
  // cw leaves the space after the word alone. The engine works that out from the last edit, which
  // it does not track during a macro, so replayed cw used to swallow the space.
  const change = operators.change;
  operators.change = function (cm: any, ...rest: any[]) {
    const { vim } = cm.state;
    // cw on an empty line has no word to take, and must not join the next line on.
    const [args, [range]] = rest;
    if (!vim.visualMode && !args.linewise && lastMotion?.motion === 'moveByWords' && !lastMotion.motionArgs?.wordEnd && range.head.line === range.anchor.line + 1 && !cm.getLine(range.anchor.line)) {
      range.head = { ...range.anchor };
    }
    const saved = vim.lastEditInputState;
    if (inMacro) vim.lastEditInputState = lastMotion;
    change.call(this, cm, ...rest);
    vim.lastEditInputState = saved;
  };
  // > leaves empty lines empty.
  const indent = operators.indent;
  operators.indent = function (cm: any, args: any, ranges: any[], ...rest: any[]) {
    const lines = ranges.flatMap((r) => [r.anchor.line, r.head.line]);
    const empty: number[] = [];
    for (let l = Math.min(...lines); l <= Math.min(cm.lastLine(), Math.max(...lines)); l++) if (!cm.getLine(l)) empty.push(l);
    const to = indent.call(this, cm, args, ranges, ...rest);
    for (const l of empty) if (cm.getLine(l)) cm.replaceRange('', { line: l, ch: 0 }, { line: l, ch: Infinity });
    return to;
  };
  // Undoing an operator returns to where its range began.
  for (const name of Object.keys(operators)) {
    const operator = operators[name];
    if (typeof operator !== 'function') continue;
    operators[name] = function (this: any, cm: any, args: any, ranges: any[], oldAnchor: any, ...rest: any[]) {
      const { anchor, head } = ranges[0];
      const first = anchor.line < head.line || (anchor.line === head.line && anchor.ch < head.ch) ? anchor : head;
      // dd and >> first go to the start of the line. 2dd does not. That is Vim for you.
      const single = lastMotion?.motion === 'expandToLine' && Math.abs(anchor.line - head.line) <= 1;
      // dgg went to the top first.
      const up = lastMotion?.motion === 'moveToLineOrEdgeOfDocument' && first.line < (oldAnchor?.line ?? 0);
      if (args.linewise && (single || up) && !cm.state.vim.visualMode) cm.changeStart = { line: first.line, ch: Math.max(0, cm.getLine(first.line).search(/\S/)) };
      else cm.changeStart = { line: first.line, ch: args.linewise && !cm.state.vim.visualMode ? oldAnchor?.ch ?? 0 : first.ch };
      return operator.call(this, cm, args, ranges, oldAnchor, ...rest);
    };
  }

  // O takes its indent from the line you are on, not the one above.
  const open = actions.newLineAndEnterInsertMode;
  actions.newLineAndEnterInsertMode = function (cm: any, args: any, vim: any) {
    if (args.after) return open.call(this, cm, args, vim);
    const { line } = cm.getCursor();
    const lead = /^\s*/.exec(cm.getLine(line))![0];
    vim.insertMode = true;
    cm.replaceRange(`${lead}\n`, { line, ch: 0 });
    cm.setCursor(line, lead.length);
    this.enterInsertMode(cm, { repeat: args.repeat }, vim);
  };

  const replay = actions.replayMacro;
  actions.replayMacro = function (...args: any[]) {
    const outermost = !macro().isPlaying;
    if (outermost) failed = false;
    inMacro = true;
    replay.apply(this, args);
    if (outermost) { failed = false; inMacro = false; }
  };
}

/** In Visual mode an empty line still holds its line break, so v}d takes it. */
function takeBlankLine(cm: any, args: any, ranges: any[]) {
  const { vim } = cm.state;
  if (!vim.visualMode || vim.visualLine || vim.visualBlock || args.linewise || ranges.length > 1) return;
  const r = ranges[0];
  const end = r.head.line > r.anchor.line ? r.head : r.anchor;
  if (r.head.line === r.anchor.line || end.line >= cm.lastLine() || cm.getLine(end.line) !== '') return;
  const to = { line: end.line + 1, ch: 0 };
  if (end === r.head) r.head = to; else r.anchor = to;
  cm.setSelection(r.anchor, r.head);
}

/** Give a search the capitals rule Vim would use. */
function withCase(query: RegExp): RegExp {
  const V = Vim as any;
  const typed: string = V.getVimGlobalState_().registerController.getRegister('/').toString();
  const forced = /(^|[^\\])\/[a-z]*i[a-z]*$/.test(typed); // :s/a/b/i arrives as "a/i"
  const ignore = forced || (V.getOption('ignorecase') && !(V.getOption('smartcase') && /[A-Z]/.test(typed)));
  return new RegExp(query.source, query.flags.replace('i', '') + (ignore ? 'i' : ''));
}

/** Vim's jump list, one per window. The stock one is shared, so it leaked places between files. */
function jumpList() {
  interface Mark { find(): { line: number; ch: number } | null }
  const lists = new WeakMap<object, { marks: Mark[]; at: number; last?: Mark }>();
  const of = (cm: any) => {
    if (!lists.has(cm)) lists.set(cm, { marks: [], at: 0 });
    return lists.get(cm)!;
  };
  const push = (cm: any, pos: any) => {
    const list = of(cm);
    list.last = cm.setBookmark(pos) as Mark;
    // Each line is remembered once, at its latest visit.
    list.marks = list.marks.filter((m) => { const p = m.find(); return p && p.line !== pos.line; });
    list.marks.push(list.last);
    list.at = list.marks.length;
  };
  return {
    cachedCursor: undefined,
    add(cm: any, from: any, to: any) { if (from.line !== to.line || from.ch !== to.ch) push(cm, from); },
    find: (cm: any) => of(cm).last?.find() ?? null,
    move(cm: any, by: number) {
      const list = of(cm);
      if (list.at + by < 0 || list.at + by >= list.marks.length + (by < 0 ? 1 : 0)) return undefined;
      if (list.at === list.marks.length) {
        push(cm, cm.getCursor());
        list.at--;
        if (list.at + by < 0) return undefined;
      }
      list.at += by;
      return list.marks[list.at];
    },
  };
}

/** Call after every reset of the engine's global state, which holds the current search. */
export function patchGlobals() {
  const state = (Vim as any).getVimGlobalState_();
  state.jumpList = jumpList();
  let query: RegExp | undefined = state.query;
  Object.defineProperty(state, 'query', {
    configurable: true, enumerable: true, get: () => query, set: (q) => { query = q && withCase(q); },
  });
  for (const name of ['ignorecase', 'smartcase']) (Vim as any).setOption(name, false);
}

/**
 * The engine keeps its command tables private, but calls each entry as a method of its table.
 * So we register one throwaway command of each kind and read `this` when it runs.
 */
function grabInternals(): Record<'motions' | 'actions' | 'operators', any> {
  const found: any = {};
  const V = Vim as any;
  V.defineMotion('vqGrab', function (this: any, _cm: any, head: any) { found.motions = this; return head; });
  V.defineAction('vqGrab', function (this: any) { found.actions = this; });
  V.defineOperator('vqGrab', function (this: any) { found.operators = this; });
  V.mapCommand('<F13>', 'motion', 'vqGrab', {}, {});
  V.mapCommand('<F14>', 'action', 'vqGrab', {}, {});
  V.mapCommand('<F15>', 'operator', 'vqGrab', {}, {});
  const view = new EditorView({ state: EditorState.create({ doc: 'ab cd', extensions: [stockVim()] }) });
  const cm = getCM(view) as any;
  for (const key of ['<F13>', '<F14>', '<F15>', '<F13>']) V.handleKey(cm, key, 'user');
  view.destroy();
  if (!found.motions || !found.actions || !found.operators) throw new Error('Vim engine internals moved');
  return found;
}
