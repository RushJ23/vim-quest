import { expect, test, type Page } from '@playwright/test';
import { pressKeys } from '../scripts/drive.ts';
import { LEVELS } from '../src/content/index.ts';
import type { Level } from '../src/content/types.ts';

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => { throw e; });
});

const result = (page: Page) => page.locator('.result h2');
const seed = (page: Page, save: object) => page.addInitScript((s) => {
  if (!localStorage.getItem('vim-quest')) localStorage.setItem('vim-quest', JSON.stringify(s));
}, { v: 2, seen: ['title'], mute: true, ...save });

async function playLevel(page: Page, level: Level) {
  await expect(page.locator('.where .label')).toHaveText(level.id);
  for (let i = 0; i < level.cards.length; i++) {
    await expect(page.locator('.card')).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.card')).toHaveCount(0);
  await pressKeys(page, level.solution);
  await expect(result(page), `${level.id} ${level.title}`).toHaveText('Par. Perfect.');
}

test('a newcomer can play the first levels', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Wick' })).toBeVisible();
  await page.keyboard.press('Enter');
  for (const level of LEVELS.slice(0, 3)) {
    await playLevel(page, level);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.where .label')).toHaveText('1-4');
  // Progress survives a reload.
  await page.reload();
  await expect(page.locator('.levels .here')).toContainText('New shelves');
  await expect(page.locator('.stats')).toContainText('9 of');
});

// The whole game, in four stretches that run side by side. Each starts from a save where only the
// units before it are done, so the doors between levels are tested too.
for (const [from, to] of [[1, 4], [5, 8], [9, 12], [13, 17]]) {
  test(`units ${from} to ${to} can be lit in order, at par`, async ({ page }) => {
    test.setTimeout(240_000);
    const before = LEVELS.filter((l) => l.unit < from);
    const mine = LEVELS.filter((l) => l.unit >= from && l.unit <= to);
    await seed(page, { levels: Object.fromEntries(before.map((l) => [l.id, { sparks: 3, best: 1, plays: 1 }])) });
    await page.goto('/');
    for (const [i, level] of mine.entries()) {
      if (i === 0 || mine[i - 1].unit !== level.unit) await page.keyboard.press('Enter'); // from the map
      await playLevel(page, level);
      await page.keyboard.press('Enter');
    }
    await expect(page.locator('.stats')).toContainText(`${(before.length + mine.length) * 3} of ${LEVELS.length * 3} sparks`);
  });
}

test('mistakes, hints, restart and quitting to the map', async ({ page }) => {
  await seed(page, { unlocked: true });
  await page.goto('/');
  await pressKeys(page, '2G2j<CR>'); // unit 2, level 3
  await expect(page.locator('.where .label')).toHaveText('2-3');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.bubble')).toContainText('h j k l');
  await page.keyboard.press('w');
  await expect(page.locator('.bubble')).toContainText('not lit yet');
  await pressKeys(page, 'll');
  await expect(page.locator('.counter b')).toHaveText('2');
  await pressKeys(page, ':foo<CR>');
  await expect(page.locator('.statusline')).toContainText('E492');
  await pressKeys(page, ':w<CR>');
  await expect(page.locator('.bubble')).toContainText('A real command');
  await pressKeys(page, ':restart<CR>');
  await expect(page.locator('.counter b')).toHaveText('0');
  await pressKeys(page, ':q<CR>');
  await expect(page.locator('.map')).toBeVisible();
});

test('a boss can beat you, and :solve shows how it is done', async ({ page }) => {
  await seed(page, { unlocked: true });
  await page.goto('/');
  await pressKeys(page, '4G9j<CR>'); // Inkfall
  await pressKeys(page, 'llllllllllllllllllll');
  await expect(result(page)).toHaveText('Snuffed out');
  await page.keyboard.press('s');
  await expect(page.locator('.bubble')).toHaveText('Your turn.', { timeout: 15_000 });
});

test('a tall page scrolls, and the moon ember waits for zz', async ({ page }) => {
  await seed(page, { unlocked: true });
  await page.goto('/');
  await pressKeys(page, '4G6j<CR><CR>'); // Moonbeam, past its card
  await expect(page.locator('.where .label')).toHaveText('4-7');
  await pressKeys(page, '15G');
  await expect(page.locator('.bubble')).toContainText('moonbeam');
  await pressKeys(page, 'zz9Gzz$');
  await expect(result(page)).toHaveText('Par. Perfect.');
});

test('drills are offered only when there are enough to ask', async ({ page }) => {
  const card = { box: 1, due: 0, seen: 1, missed: 0, slow: 0 };
  await seed(page, { skills: { i: card, esc: card } });
  await page.goto('/');
  await expect(page.locator('.map-keys')).not.toContainText('due');
});

test('a save from the first version keeps its progress', async ({ page }) => {
  await seed(page, { v: 1, levels: { '1-1': { sparks: 3, best: 3, plays: 1 }, '4-6': { sparks: 2, best: 20, plays: 4 } }, unlocked: true });
  await page.goto('/');
  await expect(page.locator('.stats')).toContainText('5 of');
  await pressKeys(page, '4G9j');
  await expect(page.locator('.levels .here')).toContainText('Inkfall');
});

test('daily drills run and are scheduled', async ({ page }) => {
  const card = { box: 1, due: 0, seen: 1, missed: 0, slow: 0 };
  // Commands whose drills are quick to answer whatever the random text is.
  await seed(page, { levels: { '1-1': { sparks: 3, best: 3, plays: 1 } }, skills: { y: card, p: card, '*': card } });
  await page.goto('/');
  await expect(page.locator('.map-keys')).toContainText('3 due');
  await page.keyboard.press('d');
  const answers: Record<string, string> = { 'Yank (copy)': 'yyp', 'Put (paste)': 'ddp', 'Search this word': '*' };
  for (let i = 1; i <= 3; i++) {
    await expect(page.locator('.where .label')).toHaveText(`Drill ${i} of 3`);
    await pressKeys(page, answers[await page.locator('.where h1').innerText()]);
  }
  await expect(result(page)).toHaveText('Drills done');
  await expect(page.locator('.drill-list')).toContainText('back in 3 days');
});

test('cheat sheet shows only what you know', async ({ page }) => {
  await seed(page, { skills: { dd: { box: 2, due: 0, seen: 3, missed: 0, slow: 0 } } });
  await page.goto('/');
  await page.keyboard.press('c');
  await expect(page.getByRole('dialog')).toContainText('Delete a line');
  await expect(page.getByRole('dialog')).not.toContainText('Named registers');
  await page.keyboard.press('q');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
