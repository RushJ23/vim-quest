/** Types key tokens into the page as real key presses. Shared by the e2e tests and the screenshots. */
import type { Page } from '@playwright/test';
import { parseKeys } from '../src/engine/keys.ts';

const NAMES: Record<string, string> = { '<Esc>': 'Escape', '<CR>': 'Enter', '<BS>': 'Backspace', '<Tab>': 'Tab', ' ': 'Space' };

export async function pressKeys(page: Page, keys: string, delay = 0) {
  for (const k of parseKeys(keys)) {
    const ctrl = /^<C-(.)>$/.exec(k);
    await page.keyboard.press(ctrl ? `Control+${ctrl[1]}` : NAMES[k] ?? k);
    if (delay) await page.waitForTimeout(delay);
  }
}
