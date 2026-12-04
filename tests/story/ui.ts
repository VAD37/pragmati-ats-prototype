// Things a user does on the screens, written once: pick from a list by its words, wait for text, read numbers.
import type { Locator, Page } from '../ux/node_modules/playwright/index.js';
import { fail } from './lib.ts';

/** Pick the option of a <select> whose text matches. */
export async function pickOption(sel: Locator, re: RegExp, what: string): Promise<string> {
  let opts: string[] = []; let hit: string | undefined;
  for (let i = 0; i < 40 && !hit; i++) {
    opts = await sel.locator('option').allInnerTexts();
    hit = opts.find(o => re.test(o));
    if (!hit) await sel.page().waitForTimeout(250);
  }
  if (!hit) fail(`${what}: no option matches ${re}; options: ${opts.slice(0, 6).join(' / ')}`);
  await sel.selectOption({ label: hit });
  return hit;
}

export async function clickText(page: Page, role: 'button' | 'link', name: RegExp | string, exact = false): Promise<void> {
  await page.getByRole(role, { name, exact }).first().click();
}

export function num(s: string | null | undefined): number {
  const m = /-?\d[\d,.]*/.exec(s ?? '');
  return m ? Number(m[0].replace(/,/g, '')) : NaN;
}

/** A link of the main menu, by its words. */
export function menu(page: Page, name: string): Locator {
  return page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: new RegExp(`^${name}( \\d+ (running|new))?$`) });
}

/** The row of the Jobs list for this exact job title (a title may be the start of another's). */
export function jobRow(page: Page, title: string): Locator {
  const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.getByRole('row').filter({ has: page.getByRole('link', { name: new RegExp(`^${esc}( New)?$`) }) });
}

/** Open an Actions menu and click an item; the list may redraw while it loads and close the menu, so it opens again (three tries). */
export async function pickAction(page: Page, button: Locator, item: RegExp): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await button.click();
    const it = page.getByRole('menuitem', { name: item });
    if (await it.first().waitFor({ timeout: 3000 }).then(() => true, () => false)) { await it.first().click(); return; }
  }
  fail(`the Actions menu did not show ${item}`);
}
