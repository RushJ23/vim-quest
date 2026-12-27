import { T, bench, maze, trek, unit } from './build';

export const unit1 = unit(1, {
  name: 'The Threshold', topic: 'Modes, saving, quitting',
  story: 'The Archive once kept a flame in every room. Then the Blot, a spill of ink that learned to think, snuffed them out. One is left. That is you, Wick. The moth on your shoulder is Tilde. She has read everything here, twice.',
  palette: { bg: '#1b1530', deep: '#2a2150', glow: '#ffb454', accent: '#ff7a59' },
  levels: [
    bench('First spark', 'Vim starts in Normal mode: keys are commands, not letters. Press i to type, then Esc to come back.', {
      cards: ['i', 'esc'], guided: true, text: 'the amp is lit', start: '0:amp', goal: 'the lamp is lit', solution: 'il<Esc>',
    }),
    bench('Before or after', 'i types before the cursor, a types after it. The last letter is missing, so you want after.', {
      cards: ['a'], guided: true, text: 'welcome hom', start: '0:$', goal: 'welcome home', solution: 'ae<Esc>',
    }),
    bench('Both ends', 'A sign lost its first and last words. I types at the start of the line, A at the end.', {
      cards: ['I', 'A'], guided: true, text: 'the door', start: '0:the', goal: 'Mind the door, friend', solution: 'IMind <Esc>A, friend<Esc>',
    }),
    bench('New shelves', 'o opens a line below, O opens one above. Both leave you typing.', {
      cards: ['o', 'O'], guided: true, text: 'two', goal: 'one\ntwo\nthree', solution: 'Oone<Esc>jothree<Esc>',
      hint: 'j moves down a line. You will meet it properly in the next wing.',
    }),
    bench('Keep it', 'Nothing is saved until you write it. End the last line with a full stop, then type :w and press Enter.', {
      cards: ['w-cmd'], uses: ['A', 'w-cmd'], text: 'The flame moved into the hall', goal: 'The flame moved into the hall.', finish: 'w', solution: 'A.<Esc>:w<CR>',
    }),
    bench('How to exit Vim', 'The question that has trapped millions. Nothing to change here. Just leave: :q and Enter.', {
      cards: ['q-cmd'], text: 'You are now smarter than most.\nGo on. You know the way out.', goal: 'You are now smarter than most.\nGo on. You know the way out.', finish: 'q', solution: ':q<CR>',
    }),
    bench('Slam the door', 'The Blot has scribbled over this page. Do not save its mess. Leave with :q!', {
      cards: ['q!-cmd'], text: 'tHe FLame isss oUT oUT ouT\nblot blot blot', goal: 'tHe FLame isss oUT oUT ouT\nblot blot blot', finish: 'q!', dirty: true, solution: ':q!<CR>',
      hint: 'Try :q first if you like, and read what Vim says. The ! forces it.',
    }),
    bench('Light the threshold', 'Everything at once. Fix the note so it matches, then save and quit with :wq.', {
      cards: ['wq-cmd'], uses: ['i', 'A', 'o', 'wq-cmd'],
      text: 'ick was here', goal: 'Wick was here first\nTilde was second', finish: 'wq',
      solution: 'iW<Esc>A first<CR>Tilde was second<Esc>:wq<CR>',
      hint: 'You can press Enter while in Insert mode. It is the same as o.',
    }),
  ],
});

const PROSE = 'a small flame walks where the big lamps failed and every page it passes remembers how to shine ';

export const unit2 = unit(2, {
  name: 'The Checkered Cellar', topic: 'h j k l and counts',
  story: 'Under the Archive the floor is made of letters. You light each one you stand on. Collect the embers and the lantern at the end will open. Ink will not hold you: you cannot stop on it, but you can jump over it.',
  palette: { bg: '#10212b', deep: '#173643', glow: '#ffcf6b', accent: '#4fd1c5' },
  levels: [
    maze('Sideways', 'h is left, l is right. Pick up the ember, then go back to the lantern.', {
      cards: ['hl'], guided: true, prose: PROSE, map: [
        '##########',
        'G...S...*#',
        '##########'].join('\n'),
    }),
    maze('Down the well', 'j is down, k is up. The letter j has a hook that hangs down.', {
      cards: ['jk'], guided: true, prose: PROSE, map: [
        '####G####',
        '####.####',
        '####S####',
        '####.####',
        '####.####',
        '####*####'].join('\n'),
    }),
    maze('Left, right, up, down', 'All four together. Keep your fingers on h j k l and leave the arrows alone.', {
      uses: ['hl', 'jk'], prose: PROSE, map: [
        'S...#######',
        '###.#...*##',
        '###.#.##.##',
        '*...#.##.P#',
        '.####.##.##',
        '......##..G'].join('\n'),
    }),
    maze('Long corridors', 'Put a number first. 9l is nine steps in two keys.', {
      cards: ['count'], guided: true, prose: PROSE, map: [
        'S.........*##########',
        '##########.##########',
        '##########.##########',
        '##########.##########',
        '##########.##########',
        '##########*.........G'].join('\n'),
    }),
    maze('Stepping stones', 'You cannot stand on ink, but a count jumps right over it. Look for the line numbers on the left.', {
      uses: ['count', 'hl', 'jk'], prose: PROSE, map: [
        'S.#####*',
        '#######.',
        '#######.',
        '*#####..',
        '.#######',
        '.#######',
        '.....##G'].join('\n'),
      hint: 'Count the tiles from the one after you. Seven to the right is 7l.',
    }),
    maze('The cellar floods', 'The ink is rising. It climbs a line every few keys, so spend them well.', {
      uses: ['count', 'hl', 'jk'], prose: PROSE, tide: { from: 'bottom', every: 3, delay: 6 }, map: [
        '#############G####',
        '#############..###',
        '####*.........####',
        '####.#############',
        '####.........#####',
        '############.#####',
        '############*#####',
        '############.#####',
        '....#####.....####',
        '....#####.########',
        'S.......*.########'].join('\n'),
    }),
  ],
});

export const unit3 = unit(3, {
  name: 'Skipping Shelves', topic: 'w b e and W B E',
  story: 'Up the stairs, whole sentences hang in the dark. Walking them letter by letter would take all night. "Hop," says Tilde. "Words are stepping stones."',
  palette: { bg: '#23162b', deep: '#3a2147', glow: '#ffd27a', accent: '#f472b6' },
  levels: [
    trek('Hop', 'w hops to the start of the next word. It even crosses to the next line.', {
      cards: ['w'], guided: true, solution: 'wwwwwww', text: 'the moth reads by\nthe light of you',
      start: '0:the', embers: ['0:moth', '0:by', '1:light'], gate: '1:you',
    }),
    trek('And back', 'b hops backwards, w forwards.', {
      cards: ['b'], guided: true, solution: 'bbbb6ww', text: 'here is where the last reader left a warm chair',
      start: '0:left', embers: ['0:last', '0:where', '0:warm'], gate: '0:chair',
    }),
    trek('Tail lights', 'e lands on the last letter of a word. The embers are at the tails this time.', {
      cards: ['e'], uses: ['e', 'w', 'b'], text: 'lanterns wander\nthrough unlit corridors\nhumming quietly',
      start: '0:^', embers: ['0:lanterns$', '1:unlit$', '1:corridors', '2:humming$'], gate: '2:quietly$', page: '0:wander$',
    }),
    trek('Big words', 'w stops at every dot and bracket. W, B and E only stop at spaces. One WORD, one hop.', {
      cards: ['WBE'], text: 'archive.rooms[3].lamp = flame.copy() # ok?\nself.wick.burn(oil=0.5, wind=None) and glow',
      start: '0:^', embers: ['0:flame', '0:ok', '1:burn(', '1:wind'], gate: '1:glow',
    }),
    trek('Between the lines', 'Ink has run over some words. You cannot land there, so choose hops that go past it.', {
      uses: ['w', 'b', 'e', 'WBE', 'count'],
      text: 'some shelves are safe and some shelves\nare_not so (watch) your step, little one\nor the_ink-will.have you for its supper',
      start: '0:^', embers: ['0:safe', '1:step', '1:your$', '2:have', '2:its'], gate: '2:supper$',
      ink: ['0:are', '1:so', '1:little', '2:the_ink', '2:for'],
    }),
    trek('Night edition', 'A longer walk. w, b, e, their big sisters, and a count when it saves a key.', {
      uses: ['w', 'b', 'e', 'WBE', 'count'],
      text: 'The Daily Wick, late edition: ink level rising\nTomorrow: dark, then darker. Bring matches!\nLost: one bookmark (red), answers to "Ribbon"\nFound: a_moth.with_opinions, please collect',
      start: '0:^', embers: ['0:late', '0:rising', '1:dark', '1:matches', '2:bookmark$', '2:Ribbon', '3:a_moth'], gate: '3:collect$',
      ink: ['1:then', '2:(red)', '3:Found'], tide: { from: 'top', every: 9, delay: 12 },
    }),
  ],
});

const HALL = T`
  The hall of long lines begins at this very door and does not hurry
      its pillars are set back from the wall, as good code is, by four
  every reader who came here learned to look at both ends of a line
      and to jump there rather than walk, for walking wears the carpet
  on the left hang the names of those who counted, one by one by one
        on the right hang those who did not, and who were home by six
  between them a clock ticks for nobody and keeps excellent time
      the moths prefer this room, since it is easy to know where you are
  at the far end is a lantern that has never once been in a rush`;

const ROOMS = T`
  the hall is built in rooms
  each one a few lines long

  a cat sleeps in this one
  it does not wish to move

  here is a bookcase
  and a smaller bookcase
  and a book case

  the last room has the lamp`;

/** Taller than the window. */
const STAIRS = T`
  the stairwell starts here
  one step down, and the light thins
  two steps down, a smell of old glue
  three, and someone has left a boot
  four, there is no other boot
  five steps down, a landing
  six, the wallpaper gives up
  seven, the banister is cold
  eight, a portrait of a moth
  nine, the moth looks pleased
  ten steps down, a second landing
  eleven, a clock with no hands
  twelve, it is still right twice a day
  thirteen, nobody counts this one
  fourteen, counted it, sorry
  fifteen steps down, a third landing
  sixteen, a drip
  seventeen, the same drip
  eighteen, a bucket, well placed
  nineteen, the bucket is full
  twenty steps down, a fourth landing
  twenty one, the stairs get narrow
  twenty two, mind the low beam
  twenty three, that was the beam
  twenty four, a door, painted shut
  twenty five steps down, a fifth landing
  twenty six, the air tastes of ink
  twenty seven, listen
  twenty eight, nothing, good
  twenty nine, almost
  the bottom, and it is dry`;

const LETTERS = T`
  a drawer of letters, never sent
  each one starts well enough

  dear cartographer
  your map of the cellar is upside down
  or the cellar is

  dear clockmaker
  it struck thirteen again
  we have decided to like it

  dear bookbinder
  the glue has opinions

  dear neighbours
  the noise was a piano
  the second noise was also the piano

  dear moon
  the skylight is clean now
  come in whenever you want

  dear reader
  whoever you turn out to be
  leave a light on

  and that is all of them`;

export const unit4 = unit(4, {
  name: 'The Long Halls', topic: '0 ^ $ gg G { } Ctrl-d zz',
  story: 'The lines grow long and the pages grow tall. "Edges," says Tilde. "Clever folk travel by edges."',
  palette: { bg: '#0f1f1a', deep: '#17382d', glow: '#ffe08a', accent: '#7ddc7a' },
  levels: [
    trek('End to end', '$ takes you to the end of the line, 0 back to the first column. After $, j and k keep to the line ends.', {
      cards: ['0$'], guided: true, text: 'this line is far too long to walk along, even for a patient flame\nand this one is not much better, now that you mention it, is it',
      start: '0:is', embers: ['0:$', '1:$', '1:^'], gate: '0:^',
    }),
    trek('Set back', 'Code is indented. 0 lands on empty space, ^ lands on the first real character.', {
      cards: ['^'], text: 'def light(room):\n    if room.dark and wick.ready:\n        return spark(room, wick)\n    return None',
      start: '2:spark', embers: ['2:$', '2:return', '1:$', '1:if'], gate: '3:return',
    }),
    trek('Roof and floor', 'gg is the top of the file, G the bottom.', {
      cards: ['gg'], text: HALL, start: '4:names', embers: ['0:The', '8:at', '8:$'], gate: '0:hurry$', page: '3:walking',
    }),
    trek('Line numbers', 'A count before G goes straight to that line. Error on line 7? 7G.', {
      cards: ['nG'], text: HALL, start: '0:^', embers: ['6:between', '2:every', '7:the', '4:$'], gate: '1:its',
      hint: 'The numbers down the left side count from 1. Type the number, then G.',
    }),
    trek('Room to room', '} goes to the next blank line, { to the one before. Paragraphs, functions, verses: anything with gaps.', {
      cards: ['{}'], guided: true, text: ROOMS, start: '0:^', embers: ['2:^', '9:^'], gate: '5:^', solution: '}}}{',
    }),
    trek('The long drop', 'This page is taller than your window. Ctrl-d drops half a screen, Ctrl-u climbs back.', {
      cards: ['C-d'], guided: true, view: 11, text: STAIRS, start: '0:^', embers: ['10:ten', '20:twenty'], gate: '15:fifteen', solution: '<C-d><C-d><C-d><C-d><C-u>',
    }),
    trek('Moonbeam', 'A moonbeam falls across the middle of the window. Moon embers only come loose in it. Stand on one, then zz.', {
      cards: ['zz'], guided: true, view: 11, text: STAIRS, start: '0:^', embers: [], moons: ['14:fourteen', '8:eight'], gate: '8:$', solution: '15Gzz9Gzz$',
      hint: 'A long jump centres the page by itself. A short one does not, and then you need zz.',
    }),
    trek('Dead letters', 'A tall page with gaps in it, and the moon is up. Use whatever covers the most ground.', {
      uses: ['{}', 'C-d', 'zz', 'nG', 'gg'], view: 11, text: LETTERS, start: '0:^',
      embers: ['6:^', '13:^', '26:and'], moons: ['19:the'], gate: '22:dear', solution: '}}}}G20Gzz3j',
      hint: 'The embers near the top sit on blank lines. The moon ember is on line 20.',
    }),
    trek('Corners', 'Every ember sits at an edge. Two or three keys each, no more.', {
      uses: ['0$', '^', 'gg', 'nG'], text: HALL, start: '4:counted', embers: ['0:$', '1:its', '3:$', '5:on', '8:^', '6:$'], gate: '7:the',
      ink: ['2:*', '4:one', '7:prefer'],
    }),
    trek('Inkfall', 'Boss. Inkfall pours down from the ceiling, a line at a time. Take the embers and get to the bottom before it does.', {
      boss: 'Inkfall', uses: ['0$', '^', 'gg', 'nG', 'w', 'e'], text: HALL,
      start: '4:left', embers: ['0:The', '1:four$', '3:and', '4:one~3', '6:nobody', '7:$'], gate: '8:rush$',
      tide: { from: 'top', every: 3, delay: 5 },
      hint: 'Go up first. The top embers drown soonest.',
    }),
  ],
});
