import './setup';
import { expect, it } from 'vitest';
import { Motions, type Find } from '../scripts/motions';
import { parseKeys } from '../src/engine/keys';
import { Pane, installClipboard, resetVim } from '../src/engine/pane';

const TEXT = 'foo.bar(baz, [1]) -- x\n\n  if (a) { b; }\n\t\nlast_word  end!';
const SIMPLE = ['h', 'l', 'j', 'k', 'w', 'b', 'e', 'W', 'B', 'E', '0', '^', '$', 'gg', 'G', '%', 'fa', 'Fa', 't)', 'T(', 'f ', '}', '{'];

it('the solver model lands where the engine does, from every cell', () => {
  installClipboard();
  resetVim();
  const text = TEXT.replace('\t', ' ');
  const model = new Motions(text);
  const pane = new Pane(text);
  text.split('\n').forEach((row, line) => {
    for (let ch = 0; ch < Math.max(1, row.length); ch++) {
      for (const count of [0, 2, 3]) {
        for (const m of SIMPLE) {
          if (count && ['0', '^', '%', '$'].includes(m)) continue;
          const want = model.go(line, ch, count, m);
          // A word motion that runs out of text goes as far as it can; the solver ignores those.
          if (!want) continue;
          pane.setCursor({ line, ch });
          [...String(count || ''), ...parseKeys(m)].forEach((k) => pane.press(k));
          const got = pane.cursor;
          expect([got.line, got.ch], `${count || ''}${m} from ${line}:${ch}`).toEqual(want);
        }
        for (const [first, again] of [['fa', ';'], ['ta', ';'], ['ta', ','], ['Fa', ',']] as const) {
          const last: Find = { cmd: first[0] as Find['cmd'], char: first[1] };
          const want = model.go(line, ch, 0, again, last);
          if (!want) continue;
          pane.setCursor({ line, ch });
          [...first].forEach((k) => pane.press(k));
          pane.setCursor({ line, ch });
          pane.press(again);
          expect([pane.cursor.line, pane.cursor.ch], `${first}${again} from ${line}:${ch}`).toEqual(want);
        }
      }
    }
  });
});
