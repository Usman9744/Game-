import { devices, expect, test, type Page } from '@playwright/test';
import { joinPlayer, setToggle } from './helpers';

/** The TV page opened on a phone must fit the screen width and keep everything readable. */
async function noSidewaysScroll(page: Page) {
  const [scrollWidth, width] = await page.evaluate(() => [document.scrollingElement!.scrollWidth, innerWidth]);
  expect(scrollWidth, 'page is no wider than the phone').toBeLessThanOrEqual(width);
}

async function fullyInside(page: Page, box: { x: number; y: number; width: number; height: number } | null, what: string) {
  const width = await page.evaluate(() => innerWidth);
  expect(box, what).not.toBeNull();
  expect(box!.x, `${what} left edge`).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width, `${what} right edge`).toBeLessThanOrEqual(width + 1);
}

for (const device of ['iPhone 14', 'iPhone 14 landscape'] as const) {
  test(`the TV screen works on a phone (${device})`, async ({ browser }) => {
    // Reduced motion: answers appear in place instead of flying (and shrinking) out of heads.
    const context = await browser.newContext({ ...devices[device], reducedMotion: 'reduce' });
    const tv = await context.newPage();
    await tv.goto('/host');
    await tv.waitForURL(/\/host\/[A-Z]{4}$/);
    const code = tv.url().split('/').pop()!;

    // Lobby: fits the width, the room code is fully visible.
    for (let i = 0; i < 4; i++) await tv.getByRole('button', { name: /Add practice bot/ }).click();
    const usman = await joinPlayer(browser, code, 'Usman');
    await noSidewaysScroll(tv);
    await fullyInside(tv, await tv.getByText(code, { exact: true }).first().boundingBox(), 'room code');
    await fullyInside(tv, await tv.getByRole('button', { name: /Start game/ }).boundingBox(), 'start button');

    await tv.getByRole('group', { name: 'Game mode' }).getByRole('button', { name: /^\S*\s*Classic/ }).click();
    await setToggle(tv, /Ranking rounds/, false);
    await tv.getByRole('button', { name: /Start game/ }).click();

    // Answering: the prompt isn't squeezed behind the timer, every player fits, the room code is visible.
    await expect(tv.getByRole('progressbar', { name: /players locked in/ })).toBeVisible();
    await noSidewaysScroll(tv);
    const prompt = await tv.getByRole('heading', { level: 1 }).boundingBox();
    const timer = await tv.getByRole('timer').boundingBox();
    await fullyInside(tv, prompt, 'prompt');
    expect(prompt!.y >= timer!.y + timer!.height - 1 || prompt!.x >= timer!.x + timer!.width, 'prompt clear of the timer').toBe(true);
    const players = tv.getByRole('list', { name: 'Players' }).getByRole('listitem');
    await expect(players).toHaveCount(5);
    for (let i = 0; i < 5; i++) await fullyInside(tv, await players.nth(i).boundingBox(), `player ${i + 1}`);
    await fullyInside(tv, await tv.getByText(code, { exact: true }).first().boundingBox(), 'room code');

    // Reveal: every answer has real space (the bug was a one-line strip), and Score it! is reachable.
    for (let i = 0; i < 3; i++) await usman.getByRole('textbox', { name: new RegExp(`^Answer ${i + 1} of`) }).fill(['chai', 'samosa', 'biryani'][i]);
    await usman.getByRole('button', { name: /Lock in/ }).click();
    const score = tv.getByRole('button', { name: /Score it!/ });
    await expect(score).toBeVisible();
    await noSidewaysScroll(tv);
    const answers = tv.locator('[data-owner]');
    expect(await answers.count()).toBeGreaterThan(0);
    // The original bug: the answers sat in a box squeezed to one line that had to be scrolled inside.
    // On a phone, nothing around the answers may scroll on its own: the whole page scrolls instead.
    const squeezed = await answers.first().evaluate((el) => {
      const found: string[] = [];
      for (let p = el.parentElement; p; p = p.parentElement) {
        const { overflowY } = getComputedStyle(p);
        if ((overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'hidden') && p.scrollHeight > p.clientHeight + 1) {
          found.push(`${p.tagName.toLowerCase()} shows ${p.clientHeight}px of ${p.scrollHeight}px`);
        }
      }
      return found;
    });
    expect(squeezed, 'answers are not squeezed into an inner scroll box').toEqual([]);
    await score.scrollIntoViewIfNeeded();
    await score.click();
    await expect(tv.getByText('Standings')).toBeVisible();
    await context.close();
  });
}
