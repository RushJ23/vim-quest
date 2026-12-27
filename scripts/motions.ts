/**
 * A small, fast model of Vim's motions, used only by the par solver. tests/motions.test.ts
 * compares it with the real engine from every position of a few awkward texts.
 */
export interface Find { cmd: 'f' | 'F' | 't' | 'T'; char: string }

const kind = (c: string | undefined, big: boolean) =>
  c === undefined || c === ' ' ? 0 : big || /\w/.test(c) ? 1 : 2;

export class Motions {
  readonly lines: string[];
  constructor(text: string) { this.lines = text.split('\n'); }

  /** Lands on [line, ch], or null when the motion fails. `last` is the search ; and , repeat. */
  go(line: number, ch: number, count: number, m: string, last?: Find): [number, number] | null {
    const { lines } = this;
    const row = lines[line];
    const end = (l: number) => Math.max(0, lines[l].length - 1);
    const n = count || 1;
    switch (m[0]) {
      case 'h': return ch > 0 ? [line, Math.max(0, ch - n)] : null;
      case 'l': return ch < end(line) ? [line, Math.min(end(line), ch + n)] : null;
      case 'j': return line + n < lines.length ? [line + n, Math.min(ch, end(line + n))] : null;
      case 'k': return line - n >= 0 ? [line - n, Math.min(ch, end(line - n))] : null;
      case '0': return [line, 0];
      case '^': return [line, Math.max(0, row.search(/\S/))];
      case '$': return [line, end(line)];
      case 'g': case 'G': {
        const to = count ? Math.min(count, lines.length) - 1 : m === 'G' ? lines.length - 1 : 0;
        return [to, Math.max(0, lines[to].search(/\S/))];
      }
      case 'w': case 'W': case 'b': case 'B': case 'e': case 'E': {
        let at: [number, number] | null = [line, ch];
        for (let i = 0; i < n && at; i++) at = this.word(at[0], at[1], m);
        return at;
      }
      case ';': case ',': {
        if (!last) return null;
        const flip = { f: 'F', F: 'f', t: 'T', T: 't' } as const;
        return this.find(line, ch, n, m === ';' ? last.cmd : flip[last.cmd], last.char, true);
      }
      case '}': case '{': {
        const d = m === '}' ? 1 : -1;
        let l = line;
        for (let i = 0; i < n; i++) {
          while (lines[l] === '') l += d;
          while (lines[l]) l += d;
          if (i < n - 1 && (l < 0 || l >= lines.length)) return null;
          if (l < 0) return [0, 0];
          if (l >= lines.length) return [lines.length - 1, end(lines.length - 1)];
        }
        return [l, 0];
      }
      case 'f': case 'F': case 't': case 'T': return this.find(line, ch, n, m[0] as Find['cmd'], m[1], false);
      case '%': return this.match(line, ch);
      default: return null;
    }
  }

  private find(line: number, ch: number, n: number, cmd: Find['cmd'], c: string, again: boolean): [number, number] | null {
    const row = this.lines[line];
    const dir = cmd === 'f' || cmd === 't' ? 1 : -1;
    const till = cmd === 't' || cmd === 'T';
    let i = ch;
    // ; after t skips a match right next to the cursor, or it would never move.
    if (again && till && n === 1 && row[ch + dir] === c) i += dir;
    for (let k = 0; k < n; k++) {
      do i += dir; while (i >= 0 && i < row.length && row[i] !== c);
      if (i < 0 || i >= row.length) return null;
    }
    return [line, till ? i - dir : i];
  }

  private word(line: number, ch: number, m: string): [number, number] | null {
    const { lines } = this;
    const big = m === m.toUpperCase();
    const at = (l: number, c: number) => kind(lines[l][c], big);
    const op = m.toLowerCase();
    if (op === 'w') {
      const k = at(line, ch);
      if (k) while (ch < lines[line].length && at(line, ch) === k) ch++;
      for (;;) {
        while (ch < lines[line].length && at(line, ch) === 0) ch++;
        if (ch < lines[line].length) return [line, ch];
        if (line === lines.length - 1) return null;
        line++; ch = 0;
        if (lines[line] === '') return [line, 0];
      }
    }
    if (op === 'e') {
      ch++;
      for (;;) {
        while (ch < lines[line].length && at(line, ch) === 0) ch++;
        if (ch < lines[line].length) break;
        if (line === lines.length - 1) return null;
        line++; ch = 0;
      }
      const k = at(line, ch);
      while (ch + 1 < lines[line].length && at(line, ch + 1) === k) ch++;
      return [line, ch];
    }
    ch--;
    for (;;) {
      while (ch >= 0 && at(line, ch) === 0) ch--;
      if (ch >= 0) break;
      if (line === 0) return null;
      line--; ch = lines[line].length - 1;
      if (lines[line] === '') return [line, 0];
    }
    const k = at(line, ch);
    while (ch > 0 && at(line, ch - 1) === k) ch--;
    return [line, ch];
  }

  private match(line: number, ch: number): [number, number] | null {
    const { lines } = this;
    const i = lines[line].slice(ch).search(/[()[\]{}]/);
    if (i < 0) return null;
    ch += i;
    const c = lines[line][ch];
    const open = '([{'.includes(c);
    const other = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{' }[c]!;
    let depth = 0;
    for (;;) {
      const x = lines[line][ch];
      if (x === c) depth++;
      else if (x === other && --depth === 0) return [line, ch];
      ch += open ? 1 : -1;
      while (ch < 0 || ch >= lines[line].length) {
        line += open ? 1 : -1;
        if (line < 0 || line >= lines.length) return null;
        ch = open ? 0 : lines[line].length - 1;
      }
    }
  }
}
