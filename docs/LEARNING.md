# How this was built, and why

**One engine.** It is tempting to write "w moves to the next word" yourself for the world levels. Vim's rules are full of corners (`cw` acts like `ce`, `dw` stops at the line end), so a rewrite would teach you slightly wrong Vim. Both level kinds send keys to the same engine instead. The game only looks at where the cursor landed.

**Test against the real thing.** Unit tests written from memory check your memory. `scripts/realvim.ts` runs the same keys in the `vim` binary and compares text and cursor. That is how the bugs fixed in `src/engine/patches.ts` were found.

**Par by search.** A trek is a graph: a state is the cursor plus the embers collected, an edge is a command, and its cost is the keys it takes. Dijkstra's algorithm then gives the shortest route among the commands in the model (`scripts/golf.test.ts`). Running the full editor for each edge was far too slow, so the search uses a small model of the motions (`scripts/motions.ts`) and the real engine replays the winner. Editing levels have too many states to search, so their par is a hand-written solution and you may well beat it.

**Spaced repetition.** Each command sits in one of six boxes. A clean answer moves it up a box and the wait grows: 1, 3, 7, 16, then 35 days. A miss sends it back to the start. A right but slow answer stays put, since the goal is fingers that do not need to think. See `src/game/srs.ts`.

**Random keys find what careful tests miss.** `tests/fuzz.test.ts` types nonsense into every level and checks three things: nothing throws, the cursor stays on the page, and a trek's text never changes. The first run broke 38 levels, though every planned test was green. The keys come from a seeded generator, so a failure can be repeated.

**Scrolling is a rule too.** `Ctrl-d` and `zz` depend on which lines are on screen, so the engine wrapper keeps its own window (`rows` and `top` in `src/engine/pane.ts`) instead of asking the browser. When a jump recentres the page was measured in real Vim, and those numbers are in the tests.
