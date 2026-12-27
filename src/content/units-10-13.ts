import { T, bench, trek, unit } from './build';

export const unit10 = unit(10, {
  name: 'The Lantern Theatre', topic: 'v V Ctrl-v, > <',
  story: 'A stage, a curtain, a spotlight you can stretch. "Sometimes you want to see it before you cut it," Tilde admits. "No shame in that."',
  palette: { bg: '#2a1033', deep: '#471c55', glow: '#ffd580', accent: '#d58cff' },
  levels: [
    bench('Spotlight', 'v starts a selection. Any motion stretches it. Then c, d or y acts on it.', {
      cards: ['v'], guided: true, text: 'light the old and broken lamp', start: '0:old', goal: 'light the bright lamp', solution: 'veeecbright<Esc>',
    }),
    bench('Full rows', 'V selects whole lines. Take the second verse and put it where it belongs.', {
      cards: ['V'], guided: true, text: 'verse two, line one\nverse two, line two\nverse one', goal: 'verse one\nverse two, line one\nverse two, line two', solution: 'Vjdp',
    }),
    bench('Shuffle along', '> indents what you selected. << pulls one line back, and the dot does it again.', {
      cards: ['>'], guided: true, text: 'if dark {\nlight(lamp)\nread(book)\n}\n    sleep()', start: '1:^',
      goal: 'if dark {\n  light(lamp)\n  read(book)\n}\nsleep()', solution: 'Vj>3j<lt><lt>.',
    }),
    bench('Block party', 'Ctrl-v selects a rectangle. Press I, type once, press Esc, and every row gets it.', {
      cards: ['C-v'], guided: true, text: 'smoke()\nashes()\nsoot()\ncough()\nlight()', goal: '# smoke()\n# ashes()\n# soot()\n# cough()\nlight()', solution: '<C-v>3jI# <Esc>',
    }),
    bench('Remove a column', 'A block can be cut out of a table. The middle column has to go.', {
      uses: ['C-v'], text: 'wick  | old | lit\ntilde | new | lit\nblot  | wet | bad', start: '0:| old', goal: 'wick  | lit\ntilde | lit\nblot  | bad', solution: '<C-v>2j5ld',
      hint: 'Stretch down with 2j and right with 5l, then d.',
    }),
    bench('Front and back', 'c changes a block on every row. With $ the block reaches each line end, however long, and A types there.', {
      uses: ['C-v'], text: 'let a = 1\nlet bee = 22\nlet sea = 333', goal: 'const a = 1;\nconst bee = 22;\nconst sea = 333;', solution: '<C-v>2jecconst<Esc><C-v>2j$A;<Esc>',
    }),
    bench('The Colonnade', 'Boss. A wall of pillars, all alike. It is only strong if you fight it one line at a time.', {
      boss: 'The Colonnade', uses: ['v', 'V', 'C-v', '>'], text: T`
        -- pillar_one   = stone
        -- pillar_two   = stone
        -- pillar_three = stone
        -- pillar_four  = stone
        smoke
        smoke
        smoke
        roof {
        beam(1)
        beam(2)
        beam(3)
        }`,
      goal: T`
        pillar_one   = marble,
        pillar_two   = marble,
        pillar_three = marble,
        pillar_four  = marble,
        roof {
          beam(1)
          beam(2)
          beam(3)
        }`,
      solution: '<C-v>3j2ld$b<C-v>3jecmarble,<Esc>4j3ddjV2j>',
    }),
  ],
});

const LOG = T`
  18:02 the lamp in the porch was lit by hand
  18:09 a moth came in through the letterbox
  18:15 someone moved the brass bell again
  18:31 the clock stopped, then thought better of it
  18:44 heard dripping behind the atlas
  19:03 the moth asked for a chair and a dictionary
  19:20 ink on the stairs; mopped it up; more ink
  19:21 rang the bell
  19:22 rang the bell harder
  19:40 the lamp in the porch went out by itself
  19:41 the moth went to look
  19:59 nobody wrote anything after this`;

export const unit11 = unit(11, {
  name: 'The Whispering Index', topic: '/ ? n N * #',
  story: 'A cabinet with ten thousand cards. You need not walk to any of them. "Just ask," says Tilde. "Slash, and then the word."',
  palette: { bg: '#1d1a10', deep: '#38301a', glow: '#ffe89c', accent: '#e8c14a' },
  levels: [
    trek('Ask for it', 'Type / then a word, then Enter. You land on the next place it appears. A few letters are enough.', {
      cards: ['/'], guided: true, text: LOG, start: '0:^', embers: ['3:clock', '6:mopped'], gate: '10:look', solution: '/clo<CR>/mop<CR>/look<CR>',
    }),
    trek('And the next one', 'n repeats the search, N goes the other way. The end of the file wraps round to the start.', {
      cards: ['n'], guided: true, text: LOG, start: '0:^', embers: ['2:bell', '7:bell', '8:bell'], gate: '7:bell', solution: '/bell<CR>nnN',
    }),
    trek('Look behind you', '? searches upwards. n keeps going the same way, which is now up.', {
      cards: ['?'], guided: true, text: LOG, start: '11:^', embers: ['10:moth', '5:moth'], gate: '1:moth', solution: '?moth<CR>nn',
    }),
    trek('This very word', 'Standing on a word? * finds its next copy. No typing. # goes the other way.', {
      cards: ['*'], guided: true, text: LOG, start: '1:moth', embers: ['5:moth', '10:moth'], gate: '5:moth', solution: '**#',
    }),
    bench('Search and destroy', 'Search is a motion, and the dot still works. Find a TODO, dd, then n and dot until they are gone.', {
      uses: ['/', 'n', '.', 'dd'], text: T`
        light the hall
        # TODO buy oil
        read to the moths
        wind the clock
        # TODO fix the clock
        close the atlas
        # TODO apologise to atlas
        goodnight`,
      goal: 'light the hall\nread to the moths\nwind the clock\nclose the atlas\ngoodnight', solution: '/TO<CR>ddn.n.',
    }),
    bench('A better name', 'Rename x_tmp to flame, everywhere. Search once, change once, then n and dot.', {
      uses: ['*', 'n', '.', 'c'], text: T`
        x_tmp = spark(match)
        shelter(x_tmp)
        while wind.blows():
            x_tmp.duck()
        return x_tmp`,
      goal: T`
        flame = spark(match)
        shelter(flame)
        while wind.blows():
            flame.duck()
        return flame`,
      solution: 'cwflame<Esc>/x_<CR>.n.n.', hint: 'cwflame, Esc, then /x_ and Enter. From there it is dot, n, dot, n, dot.',
    }),
  ],
});

export const unit12 = unit(12, {
  name: 'The Dye Works', topic: ':s :%s and :set ic',
  story: 'Vats of colour as deep as wells. Dip a page in and every red comes out blue. "Mind the flags," says Tilde, who is now slightly blue.',
  palette: { bg: '#0c2426', deep: '#124246', glow: '#ffdf91', accent: '#36d6c3' },
  levels: [
    bench('One dip', ':s/red/blue/ replaces the first red on this line. Finish with Enter.', {
      cards: [':s'], guided: true, text: 'a red door, a red key', goal: 'a blue door, a red key', solution: ':s/red/blue/<CR>',
    }),
    bench('Greedy', 'Add g at the end to change every match on the line.', {
      cards: [':s-g'], guided: true, text: 'tick tick tick tick', goal: 'tock tock tock tock', solution: ':s/ick/ock/g<CR>',
    }),
    bench('The whole vat', '% means every line in the file. Put it before the s.', {
      cards: [':%s'], guided: true, text: 'ink on the floor\nmy socks are ink\nink, ink and more ink\ndry at last', goal: 'jam on the floor\nmy socks are jam\njam, jam and more jam\ndry at last', solution: ':%s/ink/jam/g<CR>',
    }),
    bench('Ask first', 'With gc, Vim stops at each match. y changes it, n leaves it. Only the animals should change.', {
      cards: [':s-c'], text: 'the cat sat\na catalogue of lamps\na cat nap\nscatter the ash\nfeed the cat', goal: 'the owl sat\na catalogue of lamps\na owl nap\nscatter the ash\nfeed the owl', solution: ':%s/cat/owl/gc<CR>ynyny',
      hint: ':%s/cat/owl/gc then answer y or n as it asks.',
    }),
    bench('Only these lines', 'A range picks the lines: :2,4s means lines 2 to 4. Or select them with V first and type :s.', {
      uses: [':s', ':%s', 'V'], text: 'x = 0  # keep\nx = 1\nx = 2\nx = 3\nx = 4  # keep', goal: 'x = 0  # keep\ny = 1\ny = 2\ny = 3\nx = 4  # keep', solution: ':2,4s/x/y/<CR>',
    }),
    bench('Loud and quiet', 'Lamp, lamp and LAMP are three different words to Vim. :set ic tells it to stop minding.', {
      cards: [':set'], guided: true, text: 'Lamp in the hall\nlamp on the stair\nLAMP, in capitals, in the attic', goal: 'wick in the hall\nwick on the stair\nwick, in capitals, in the attic', solution: ':set ic<CR>:%s/lamp/wick/<CR>',
    }),
    bench('In any voice', 'The same goes for /. Every line that mentions the blot has to go, however it is spelled.', {
      uses: [':set', '/', 'n', '.', 'dd'], text: 'read the log\nBlot on page one\nwind the clock\nno BLOT on page two, yet\nfeed the owl\nthe blot, again\nsleep', goal: 'read the log\nwind the clock\nfeed the owl\nsleep',
      solution: ':set ic<CR>/bl<CR>ddn.n.', hint: ':set ic first. Then search, dd, and the old rhythm: n, dot, n, dot.',
    }),
    bench('The Dyer', 'Boss. It has stained the whole config. A few good dips will do what fifty edits cannot.', {
      boss: 'The Dyer', uses: [':s', ':s-g', ':%s', 'dd'], text: T`
        lamp.colour = "murk"; lamp.host = "cellar.local"
        door.colour = "murk"; door.host = "cellar.local"
        moth.colour = "murk"; moth.host = "cellar.local"
        sink.colour = "murk"; sink.host = "drain.local"
        STAIN STAIN STAIN
        book.colour = "murk"; book.host = "cellar.local"
        page.colour = "murk"; page.host = "cellar.local"`,
      goal: T`
        lamp.colour = "gold"; lamp.host = "attic.local"
        door.colour = "gold"; door.host = "attic.local"
        moth.colour = "gold"; moth.host = "attic.local"
        sink.colour = "gold"; sink.host = "drain.local"
        book.colour = "gold"; book.host = "attic.local"
        page.colour = "gold"; page.host = "attic.local"`,
      solution: ':%s/murk/gold/<CR>:%s/cellar/attic/<CR>:5d<CR>', hint: 'Two :%s commands, then get rid of the stain. :5d deletes line 5, or go there and dd.',
    }),
  ],
});

export const unit13 = unit(13, {
  name: 'The Cabinet of Drawers', topic: 'Registers and the clipboard',
  story: 'Twenty-six little drawers with brass letters. Tilde keeps biscuits in t. "You have been using one drawer for everything," she says. "That is why things keep falling out."',
  palette: { bg: '#261a10', deep: '#46301d', glow: '#ffd08a', accent: '#e79c5b' },
  levels: [
    bench('Labelled drawers', '"a before a command means "use drawer a". Copy the title into a, delete the junk, then put a at the end.', {
      cards: ['"a'], guided: true, text: '== The End ==\nOnce there was a lamp.\njunk\nIt never went out.', goal: '== The End ==\nOnce there was a lamp.\nIt never went out.\n== The End ==', solution: '"ayyjjdd"ap',
      hint: 'dd puts the junk in the default drawer. Yours is still in a.',
    }),
    bench('The safe', 'You yank, then delete something, and p gives you the wrong one. Your yank is still in register 0.', {
      cards: ['"0'], guided: true, text: 'good\nbad\nbad', goal: 'good\ngood\ngood', solution: 'yiwjviw"0pjviw"0p',
    }),
    bench('Two at once', 'Swap the two values. One drawer each, or something cleverer.', {
      uses: ['"a', '"0', 'iw'], text: 'left = moth\nright = lamp', start: '0:moth', goal: 'left = lamp\nright = moth', solution: 'yiwj$viwpk$viwp',
      hint: 'Pasting over a selection puts the old text in the default register. So yank one, paste over the other, go back and paste again.',
    }),
    bench('The hatch', 'The + register is the system clipboard. Something was copied from the browser. Put it in, then copy the reply out.', {
      cards: ['"+'], guided: true, registers: { '+': 'https://archive.test/lamps' }, text: 'see: ', start: '0:$', goal: 'see: https://archive.test/lamps', solution: '"+p',
    }),
    bench('Tidy cabinet', 'Every line needs the right thing from the right drawer. a, b and + are already full.', {
      uses: ['"a', '"+'], registers: { a: 'Wick', b: 'Tilde', '+': 'the Archive' }, text: 'flame: \nmoth: \nhome: \nflame again: ', start: '0:$',
      goal: 'flame: Wick\nmoth: Tilde\nhome: the Archive\nflame again: Wick', solution: '"apj$"bpj$"+pj$"ap',
    }),
  ],
});
