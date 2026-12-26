/** Spaced repetition for commands: a small Leitner box per skill. */
export interface CardState {
  box: number;
  /** When it should come back, in ms since the epoch. */
  due: number;
  seen: number;
  missed: number;
  slow: number;
}
export type Grade = 'good' | 'ok' | 'miss';

const DAY = 86_400_000;
/** Days until a card in each box returns. Box 0 is due straight away. */
export const INTERVALS = [0, 1, 3, 7, 16, 35];

export const newCard = (now = new Date()): CardState => ({ box: 0, due: now.getTime(), seen: 0, missed: 0, slow: 0 });

export function grade(card: CardState, g: Grade, now = new Date(), slow = false): CardState {
  // A clean answer moves up one box. A clumsy or slow one stays. A miss goes back to the start.
  let box = card.box;
  if (g === 'miss') box = 0;
  else if (g === 'good' && !slow) {
    // Playing the same command five times in one evening is not five days of remembering.
    if (card.due <= now.getTime() || card.seen === 0) box = Math.min(INTERVALS.length - 1, box + 1);
  } else box = Math.max(1, box);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const advanced = box !== card.box || card.due <= now.getTime() || g === 'miss';
  return {
    box,
    due: advanced ? (box === 0 ? now.getTime() : midnight + INTERVALS[box] * DAY) : card.due,
    seen: card.seen + 1, missed: card.missed + (g === 'miss' ? 1 : 0), slow: card.slow + (slow ? 1 : 0),
  };
}

export const isDue = (c: CardState, now = new Date()) => c.due <= now.getTime();

/** How much a command needs work: often missed, often slow, long overdue. */
export function need(c: CardState, now = new Date()): number {
  const overdue = Math.max(0, now.getTime() - c.due) / DAY;
  return (c.missed * 3 + c.slow) / Math.max(1, c.seen) * 4 + Math.min(overdue, 10) + (5 - c.box) * 0.5;
}

/** Pick the commands for one session: everything due, worst first, topped up with weak ones. */
export function pickSession(cards: Record<string, CardState>, size: number, now = new Date()): string[] {
  const all = Object.entries(cards);
  const byNeed = (list: typeof all) => list.sort((a, b) => need(b[1], now) - need(a[1], now)).map(([id]) => id);
  const due = byNeed(all.filter(([, c]) => isDue(c, now)));
  const rest = byNeed(all.filter(([, c]) => !isDue(c, now)));
  return [...due, ...rest].slice(0, size);
}
