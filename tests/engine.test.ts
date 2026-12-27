import './setup';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseKeys } from '../src/engine/keys';
import { Pane, clipboard, installClipboard, register, resetVim } from '../src/engine/pane';
import { hasVim, runInVim } from '../scripts/realvim';

/** [name, buffer, line, ch, keys]. Each runs in our engine and in real vim; both must agree. */
const CASES: [string, string, number, number, string][] = [
  ['h stops at column 0', 'abc', 0, 1, 'hhhx'],
  ['count with l', 'abcdefgh', 0, 0, '3lx'],
  ['j remembers the column across short lines', 'abcdef\nab\nabcdef', 0, 4, 'jjx'],
  ['$ sticks to line ends going down', 'abc\nabcdef', 0, 0, '$jx'],
  ['w splits on punctuation', 'foo.bar baz', 0, 0, 'wx'],
  ['W does not', 'foo.bar baz', 0, 0, 'Wx'],
  ['w crosses lines and stops on empty ones', 'one\n\ntwo', 0, 0, 'wix<Esc>'],
  ['e lands on word ends', 'foo.bar baz', 0, 0, 'eex'],
  ['E', 'foo.bar baz', 0, 0, 'Ex'],
  ['b and B', 'foo.bar baz', 0, 8, 'bx'],
  ['B', 'foo.bar baz', 0, 8, 'Bx'],
  ['3w', 'a b c d e', 0, 0, '3wx'],
  ['0 ^ $', '   abc', 0, 5, '0x^x$x'],
  ['gg and G', 'a\nb\nc', 1, 0, 'GxggxG'],
  ['2G', 'ax\nbx\ncx', 0, 0, '2Gx'],
  ['f and ;', 'a,b,c,d', 0, 0, 'f,;x'],
  ['t then ;', 'a,b,c,d', 0, 0, 't,;x'],
  ['T and ,', 'a,b,c,d', 0, 6, 'F,,x'],
  ['3f', 'a,b,c,d', 0, 0, '3f,x'],
  ['%', 'if (a (b) c) d', 0, 3, '%x'],
  ['dw at end of line keeps the newline', 'one two\nthree', 0, 4, 'dw'],
  ['d2w', 'one two three four', 0, 4, 'd2w'],
  ['de d$ D', 'one two three', 0, 4, 'de'],
  ['cw acts like ce', 'one two three', 0, 0, 'cwuno<Esc>'],
  ['dd p', 'a\nb\nc', 0, 0, 'ddp'],
  ['yy P', 'a\nb\nc', 1, 0, 'yyP'],
  ['yw p', 'ab cd', 0, 0, 'ywP'],
  ['dt)', 'call(a, b)', 0, 5, 'dt)'],
  ['x u redo', 'abcd', 0, 0, 'xxxu<C-r>u'],
  ['undo whole insert', 'abc', 0, 0, 'ihello <Esc>u'],
  ['ciw', 'foo bar baz', 0, 5, 'ciwqux<Esc>'],
  ['daw', 'foo bar baz', 0, 5, 'daw'],
  ['ci"', 'say "hello there" now', 0, 7, 'ci"bye<Esc>'],
  ['da"', 'say "hello there" now', 0, 7, 'da"'],
  ['di( across nesting', 'f(a, g(b), c)', 0, 2, 'di('],
  ['ci{ multi line', 'x {\n  a\n  b\n}', 1, 2, 'di{'],
  ['dip', 'a\nb\n\nc', 0, 0, 'dip'],
  ['dap', 'a\nb\n\nc', 0, 0, 'dap'],
  ['dot repeats insert', 'a\nb\nc', 0, 0, 'A;<Esc>j.j.'],
  ['dot repeats cw', 'x a x b x', 0, 0, 'cwyes<Esc>w.'],
  ['dot repeats dw with count', 'a b c d e', 0, 0, 'dw2.'],
  ['dot with backspace in insert', 'a b', 0, 0, 'cwfox<BS>g<Esc>w.'],
  ['v e d', 'one two three', 0, 0, 'ved'],
  ['V j d', 'a\nb\nc', 0, 0, 'Vjd'],
  ['ctrl-v I', 'aa\nbb\ncc', 0, 0, '<C-v>jjI# <Esc>'],
  ['ctrl-v $ A', 'a\nbbb\ncc', 0, 0, '<C-v>jj$A;<Esc>'],
  ['ctrl-v d', 'xab\nxcd\nxef', 0, 0, '<C-v>jjd'],
  ['ctrl-v c', 'let a\nlet b', 0, 0, '<C-v>jeconst<Esc>'],
  ['/ search', 'foo bar\nbaz bar', 0, 0, '/baz<CR>x'],
  ['/ n N', 'a x b x c x', 0, 0, '/x<CR>nnNr-'],
  ['? search', 'foo bar\nbaz bar', 1, 4, '?foo<CR>x'],
  ['* and #', 'cat dog cat dog', 0, 0, '*r-'],
  ['d/', 'keep junk junk END', 0, 5, 'd/END<CR>'],
  [':s', 'a a a', 0, 0, ':s/a/b/<CR>'],
  [':s g', 'a a a', 0, 0, ':s/a/b/g<CR>'],
  [':%s', 'a a\nb a', 0, 0, ':%s/a/z/g<CR>'],
  [':s with empty replacement', 'a-b-c', 0, 0, ':s/-//g<CR>'],
  [':range s', 'a\na\na\na', 0, 0, ':2,3s/a/z/<CR>'],
  [':s groups', 'last, first', 0, 0, ':s/\\(\\w*\\), \\(\\w*\\)/\\2 \\1/<CR>'],
  ['visual :s', 'a\na\na', 0, 0, 'Vj:s/a/z/<CR>'],
  ['named register', 'one\ntwo', 0, 0, '"ayyj"ap'],
  ['register 0 survives a delete', 'new old', 0, 0, 'ywwdw"0P'],
  ['clipboard register', 'one two', 0, 0, '"+yww"+P'],
  ['macro', 'a\nb\nc', 0, 0, 'qqA;<Esc>jq@q@@'],
  ['macro with count', 'a\nb\nc\nd', 0, 0, 'qqI- <Esc>jq2@q'],
  ['macro with change', 'k=1\nk=2', 0, 0, "qa0f=s: '<Esc>A'<Esc>jq@a"],
  ['marks backtick', 'one two\nthree', 0, 4, 'majx`ax'],
  ["marks quote", '  one two\nthree', 0, 6, "majx'ax"],
  ['``', 'one\ntwo\nthree', 0, 1, 'Gx``x'],
  ["d'a", 'a\nb\nc\nd', 0, 0, "majjd'a"],
  ['o copies the indent', '  a', 0, 0, 'ob<Esc>'],
  ['O I a', 'b', 0, 0, 'Oa<Esc>jIx<Esc>ay<Esc>'],
  ['>> and <<', 'a\n    b', 0, 0, '>>j<lt><lt>'],
  ['~ and r', 'abc', 0, 0, '~~rz'],
  ['J', 'one\n  two', 0, 0, 'J'],
  ['C s S', 'one two\nthree', 0, 4, 'C2<Esc>jSx<Esc>'],
  ['gU gu', 'one two', 0, 0, 'gUiwwgUl'],
  ['3x 2dd 5.', 'abcdef\nb\nc\nd', 0, 0, '3xj2dd'],
  ['xp swaps letters', 'teh', 0, 1, 'xp'],
  ['ddkP', 'b\na', 1, 0, 'ddkP'],
  [':s keeps indent, cursor at line start', '  a a', 0, 4, ':s/a/b/g<CR>'],
  ['ci{ multi line', 'f {\n  a\n  b\n}', 1, 2, 'ci{c<Esc>'],
  ['ci{ one line', 'f { a }', 0, 4, 'ci{x<Esc>'],
  ["da' at line end takes the space before", "x = 'a'", 0, 5, "da'"],
  ['j on the last line does nothing', 'ab', 0, 0, 'jx'],
  ['k on the first line does nothing', 'ab', 0, 1, 'kx'],
  ['dj on the last line does nothing', 'a\nb', 1, 0, 'dj'],
  ['each command is one undo step', 'a b c', 0, 0, 'xxA hi<Esc>uu'],
  ['undo with backspace in insert', 'abc', 0, 0, 'Axy<BS>z<Esc>u'],
  ['insert after insert undo separately', '', 0, 0, 'ia<Esc>ab<Esc>ac<Esc>uu'],
  ['cw undo is one step', 'one two', 0, 0, 'cwabc<Esc>u'],
  ['undo dot', 'a a a', 0, 0, 'cwxy<Esc>w.w.u'],
  ['undo o with text', 'a', 0, 0, 'ohello<Esc>u'],
  ['undo a macro one change at a time', 'a\nb\nc', 0, 0, 'qqA;<Esc>jq@qu'],
  ['ddkP middle, last twice', 'a\nb\nc', 2, 0, 'ddggPGdd'],
  ['p after dd last line', 'a\nb\nc', 2, 0, 'ddp'],
  ['3p', 'ab', 0, 0, 'x3p'],
  ['P with count', 'ab c', 0, 0, 'yw2P'],
  ['ctrl-a', 'x 7', 0, 0, '<C-a>'],
  ['ge', 'one two', 0, 5, 'gex'],
  ['gv', 'one two', 0, 0, 'ved0gvd'],
  ['ctrl-v e y p', 'ab x\ncd y', 0, 0, '<C-v>jly$p'],
  ['ctrl-v r', 'ab\ncd', 0, 0, '<C-v>jlr*'],
  ['visual o', 'one two three', 0, 5, 'veobd'],
  ['visual ap', 'a\nb\n\nc', 0, 0, 'vapd'],
  ['visual p swaps', 'one two', 0, 0, 'yiwwviwp'],
  ['yiw then cw with ctrl-r', 'one two', 0, 0, 'yiwwciw<C-r>0<C-r>0<Esc>'],
  ['uppercase register appends', 'a\nb\nc', 0, 0, '"qyyj"QyyG"qp'],
  ['black hole', 'a\nb\nc', 0, 0, 'yyj"_ddp'],
  ['macro edited search', 'a x\nb x', 0, 0, 'qa/x<CR>rz0jq@a'],
  ['macro stops when a motion fails', 'a;b\ncd\ne;f', 0, 0, 'qa0f;xjq5@a'],
  ['big macro count stops at the last line', 'a\nb\nc', 0, 0, 'qqA;<Esc>jq99@q'],
  ['macro with cw keeps the space', 'aa 1\naa 2\naa 3', 0, 0, 'qacwbb<Esc>j0q2@a'],
  ['dot inside a macro', 'a a a\na a a', 0, 0, 'qacwbb<Esc>w.w.j0q@a'],
  ['g~~ and gUU', 'aBc', 0, 0, 'g~~'],
  [':%s insensitive', 'Cat cat CAT', 0, 0, ':%s/cat/dog/gi<CR>'],
  ['word boundary', 'cat concat cat', 0, 0, ':s/\\<lt>cat\\>/dog/g<CR>'],
  ['i( from before the parens on the line', 'f(a)', 0, 2, 'ci(b<Esc>'],
  ['yap P', 'a\nb\n\nc', 0, 0, 'yapP'],
];

/** The same, without names: corners found by comparing with real vim. [buffer, line, ch, keys] */
const PARAS = 'a one\nb\n\n  c two\nd\n\n\ne\nf end';
const CORNERS: [string, number, number, string][] = [
 [PARAS, 0,2,'}x'],[PARAS, 0,2,'}ix<Esc>'],[PARAS, 0,2,'}}ix<Esc>'],[PARAS, 0,2,'}}}ix<Esc>'],[PARAS, 8,2,'{ix<Esc>'],[PARAS, 8,2,'{{ix<Esc>'],[PARAS, 8,2,'{{{ix<Esc>'],[PARAS, 0,0,'2}ix<Esc>'],[PARAS, 0,0,'d}'],[PARAS, 4,0,'{{ix<Esc>'],
 ['abc',0,0,'3rx'],['abc',0,1,'5rx'],['abc',0,0,'2~'],['aBc',0,2,'~'],['abc def',0,0,'r<CR>'],['ab\nab',0,0,'rxj.'],['ab\nab',0,0,'~j0.'],
 ['a\nb\nc',0,0,'3J'],['a\nb\nc',0,0,'JJ'],['a\n   b\nc',0,0,'J.'],['f(\n  x\n)',0,0,'JJ'],['a \nb',0,0,'J'],['a\n\nb',0,0,'JJ'],['a\nb',1,0,'J'],['a,\nb\nc',0,0,'VjjJ'],['a\nb\nc\nd',0,0,'2J'],
 ['abcdef',0,1,'Rxyz<Esc>'],['abc',0,1,'Rxyzw<Esc>'],['abcdef',0,1,'Rxyz<BS><BS><Esc>'],['abcdef',0,1,'Rxy<Esc>u'],['abc\nabc',0,0,'Rxy<Esc>j0.'],
 [PARAS, 0,2,'Gix<Esc><C-o>x'],[PARAS, 0,2,'Ggg<C-o>x'],[PARAS, 0,2,'G3G<C-o><C-o>x'],[PARAS, 0,2,'G3G<C-o><C-o><C-i>x'],[PARAS, 0,2,'G4G<C-o><C-o><C-i><C-i>x'],[PARAS, 0,2,'/two<CR>/end<CR><C-o>x'],[PARAS, 0,2,'/two<CR>/end<CR><C-o><C-o>x'],[PARAS, 0,2,'/two<CR>/end<CR><C-o><C-o><C-i>x'],[PARAS, 0,2,'}}G<C-o>ix<Esc>'],
 ['one Cat cat',0,0,'/cat<CR>x'],['one cat Cat',0,0,'/Cat<CR>x'],['Cat cat',0,0,':s/cat/x/<CR>'],['Cat cat',0,0,':set ic<CR>:s/cat/x/<CR>'],['a Cat cat',0,0,':set ignorecase<CR>/cat<CR>x'],['Cat a cat',0,0,'*x'],['a cat Cat cat',0,2,'*x'],
 [PARAS, 0,0,'y}P'],[PARAS, 0,2,'d}'],[PARAS, 4,0,'d{'],[PARAS, 7,0,'d{'],[PARAS, 6,0,'dGP'],[PARAS, 6,0,'dGp'],[PARAS, 0,0,'dG'],['a\n  b\nc\nd',2,0,'dj'],['a\nb\nc\nd',2,0,'VGd'],['a\nb\nc\nd',1,0,'3ddp'],['one two',0,4,'ybP'],['ab\ncd\nef',2,1,'ykP'],['ab\ncd\nef',2,1,'yggP'],['ab\ncd',0,1,'yjp'],['one two',0,4,'y0P'],['ab cd',0,3,'yiwP'],['ab cd',0,4,'yiwP'],['a(bc)',0,3,'yi(P'],['ab\n\ncd',0,0,'vjyP'],['ab\ncd\nef',1,1,'yGP'],['ab cd',0,1,'vey'],['ab cd',0,4,'vbyx'],['a\nb\nc\nd',1,0,'cGx<Esc>'],['a\nb\nc\nd',2,0,'cjx<Esc>'],['a\nb\nc\nd',2,0,'dj.'],['a\n\nb\n\nc',2,0,'dap'],['a\n\nb',2,0,'dap'],['a\n\nb',2,0,'dip'],[PARAS, 6,0,'d}'],[PARAS, 6,0,'dG'],[PARAS, 7,0,'dj'],[PARAS, 7,0,'dG'],[PARAS, 0,0,'vjjd'],[PARAS, 3,2,'d{'],[PARAS, 3,4,'d{'],[PARAS, 4,0,'c{x<Esc>'],[PARAS, 4,0,'y{P'],[PARAS, 8,0,'d}'],[PARAS, 3,2,'d}'],[PARAS, 0,0,'c}x<Esc>'],[PARAS, 3,4,'d}'],[PARAS, 0,2,'}}jd}'],[PARAS, 0,0,'d}.'],[PARAS, 0,0,'v}d'],
 [PARAS, 0,2,'3<C-d>x'],[PARAS, 0,2,'3<C-d><C-d>x'],[PARAS, 8,2,'2<C-u>x'],[PARAS, 1,0,'3<C-u>x'],[PARAS, 0,2,'20<C-d>x'],
 ['abcd\nabcd',0,1,'Rxy<Esc>j.'],['ab',0,1,'Rxyz<BS><BS><BS><BS><Esc>'],['ab cd',0,0,'qaRxy<Esc>q'],['cat CAT',0,0,':s/CAT/x/i<CR>'],['Cat cat',0,0,':set ic scs<CR>/Cat<CR>x'],['a b',0,0,'rb..'],['ab',0,0,'~~~'],['ab\ncd',0,0,'~u'],['a\nb',0,0,'Ju'],['one two',0,4,'~hr1u'], ['a\nLamp\nlamp',0,0,'/\\clamp<CR>x'], ['a\nLamp\nlamp',0,0,'/lamp\\c<CR>nx'], ['a Lamp\nlamp',0,0,':%s/\\clamp/w/<CR>'], ['a - b\nc - d',1,2,'#x'], ['a - b\nc - d',0,2,'*x'], ['a.b\naxb\na.b',0,1,'*x'], ['a\n(b',0,0,'/(<CR>x'], ['x [a] y\n[a]',0,0,'/\\[a\\]<CR>nx'],
  ['one\ntwo\nthree\nfour\nfive\nsix',2,1,'Ggg<C-o><C-o>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',2,1,'Ggg<C-o><C-o><C-i>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',2,1,'Ggg3G<C-o><C-o><C-o>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',0,0,'G2G4G<C-o><C-o><C-i><C-i><C-i>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',1,1,'<C-o>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',1,1,'G<C-o><C-o><C-o>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',1,1,'G2<C-o>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',1,1,'G``x``x'],
  ['one\ntwo\nthree\nfour\nfive\nsix',3,0,'/six<CR>gg``'],
  ['one\ntwo\nthree\nfour\nfive\nsix',3,2,"Ggg''"],
  ['one\ntwo\nthree\nfour\nfive\nsix',0,0,'3Gdd<C-o><C-i>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',2,0,'G3Ggg<C-o><C-o><C-i>'],
  ['one\ntwo\nthree\nfour\nfive\nsix',0,0,'yy@1'],['a\nx b x\nc x',0,0,':%s/x/y/g<CR>ggu'],['a\nb\nc',0,0,'ddpu'],['a\nb\nc',0,0,'ddpuu'],['  a\nb',0,2,'JGu'],['a\nb',0,0,'yy3pggu'],['a\nb\nc',1,0,'yy2pu'],['a\nb\nc',1,0,'yyPu'],['a\nb\nc',1,0,'ox<Esc>u'],['a\nb\nc',1,0,'yyPGu'],['ab\ncd',1,1,'ox<CR>y<Esc>u'],[PARAS,6,0,'dGu'],['a\nb\nc',1,0,'2ddu'],['a\nb\nc',1,0,'2dduu'],
 ['Cat cat',0,0,':set ic<CR>:s/Cat/x/g<CR>'],['Ink\nx INK\nink',0,0,':set ic<CR>:%s/ink/jam/g<CR>'],['Ink\nx INK\nink\nok',0,0,':set ic<CR>/ink<CR>ddn.'],['a B b',0,0,':set ic<CR>:set noic<CR>/b<CR>x'],
  // Found in review.
  ['aa bb cc\ndd ee ff\ngg',0,3,'qaxwxq@auux'], ['aa bb\ncc dd\nee',0,3,'qaAz<Esc>jq@aux'], ['aa bb\ncc dd\nee',0,3,'qadwjq@aux'],
  ['a\nb\nc\nd',0,0,'xuGu'], ['aa bb\n  cc dd\nee ff\n\ngg hh\n    last one',1,3,'xuGux'], ['aa bb\n  cc dd\nee ff\n\ngg hh\n    last one',0,1,'qaxjxq@au'], ['aa bb\n  cc dd\nee ff\n\ngg hh\n    last one',2,3,'dggu'], ['aa bb\n  cc dd\nee ff\n\ngg hh\n    last one',2,3,'dGu'],
  ['ee ff\n\ngg hh',1,0,'ceQ<Esc>'], ['ee ff\n\ngg hh',1,0,'cEQ<Esc>'], ['ee ff\n\ngg hh',1,0,'cWQ<Esc>'],
  ['a\nb\n\nc',0,0,'9}x'], ['a\nb\n\nc',0,0,'d9}'], ['a\nb\n\nc',3,0,'9{x'], ['a\nb\n\nc',0,0,'2}x'], ['a\nb\n\nc',3,0,'2{x'], ['a\nb\n\nc',0,0,'3}x'],
  ['a\nb\nc\nd',2,0,'OQ<Esc>udd'], ['a\nb\nc\nd',2,0,'ddPudd'], ['  aa\n  cc dd',1,3,'oQ<Esc>ux'], ['  aa\n  cc dd\nee',1,4,'dduux'], ['  aa\n  cc dd\nee',1,4,'ddux'],
  ['  aa bb\n  cc dd\nee',0,5,'2ddux'], ['  aa bb\n  cc dd\nee',0,5,'ccx<Esc>ux'], ['aa bb\ncc dd\nee',1,3,'dkux'], ['aa bb\ncc dd\nee',1,3,'dGux'], ['aa bb\ncc dd\nee',0,3,'Jux'], ['aa bb cc',0,4,'dbux'], ['aa bb cc',0,4,'diwux'], ['aa bb cc',0,4,'Ax<Esc>ux'],
  ['aa bb cc',0,4,'Ix<Esc>ux'], ['aa bb cc',0,4,'ax<Esc>ux'], ['aa bb cc',0,4,'cwx<Esc>ux'], ['aa bb cc',0,4,'xxuux'], ['aa bb cc',0,4,'xx2ux'], ['aa bb cc\ndd',0,4,'yypux'], ['aa bb cc',0,4,'vbdux'],
  ['aa bb\ncc dd\nee ff',0,3,'Vjdux'], ['  aa bb\ncc dd',0,4,'>>ux'], ['aa bb cc',0,1,'xwxuux'], ['aa bb cc',0,4,'3rxux'], ['aa bb cc',0,4,'~~ux'],
  ['aa bb',0,3,'vedi!<Esc>'], ['aa bb',0,3,'vedP'], ['aa bb',0,3,'viwdx'], ['a\n\nb c',1,0,'cwx<Esc>'], ['a\n\nb c',1,0,'dw'], ['a\n\nb c',1,0,'diw'], ['a\n\nb c',1,0,'ciwx<Esc>'],
  ['a\n\nb c',0,0,'>j'], ['a\n\nb',1,0,'>>'], ['ab cd\nef',0,3,'V~x'], ['ab cd\nef',0,3,'Vjdu'],
];
CASES.push(...CORNERS.map(([text, line, ch, keys]): typeof CASES[number] => [`${JSON.stringify(text.slice(0, 12))} ${line}:${ch}`, text, line, ch, keys]));

function run(text: string, line: number, ch: number, keys: string) {
  resetVim();
  const p = new Pane(text, { line, ch });
  parseKeys(keys).forEach((k) => p.press(k));
  const out = { text: p.text, ...p.cursor };
  p.destroy();
  return out;
}

beforeEach(() => { installClipboard(); resetVim(); });

describe('engine matches real vim', () => {
  const real = hasVim ? runInVim(CASES.map(([, text, line, ch, keys]) => ({ text, line, ch, keys }))) : null;
  if (process.env.CI && !hasVim) throw new Error('CI must have vim installed');
  CASES.forEach(([name, text, line, ch, keys], i) => {
    it.skipIf(!real)(`${name}: ${keys}`, () => {
      expect(run(text, line, ch, keys)).toEqual(real![i]);
    });
  });
});

describe('pane', () => {
  it('parses key notation', () => {
    expect(parseKeys('d<Esc><C-r>a<lt><b')).toEqual(['d', '<Esc>', '<C-r>', 'a', '<', '<', 'b']);
  });
  it('undoes to the right line after a long session', () => {
    const p = new Pane(Array.from({ length: 150 }, () => 'ab').join('\n'));
    for (let i = 0; i < 135; i++) { p.press('x'); p.press('j'); }
    for (let i = 0; i < 20; i++) p.press('u');
    expect(p.cursor.line).toBe(115);
  });
  it('exposes the command line while typing', () => {
    const p = new Pane('hello');
    ':s/h'.split('').forEach((k) => p.press(k));
    expect(p.cmdline).toEqual({ prefix: ':', text: 's/h' });
    p.press('<BS>');
    expect(p.cmdline!.text).toBe('s/');
    p.press('<Esc>');
    expect(p.cmdline).toBeNull();
  });
  it('knows its mode and pending state', () => {
    const p = new Pane('hello world');
    expect(p.mode).toBe('normal');
    p.press('d'); expect(p.isPending).toBe(true);
    p.press('w'); expect(p.isPending).toBe(false);
    p.press('i'); expect(p.mode).toBe('insert');
    p.press('<Esc>'); p.press('V'); expect(p.mode).toBe('visual line');
    p.press('<Esc>'); p.press('<C-v>'); expect(p.mode).toBe('visual block');
  });
  it('keeps the clipboard inside the game', () => {
    const p = new Pane('hello world');
    parseKeys('"+yw').forEach((k) => p.press(k));
    expect(clipboard.text).toBe('hello ');
    expect(register('+')).toBe('hello ');
  });
  it(':s///c asks before each change', () => {
    const p = new Pane('a a a');
    parseKeys(':s/a/b/gc<CR>yny').forEach((k) => p.press(k));
    expect(p.text).toBe('b a b');
  });
});
