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

  const { motions, actions, operators } = grabInternals();

  // di{ on a multi-line block works on whole lines in Vim: the braces keep their own lines.
  // da" also takes the white space after the closing quote (or before, if there is none after).
  const textObject = motions.textObjectManipulation;
  motions.textObjectManipulation = function (cm: any, head: any, args: any, vim: any, input: any) {
    const range = textObject.call(this, cm, head, args, vim, input);
    if (!Array.isArray(range) || vim.visualMode) return range;
    const [start, end] = range;
    const inner = args.textObjectInner;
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
    const fromLast = args.linewise && ranges[0].anchor.line === last && last > 0 && !cm.state.vim.visualBlock;
    const result = del.call(this, cm, args, ranges, ...rest);
    if (fromLast) {
      const regs = (Vim as any).getVimGlobalState_().registerController;
      for (const reg of new Set([regs.unnamedRegister, regs.getRegister(args.registerName || '1')]) as Set<any>) {
        const text = reg.toString();
        if (text.startsWith('\n')) reg.setText(text.slice(1), true);
      }
    }
    return result;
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
    return handleKey.call(this, cm, key, origin);
  };
  // cw leaves the space after the word alone. The engine works that out from the last edit, which
  // it does not track during a macro, so replayed cw used to swallow the space.
  const change = operators.change;
  operators.change = function (cm: any, ...rest: any[]) {
    const { vim } = cm.state;
    const saved = vim.lastEditInputState;
    if (inMacro) vim.lastEditInputState = lastMotion;
    change.call(this, cm, ...rest);
    vim.lastEditInputState = saved;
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
