import { T, bench, trek, unit } from './build';

export const unit14 = unit(14, {
  name: 'The Clockwork Loft', topic: 'Macros: q @ @@',
  story: 'Gears, springs, and a small brass quill that writes down whatever your hands do. "Teach it once," says Tilde, "and it will work while you have tea."',
  palette: { bg: '#1f1c24', deep: '#39343f', glow: '#ffcf70', accent: '#f0a04b' },
  levels: [
    bench('Teach the quill', 'qa starts recording into a. Do the job on one line and end on the next, then press q to stop. @a does it again.', {
      cards: ['q', '@'], guided: true, text: 'oil\nwicks\nmatches', goal: '- oil;\n- wicks;\n- matches;', solution: 'qaI- <Esc>A;<Esc>jq2@a',
    }),
    bench('Once more', '@@ replays whatever you played last. Good for when you want to watch each step.', {
      cards: ['@@'], guided: true, text: 'lamp=on\ndoor=shut\nmoth=happy\nblot=gone', goal: 'lamp: on\ndoor: shut\nmoth: happy\nblot: gone', solution: 'qa0f=cl: <Esc>jq@a@@@@',
    }),
    bench('A good loop', 'A sturdy macro begins with 0 and ends with j, so it works wherever the last one left you. Then let a big count run until it falls off the end.', {
      uses: ['q', '@', 'i"'], text: 'say("one")\nshout("two")\nwhisper("three")\nsing("four")\nhum("five")\nyell("six")',
      goal: 'say(1)\nsay(1)\nsay(1)\nsay(1)\nsay(1)\nsay(1)', solution: 'qaccsay(1)<Esc>jq9@a',
      hint: 'cc replaces a whole line. The macro stops by itself when j has nowhere to go.',
    }),
    bench('Second name first', 'Turn "first last" into "last, first" on every line. Record it once.', {
      uses: ['q', '@', 'd', 'p'], text: 'Ada Lovelace\nGrace Hopper\nAlan Turing\nKaren Jones\nBarbara Liskov',
      goal: 'Lovelace, Ada\nHopper, Grace\nTuring, Alan\nJones, Karen\nLiskov, Barbara', solution: 'qadwA, <Esc>p$xj0q4@a',
      hint: 'dw takes the first name with its space. A, adds the comma. p, then trim the space at the end with $x.',
    }),
    bench('The Clock Mite', 'Boss. It breeds one line at a time and it is faster than your fingers. It is not faster than a macro.', {
      boss: 'The Clock Mite', uses: ['q', '@', '@@', 'A', 'I'], text: T`
        tick 100 gear
        tick 101 spring
        tick 102 cog
        tick 103 pin
        tick 104 bell
        tick 105 hand
        tick 106 face
        tick 107 chime`,
      goal: T`
        {id: 100, part: "gear"},
        {id: 101, part: "spring"},
        {id: 102, part: "cog"},
        {id: 103, part: "pin"},
        {id: 104, part: "bell"},
        {id: 105, part: "hand"},
        {id: 106, part: "face"},
        {id: 107, part: "chime"},`,
      solution: 'qa0cw{id:<Esc>wea, part:<Esc>wi"<Esc>A"},<Esc>jq7@a',
    }),
  ],
});

const TOWER = T`
  ground floor: coats, umbrellas, a stuffed owl
    the owl is fine, it is only resting
  first floor: atlases, and a globe that is slightly wrong
    it has one sea too many
  second floor: poems, loud and quiet
    please return the quiet ones quietly
  third floor: machines nobody dares switch off
    one of them may be the building
  attic: moths, a bed, a window, the moon
    mind your head`;

export const unit15 = unit(15, {
  name: 'The Ribbon Tower', topic: 'Marks: m ` \' and Ctrl-o',
  story: 'Ten floors, no lift. Tilde pulls a spool of red ribbon from somewhere. "Tie one where you want to come back. The ribbon does the stairs."',
  palette: { bg: '#2b1018', deep: '#4d1c2b', glow: '#ffd9b0', accent: '#ff5d73' },
  levels: [
    trek('Tie a ribbon', 'ma ties ribbon a to the spot you are on. `a brings you straight back to it.', {
      cards: ['m', '`'], guided: true, text: TOWER, start: '0:umbrellas', embers: ['9:mind', '9:$'], gate: '0:umbrellas', solution: 'maG$`a',
    }),
    trek('Roughly there', "'a goes to the start of the marked line instead of the exact spot.", {
      uses: ['`', 'm'], guided: true, text: TOWER, start: '2:globe', embers: ['0:ground', '9:mind'], gate: '2:first', solution: "maggG'a",
    }),
    trek('There and back', 'After any big jump, `` returns you to where you jumped from. Press it twice and you are back again.', {
      cards: ['``'], guided: true, text: TOWER, start: '4:loud', embers: ['9:mind', '0:ground'], gate: '4:loud', solution: 'G``gg``',
    }),
    trek('Older, newer', 'Vim keeps its own ribbons. Ctrl-o goes back through your jumps, Ctrl-i forward.', {
      cards: ['C-o'], guided: true, text: TOWER, start: '4:loud', embers: ['4:loud', '0:ground'], gate: '9:mind', solution: 'Ggg<C-o><C-o><C-i>',
    }),
    trek('Errands', 'Down to the attic, back to the machines, up to the sea, home. You did not tie a ribbon. You do not need one.', {
      uses: ['C-o', '``'], text: TOWER, start: '6:dares', embers: ['9:mind', '6:dares', '3:sea'], gate: '0:ground', solution: 'G<C-o>?sea<CR>gg',
      hint: 'You start on an ember, but you have to come back to it. Jump away first, then Ctrl-o.',
    }),
    bench('From here to the ribbon', "A mark is a motion, so verbs take it. d'a deletes every line from here to the ribbon.", {
      uses: ['m', '`'], guided: true, text: T`
        def tower():
            climb()
            # old stairs, do not use
            creak()
            creak()
            creak()
            # end of old stairs
            return view`,
      start: '2:#', goal: 'def tower():\n    climb()\n    return view', solution: "ma/end<CR>d'a",
    }),
  ],
});

export const unit16 = unit(16, {
  name: 'The Hall of Windows', topic: 'Buffers, splits, Ctrl-w, :r, :help',
  story: 'A long room of windows, each looking on to a different page. "One flame, many rooms," says Tilde. "You can only stand in one, but you can keep them all lit."',
  palette: { bg: '#10182e', deep: '#1d2c52', glow: '#fff0b8', accent: '#7fd0ff' },
  levels: [
    bench('Another file', ':e opens a file by name. Open lamps.txt and light the last lamp.', {
      cards: [':e'], guided: true, file: 'notes.txt', text: 'Remember to check lamps.txt', goal: '', files: { 'lamps.txt': 'hall: lit\nstairs: lit\nattic: dark' },
      goalFiles: { 'lamps.txt': 'hall: lit\nstairs: lit\nattic: lit' }, solution: ':e lamps.txt<CR>G$ciwlit<Esc>',
    }),
    bench('Who is here', ':ls lists what is open. :b and part of a name switches, or :b1 by number. :bn is next.', {
      cards: [':ls'], guided: true, file: 'one.txt', text: 'I am one. Go to two, then come home.', goal: 'I am one. Go to two, then come home.', files: { 'two.txt': 'I am two. Delete me with dd.\nNot me.' },
      goalFiles: { 'two.txt': 'Not me.' }, endIn: 'one.txt', solution: ':e two.txt<CR>dd:ls<CR>:b1<CR>',
    }),
    bench('Side by side', ':vs opens a second window beside this one. Ctrl-w l moves right, Ctrl-w h moves left.', {
      cards: [':sp', 'C-w'], guided: true, file: 'question.txt', text: 'What is on the shelf?\nanswer: ', goal: '', files: { 'shelf.txt': 'On the shelf there is an owl.' },
      goalFiles: { 'question.txt': 'What is on the shelf?\nanswer: an owl' }, endIn: 'question.txt', endWindows: 2, solution: ':vs shelf.txt<CR><C-w>lGAan owl<Esc>',
    }),
    bench('Carry it across', 'Registers are shared by every window. Yank the recipe in one, put it in the other, then close the spare with :q.', {
      uses: [':sp', 'C-w', 'y', 'p', 'q-cmd'], file: 'letter.txt', text: 'Dear moth,\nhere is the recipe:\nYours, Wick', goal: '', files: { 'recipe.txt': 'secret, do not share\noil, wick, spark\nsecret, do not share' },
      goalFiles: { 'letter.txt': 'Dear moth,\nhere is the recipe:\noil, wick, spark\nYours, Wick' }, endIn: 'letter.txt', endWindows: 1,
      solution: ':sp recipe.txt<CR>jyy:q<CR>jp', hint: 'Open recipe.txt in a split, yy the middle line, then :q closes that window.',
    }),
    bench('Copies', ':r pours another file in under your line. :w and a name saves a copy without leaving.', {
      cards: [':r', ':w-name'], guided: true, file: 'letter.txt', text: 'Dear moth,\nYours, Wick', goal: '', files: { 'recipe.txt': 'oil\nwick\nspark' },
      goalFiles: { 'letter.txt': 'Dear moth,\noil\nwick\nspark\nYours, Wick', 'copy.txt': 'Dear moth,\noil\nwick\nspark\nYours, Wick' }, solution: ':r recipe.txt<CR>:w copy.txt<CR>',
    }),
    bench('Ask the book', 'You will forget things. Everyone does. :help and the command opens its page, :q shuts it.', {
      cards: [':help'], guided: true, file: 'quiz.txt', text: 'How many lines does 5J join?\nanswer: ', goal: '', files: { 'help.txt': 'J        Join lines. The next line moves up to the end\n         of this one, with one space between them.\n\n         With a count, join that many lines, and count\n         the one you are on: 3J turns three into one.\n\n         :q closes this window.' },
      goalFiles: { 'quiz.txt': 'How many lines does 5J join?\nanswer: 5' }, endWindows: 1, solution: ':help J<CR>:q<CR>GA5<Esc>',
    }),
    bench('Night shift', 'Fill in the report from the two lists, then leave a copy called backup.txt for the morning.', {
      uses: [':r', ':w-name', 'gg'], file: 'report.txt', text: 'Lamps:\nMoths:', goal: '', files: { 'lamps.txt': 'hall, lit\nattic, lit', 'moths.txt': 'Tilde, asleep' },
      goalFiles: { 'report.txt': 'Lamps:\nhall, lit\nattic, lit\nMoths:\nTilde, asleep', 'backup.txt': 'Lamps:\nhall, lit\nattic, lit\nMoths:\nTilde, asleep' },
      solution: ':r lamps.txt<CR>G:r moths.txt<CR>:w backup.txt<CR>', hint: ':r puts the text under the line you are on, so go to the right line first.',
    }),
    bench('Caretaker', 'Three rooms, one job each. Fix all three files and write them with :wa, then :qa.', {
      uses: [':e', ':ls', 'w-cmd'], file: 'hall.txt', text: 'lamp: off', goal: '', finish: 'wq', files: { 'stairs.txt': 'lamp: off', 'attic.txt': 'lamp: off' },
      goalFiles: { 'hall.txt': 'lamp: on', 'stairs.txt': 'lamp: on', 'attic.txt': 'lamp: on' },
      solution: '$ciwon<Esc>:e stairs.txt<CR>$.:e attic.txt<CR>$.:wqa<CR>', hint: 'The dot works across files. :wqa writes everything and quits.',
    }),
  ],
});

export const unit17 = unit(17, {
  name: 'The Heart of the Blot', topic: 'Everything, on real files',
  story: 'The last door. Behind it the ink is not a puddle but a sea. "It was never evil," Tilde says quietly. "It is only what happens to pages nobody tends." You step in and the dark leans back.',
  palette: { bg: '#150b1c', deep: '#2b1238', glow: '#ffc36b', accent: '#ff4f79' },
  levels: [
    bench('First layer: the script', 'Boss. A Python file left out in the rain. Match it, then :wq.', {
      boss: 'The Blot, uneasy', finish: 'wq', uses: ['iw', 'i(', 'DC', '.', 'dd', 'wq-cmd'], text: T`
        import os, sys, everything
        import lamp

        def light(room, room, room):
            print("debug 1")
            for l in room.lamps:
                print("debug 2")
                l.on()
            retrun "it is dark"`,
      goal: T`
        import lamp

        def light(room):
            for l in room.lamps:
                l.on()
            return "it is bright"`,
      solution: 'ddjjf,dt)jddjddj^ciwreturn<Esc>$hciwbright<Esc>:wq<CR>',
      hint: 'dd the first line, jj, f, then dt). The debug lines go with dd.',
    }),
    bench('Second layer: the settings', 'Boss. Quotes, columns, and one very repeated mistake.', {
      boss: 'The Blot, rising', finish: 'wq', uses: [':%s', 'C-v', 'i"', 'dd', 'p', 'wq-cmd'], text: T`
        # name: "nobody"
        # colour: "ink"
        # lamps: "ink"
        # moths: "ink"
        server:
        host: "ink"
        port: "80"`,
      goal: T`
        name: "Wick"
        colour: "gold"
        lamps: "gold"
        moths: "gold"
        server:
          host: "gold"
          port: "80"`,
      solution: ':%s/ink/gold/<CR>gg<C-v>3jldci"Wick<Esc>5jVj>:wq<CR>',
    }),
    bench('Third layer: the data', 'Boss. A flood of rows. You know what to do with a flood of rows.', {
      boss: 'The Blot, furious', finish: 'wq', uses: ['q', '@', 'dd', 'wq-cmd'], text: T`
        name,floor
        lamp,1
        door,1
        atlas,2
        globe,2
        poems,3
        engine,4
        moth,5
        bed,5
        moon,6`,
      goal: T`
        [
          ["lamp", 1],
          ["door", 1],
          ["atlas", 2],
          ["globe", 2],
          ["poems", 3],
          ["engine", 4],
          ["moth", 5],
          ["bed", 5],
          ["moon", 6],
        ]`,
      solution: 'cc[<Esc>jqaI  ["<Esc>f,i"<Esc>la <Esc>A],<Esc>jq8@ao<BS><BS>]<Esc>:wq<CR>',
      hint: 'Record one line, starting with I and ending with j. Then 8@a.',
    }),
    bench('The Heart', 'The last page. It is a real file, with real mess, and there is nobody to rush you but the ink. Leave it better than you found it. Then :wq, and go home.', {
      boss: 'The Blot', finish: 'wq', uses: ['iw', 'i"', 'i(', 'ip', '.', ':%s', 'dd', 'p', 'cc', 'wq-cmd'], text: T`
        // blot blot blot blot
        // blot blot

        const BLOT = { oil: 0, lit: false };

        function keepWatch(BLOT, nobody, nothing) {
          return BLOT.lit;
          BLOT.oil += 1;
          BLOT.lit = true;
        }

        function goodnight() {
          say("the dark wins");
          leave(now, forever);
        }`,
      goal: T`
        const wick = { oil: 1, lit: true };

        function keepWatch(wick) {
          wick.oil += 1;
          wick.lit = true;
          return wick.lit;
        }

        function goodnight() {
          say("the light stays on");
        }`,
      solution: 'dap:%s/BLOT/wick/g<CR>ggf0cw1<Esc>ffcwtrue<Esc>2j0f,dt)jddjp4jci"the light stays on<Esc>jdd:wq<CR>',
      hint: 'dap for the top. :%s for the name. dd and p to move the return. ci" near the end.',
    }),
  ],
});
