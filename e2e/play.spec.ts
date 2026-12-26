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
}, { v: 1, seen: ['title'], mute: true, ...save });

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

test('the whole Archive can be lit, start to finish, at par', async ({ page }) => {
  test.setTimeout(600_000);
  await seed(page, {});
  await page.goto('/');
  for (const [i, level] of LEVELS.entries()) {
    if (i === 0 || LEVELS[i - 1].unit !== level.unit) await page.keyboard.press('Enter'); // from the map
    await playLevel(page, level);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.stats')).toContainText(`${LEVELS.length * 3} of ${LEVELS.length * 3} sparks`);
});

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
  await pressKeys(page, ':restart<CR>');
  await expect(page.locator('.counter b')).toHaveText('0');
  await pressKeys(page, ':q<CR>');
  await expect(page.locator('.map')).toBeVisible();
});

test('a boss can beat you, and :solve shows how it is done', async ({ page }) => {
  await seed(page, { unlocked: true });
  await page.goto('/');
  await pressKeys(page, '4G5j<CR>'); // Inkfall
  await pressKeys(page, 'llllllllllllllllllll');
  await expect(result(page)).toHaveText('Snuffed out');
  await page.keyboard.press('s');
  await expect(page.locator('.bubble')).toHaveText('Your turn.', { timeout: 15_000 });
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
