/**
 * Key notation shared by the game, the level files and the tests.
 *
 * A key is either one printable character ("w", "$") or a Vim style name in angle
 * brackets ("<Esc>", "<C-r>"). A literal "<" in a level solution is written "<lt>".
 */
const TOKEN = /<(?:[CSMA]-)*(?:Esc|CR|BS|Tab|Del|Up|Down|Left|Right|lt|.)>|[\s\S]/g;

export function parseKeys(keys: string): string[] {
  return (keys.match(TOKEN) ?? []).map((k) => (k === '<lt>' ? '<' : k));
}

export function formatKeys(tokens: string[]): string {
  return tokens.map((k) => (k === '<' ? '<lt>' : k)).join('');
}

/** What to print on an on-screen keycap. */
export function keyLabel(token: string): string {
  const named: Record<string, string> = {
    '<Esc>': 'Esc', '<CR>': 'Enter', '<BS>': '⌫', '<Tab>': 'Tab', ' ': 'Space',
  };
  if (named[token]) return named[token];
  const ctrl = /^<C-(.)>$/.exec(token);
  if (ctrl) return `Ctrl ${ctrl[1]}`;
  return token;
}

const SPECIAL: Record<string, string> = {
  Escape: '<Esc>', Enter: '<CR>', Backspace: '<BS>', Tab: '<Tab>', Delete: '<Del>',
  ArrowUp: '<Up>', ArrowDown: '<Down>', ArrowLeft: '<Left>', ArrowRight: '<Right>',
};

/** Translate a browser keydown into a key token. Returns null for keys Vim should not see. */
export function tokenFromEvent(e: KeyboardEvent): string | null {
  if (e.metaKey || e.isComposing) return null;
  // Ctrl-[ is a real Vim synonym for Esc, handy on keyboards with a far away Esc.
  if (e.ctrlKey && e.key === '[') return '<Esc>';
  if (SPECIAL[e.key]) return SPECIAL[e.key];
  if (e.key.length !== 1) return null;
  if (e.ctrlKey && !e.altKey) return `<C-${e.key.toLowerCase()}>`;
  return e.key;
}
