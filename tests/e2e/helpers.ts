import { devices, expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export const PHONE = { ...devices['Pixel 7'] };

/** Open the TV/host screen and return it with the room code. */
export async function openHost(browser: Browser, options: Parameters<Browser['newContext']>[0] = {}) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, ...options });
  const tv = await context.newPage();
  await tv.goto('/host');
  await tv.waitForURL(/\/host\/[A-Z]{4}$/);
  const code = tv.url().split('/').pop()!;
  return { tv, code, context };
}

/** Join as a player, in a fresh phone-sized browser profile unless a context is given. */
export async function joinPlayer(browser: Browser, code: string, name: string, context?: BrowserContext): Promise<Page> {
  const ctx = context ?? (await browser.newContext(PHONE));
  const page = await ctx.newPage();
  await page.goto(`/${code}`);
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('button', { name: 'Join game' }).click();
  await expect(page.getByText('You’re in!')).toBeVisible();
  return page;
}

/** Choose a mode in the lobby, start, and wait for the prompt. */
export async function startGame(tv: Page, mode = 'Classic', { rankings = false, comeback = false, hotSeat = 0 } = {}) {
  await tv.getByRole('group', { name: 'Game mode' }).getByRole('button', { name: new RegExp(`^\\S*\\s*${mode}`) }).click();
  await setToggle(tv, /Ranking rounds/, rankings);
  await setToggle(tv, /Comeback pick/, comeback);
  await setHotSeat(tv, hotSeat);
  await tv.getByRole('button', { name: /Start game/ }).click();
  await expect(tv.getByRole('progressbar', { name: /players locked in/ })).toBeVisible();
}

/** Type answers on a phone and lock them in. */
export async function answer(phone: Page, answers: string[]) {
  for (let i = 0; i < answers.length; i++) {
    await phone.getByRole('textbox', { name: new RegExp(`^Answer ${i + 1} of`) }).fill(answers[i]);
  }
  await phone.getByRole('button', { name: /Lock in/ }).click();
  await expect(phone.getByText('Locked in!')).toBeVisible();
}

/** Text of every pile on the TV, e.g. ["pizza ×3", ...]. */
export async function tvPiles(tv: Page) {
  return tv.locator('[data-pile-order]').allInnerTexts();
}

/** Switch a lobby toggle button (aria-pressed) on or off. */
export async function setToggle(tv: Page, name: RegExp, on: boolean) {
  const button = tv.getByRole('button', { name });
  if ((await button.getAttribute('aria-pressed')) !== String(on)) await button.click();
  await expect(button).toHaveAttribute('aria-pressed', String(on));
}

/** Set the lobby's hot seat turns per player (0 = off). */
export async function setHotSeat(tv: Page, turns: number) {
  for (let i = 0; i < 3; i++) await tv.getByRole('button', { name: 'Fewer hot seat turns each' }).click();
  for (let i = 0; i < turns; i++) await tv.getByRole('button', { name: 'More hot seat turns each' }).click();
}
