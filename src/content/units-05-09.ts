import { T, bench, trek, unit } from './build';

export const unit5 = unit(5, {
  name: 'The Needle Gallery', topic: 'f F t T ; , %',
  story: 'Glass cases, each holding one letter. Tilde squints. "Why hop when you can point? Name the letter and be there."',
  palette: { bg: '#2a1420', deep: '#451c33', glow: '#ffd9a0', accent: '#ff6b81' },
  levels: [
    trek('Point and fly', 'f and a letter takes you to its next appearance on this line. F looks to the left.', {
      cards: ['f'], guided: true, text: 'a quiet moth, a jar of keys; one small zebra', start: '0:^',
      embers: ['0:quiet', '0:zebra', '0:jar'], gate: '0:keys', solution: 'fqfzFjfk',
    }),
    trek('Till', 't stops one short of the letter. T does it from the other side.', {
      cards: ['t'], guided: true, text: 'light(the, lamp) = glow', start: '0:^',
      embers: ['0:t(', '0:p) ', '0:amp'], gate: '0:glow', solution: 't(t)Tlfg',
    }),
    trek('Again, again', '; repeats the last search and a comma reverses it. Find it once, then tap.', {
      cards: [';'], guided: true, text: 'red, blue, green, gold, grey, pink', start: '0:^',
      embers: ['0:,', '0:,~2', '0:,~3', '0:,~4'], gate: '0:,~2', solution: 'f,;;;,,',
    }),
    trek('Pairs', '% jumps between a bracket and its partner. If you are not on one, it finds the next on the line first.', {
      cards: ['%'], text: 'def open(door, key=(7, 3)):\n    room = halls[door]({"lit": [1, 0]})\n    return room.enter(wick)', start: '0:^',
      embers: ['0:(door', '0:):', '1:[door', '1:]', '1:})'], gate: '2:)',
    }),
    trek('Locksmith', 'Each lock is a single character. Pick the search that gets you there in the fewest keys.', {
      uses: ['f', 't', ';', '%'],
      text: 'if (x > 9 && ok) { quit(); } else { jump(7, y); }\npath = "/usr/lib/zinc/q.so"; mode = 0755; # wax\nfor k, v in vault.items(): print(k, "=>", v[0])',
      start: '0:^', embers: ['0:9', '0:}', '0:7', '1:z', '1:q', '1:#', '2:vault', '2:='], gate: '2:0', page: '1:0755',
      ink: ['0:quit', '1:mode', '2:items'],
    }),
    trek('The Smear', 'Boss. It slides up from below. Letters are the only way through the ink.', {
      boss: 'The Smear', uses: ['f', 't', ';', '%', 'w', '0$'],
      text: T`
        zero hour, and the Smear is on the stairs (listen: it drips)
        vexing how it knows our names; jars rattle, a kettle boils
        quick now, past the globe, the fox, the box of brass keys
        do not look down [never look down] and do not stop to read
        a jackdaw feather marks the page where everybody quit`,
      start: '4:where', embers: ['4:jackdaw', '4:quit', '3:]', '2:x,', '2:x ', '1:x', '1:;'], gate: '0:)',
      ink: ['4:marks', '3:never', '3:look~2', '2:globe', '2:brass', '1:knows', '1:rattle', '0:stairs'],
      tide: { from: 'bottom', every: 7, delay: 5 },
    }),
  ],
});

export const unit6 = unit(6, {
  name: 'The Pruning Room', topic: 'x r ~ J R dd u Ctrl-r',
  story: 'The walking is done for now. Here the pages themselves are sick. Tilde hands you a small pair of scissors. "Cut boldly. In Vim, nothing is ever really lost."',
  palette: { bg: '#1c2412', deep: '#31401c', glow: '#ffe28a', accent: '#a3d55d' },
  levels: [
    bench('Snip', 'x deletes the character you are on. Fix the double letters.', {
      cards: ['x'], guided: true, text: 'the flaame wannders', start: '0:aam', goal: 'the flame wanders', solution: 'xfnx',
    }),
    bench('One for one', 'r and a letter swaps one character, with no trip to Insert mode. ~ flips the case, small to capital or back.', {
      cards: ['r', '~'], guided: true, text: 'tilde reads the lomp by night', goal: 'Tilde reads the lamp by night', solution: '~fora',
    }),
    bench('Whole branches', 'dd deletes a line. Give it a count to take several.', {
      cards: ['dd'], guided: true, text: 'roses\nweeds\ntulips\nweeds\nweeds\nweeds\nmoss', start: '1:^',
      goal: 'roses\ntulips\nmoss', solution: 'ddj3dd',
    }),
    bench('Joinery', 'J pulls the next line up on to this one. It tidies the space between them.', {
      cards: ['J'], guided: true, text: 'oil,\n    wick,\n    match\nand a steady hand', goal: 'oil, wick, match\nand a steady hand', solution: 'JJ',
    }),
    bench('Second thoughts', 'Delete all three lines with 3dd, feel terrible, then press u. Now remove only the map.', {
      cards: ['u'], guided: true, text: 'Do not delete:\n1. the recipe for light\n2. the map\n3. the names of friends', start: '1:^',
      goal: 'Do not delete:\n1. the recipe for light\n3. the names of friends', solution: '3ddujdd',
      hint: 'u undoes the last change. The three lines come back together.',
    }),
    bench('Time travel', 'Ctrl-r is redo. Cut the rot with xxx, undo it, then decide you were right after all.', {
      cards: ['C-r'], guided: true, text: 'xxxhope', goal: 'hope!', solution: '3xu<C-r>A!<Esc>',
    }),
    bench('Typeover', 'R lays new letters over the old ones, so the table keeps its shape. Backspace puts them back.', {
      cards: ['R'], guided: true, text: '| door | open |\n| lamp | dark |', start: '0:open', goal: '| door | shut |\n| lamp | glow |', solution: 'Rshut<Esc>jbRglow<Esc>',
    }),
    bench('Proofreader', 'Small wounds, small tools. Nothing here needs Insert mode.', {
      uses: ['r', '~', 'J', 'R'], text: 'the archive forgets nothing\nbut it does mislay\nthe odd\nlettar\nshelf 0000-00, no light', goal: 'The Archive forgets nothing\nbut it does mislay the odd letter\nshelf 1204-77, no light',
      solution: '~fa~jJJ$hrej^wR1204-77<Esc>', hint: '~ for the capitals, J twice, r for the one bad letter, R for the number.',
    }),
    bench('Overgrown', 'A real little mess. Prune it until it matches.', {
      uses: ['x', 'dd', 'f'], text: T`
        import light
        import light
        import moth

        DEBUG
        DEBUG
        def glow(():
            return light..on()`,
      goal: T`
        import light
        import moth

        def glow():
            return light.on()`,
      solution: 'dd3j2ddf(xjf.x', hint: 'Work from the top down. f( gets you to the extra bracket.',
    }),
  ],
});

export const unit7 = unit(7, {
  name: 'The Grammar Forge', topic: 'd c y with motions, p P',
  story: 'A forge with three hammers on the wall: d, c and y. "This is the secret of the whole place," Tilde whispers. "Vim is a language. A verb, then where to. You already know the where."',
  palette: { bg: '#2b150d', deep: '#4a2413', glow: '#ffb347', accent: '#ff8c42' },
  levels: [
    bench('Verb, then distance', 'd waits for a motion and deletes what it crosses. dw is delete word. df, deletes through the comma.', {
      cards: ['d'], guided: true, text: 'the very very bright, rather loud, lamp', start: '0:very',
      goal: 'the bright, lamp', solution: 'dwdwWdf,x',
    }),
    bench('Change', 'c deletes, then leaves you typing. cw is the one you will use a hundred times a day.', {
      cards: ['c'], guided: true, text: 'the cold flame', start: '0:cold', goal: 'the warm flame', solution: 'cwwarm<Esc>',
    }),
    bench('Rest of the line', 'D deletes to the end of the line, C changes to the end.', {
      cards: ['DC'], guided: true, text: 'oil = 5  # TODO remove this, honest\nwick = "short and wet"', start: '0:  #',
      goal: 'oil = 5\nwick = "dry"', solution: 'Djf"C"dry"<Esc>',
    }),
    bench('Copy and put', 'yy copies a line, p puts it below, P above. Make two more candles.', {
      cards: ['y', 'p'], guided: true, text: '[candle]\n[table]', goal: '[candle]\n[candle]\n[candle]\n[table]', solution: 'yy2p',
    }),
    bench('Moving house', 'Deleting also copies. dd then p moves a line. Put the steps in order.', {
      uses: ['dd', 'p'], text: '2. trim the wick\n1. fill the lamp\n4. sit and read\n3. strike the match',
      goal: '1. fill the lamp\n2. trim the wick\n3. strike the match\n4. sit and read', solution: 'ddpjddp',
      hint: 'dd takes the line you are on. p puts it under the next one.',
    }),
    bench('Doubled verbs', 'Double a verb and it works on the whole line. cc clears a line for new words and keeps its indent.', {
      cards: ['cc'], guided: true, text: 'if dark:\n    panic()\nelse:\n    read()', start: '1:panic',
      goal: 'if dark:\n    light(lamp)\nelse:\n    read()', solution: 'cclight(lamp)<Esc>',
    }),
    bench('Mix the metals', 'Any verb, any motion. dt) deletes up to a bracket. Each line needs just one command.', {
      uses: ['d', 'c', 't', '0$', 'DC'], text: T`
        call(this is all wrong)
        junk junk junk keep this
        color = "red" or whatever
        nothing much here to change`,
      start: '0:this', goal: T`
        call()
        keep this
        color = "red"
        nothing left`,
      solution: 'dt)j0d3wj3WhDjbCleft<Esc>',
      hint: 'dt) then d3w then D then C. In between, just travel.',
    }),
    bench('The Anvil', 'Boss. The Anvil bends everything it touches. Straighten this file before your keys run out.', {
      boss: 'The Anvil', uses: ['d', 'c', 'y', 'p', 'cc', 'DC'], text: T`
        def forge(metal, heat, noise, noise):
            hot = metal.warm(heat) and then some more
            bang()
            return cold
            shape = hammer(hot)`,
      goal: T`
        def forge(metal, heat):
            hot = metal.warm(heat)
            shape = hammer(hot)
            bang()
            bang()
            return shape`,
      solution: '2f,dt)jf)lDGddkPjyypjwcwshape<Esc>',
      hint: 'dd on the last line, go up, then p. The line has moved.',
    }),
  ],
});

export const unit8 = unit(8, {
  name: 'The Nesting House', topic: 'iw i" i( ip and friends',
  story: 'Boxes inside boxes inside boxes. "Stop aiming for the edges," says Tilde. "Say which box you are in. The hammer will find the walls."',
  palette: { bg: '#14202e', deep: '#1f3550', glow: '#ffd48a', accent: '#6cb6ff' },
  levels: [
    bench('From the inside', 'You are in the middle of a word. ciw changes all of it. daw deletes a word and its space.', {
      cards: ['iw'], guided: true, text: 'it was a dxrk and stormy stormy night', start: '0:rk',
      goal: 'it was a dark and stormy night', solution: 'ciwdark<Esc>3wdaw',
    }),
    bench('Speech marks', 'ci" replaces what is between the quotes. If you are not in any yet, it finds the next pair on the line.', {
      cards: ['i"'], guided: true, text: `greet("goodbye", name='nobody')`, goal: `greet("hello", name='Wick')`,
      solution: `ci"hello<Esc>f'ci'Wick<Esc>`,
    }),
    bench('Empty the boxes', 'di( empties round brackets, di[ square ones, di{ curly ones. c works too.', {
      cards: ['i('], guided: true, text: 'walk(here, there)\nshelf[1234]\nlamp = { lit: false }', start: '0:here',
      goal: 'walk()\nshelf[0]\nlamp = {}', solution: 'di(jci[0<Esc>jf{di{',
    }),
    bench('Whole paragraphs', 'A paragraph is a run of lines with no gap. dap removes one, gap included.', {
      cards: ['ip'], guided: true, text: 'Chapter one.\nA light came on.\n\nblot blot blot\nblot blot\nblot\n\nChapter two.\nIt stayed on.', start: '4:^',
      goal: 'Chapter one.\nA light came on.\n\nChapter two.\nIt stayed on.', solution: 'dap',
    }),
    bench('Boxes with floors', 'Brackets can be many lines apart. ci{ does not mind.', {
      uses: ['i(', 'i"'], text: 'function glow() {\n  flicker();\n  smoke();\n  cough();\n}\nglow("ash", "smoke");', start: '2:smoke',
      goal: 'function glow() {\n  shine();\n}\nglow();', solution: 'ci{shine();<Esc>2jdi(',
      hint: 'ci{ from anywhere in the body. Then go down to the last line for di(.',
    }),
    bench('Unboxing day', 'One text object per line. Choose the right box.', {
      uses: ['iw', 'i"', 'i('], text: 'title = "dim and dusty"\nrooms = [1, 2, 3, 99]\ngreet(world, please)\nthe the lantern',
      goal: 'title = "bright"\nrooms = []\ngreet(Wick)\nthe lantern', solution: 'ci"bright<Esc>jdi[jci(Wick<Esc>j0dw',
    }),
    bench('The Tangler', 'Boss. It ties everything to everything. Work from the inside out.', {
      boss: 'The Tangler', uses: ['iw', 'i"', 'i(', 'ip'], text: T`
        const riddle = "what has roots nobody sees";
        function tangle(knot, (knots), [more, knots]) {
          if (knot) {
            pull(harder);
            pull(harder(harder));
          }
          return "a terrible mess";
        }

        // tangle tangle tangle
        // nothing useful here

        untangle("slowly", 'now', later);`,
      goal: T`
        const riddle = "a mountain";
        function tangle(rope) {
          if (knot) {
            breathe();
          }
          return "one long thread";
        }

        untangle();`,
      solution: 'ci"a mountain<Esc>j0f(ci(rope<Esc>jjci{breathe();<Esc>jjci"one long thread<Esc>3jdapf(di(',
      hint: 'ci" on the first line. On the second you may be inside the small brackets, so start from the outer one: 0f( then ci(.',
    }),
  ],
});

export const unit9 = unit(9, {
  name: 'The Echo Well', topic: 'The dot command',
  story: 'You drop a word down the well. It comes back exactly the same. Tilde grins. "Do a thing once, properly. Then let the well do it."',
  palette: { bg: '#0f1d33', deep: '#1a3157', glow: '#ffe3a3', accent: '#8aa8ff' },
  levels: [
    bench('Drip, drip, drip', 'The dot repeats your last change. Add a semicolon once, then go down and press the dot.', {
      cards: ['.'], guided: true, text: 'light()\nread()\nlaugh()\nsleep()', goal: 'light();\nread();\nlaugh();\nsleep();', solution: 'A;<Esc>j.j.j.',
    }),
    bench('Same word, new word', 'cw and the new text count as one change. The dot remembers what you typed.', {
      uses: ['.', 'c', 'count'], text: 'old lamp, old door, old key', goal: 'new lamp, new door, new key', solution: 'cwnew<Esc>3w.3w.',
      hint: '3w takes you from one to the next: lamp, the comma, old.',
    }),
    bench('Two taps', '; repeats the search, . repeats the change. Together they are a rhythm.', {
      uses: ['.', ';', 'x'], text: 'moth, lamp, page, ink, dust, oil', goal: 'moth lamp page ink dust oil', solution: 'f,x;.;.;.;.',
    }),
    bench('Every other one', 'Comment out only the debug lines. I# then a space, Esc, and let the well do the rest.', {
      uses: ['.', 'I', 'count'], text: 'debug("a")\nlight()\ndebug("b")\nlight()\ndebug("c")\nlight()\ndebug("d")',
      goal: '# debug("a")\nlight()\n# debug("b")\nlight()\n# debug("c")\nlight()\n# debug("d")', solution: 'I# <Esc>2j.2j.2j.',
    }),
    bench('The long echo', 'Two changes, four lines. Go down with one and come back up with the other.', {
      uses: ['.', 'c', 'A'], text: 'var flame = 1\nvar moth = 2\nvar lamp = 3\nvar page = 4',
      goal: 'const flame = 1;\nconst moth = 2;\nconst lamp = 3;\nconst page = 4;', solution: 'cwconst<Esc>j0.j0.j0.A;<Esc>k.k.k.',
    }),
  ],
});
