import { expect, test } from '@playwright/test';
import { answer, joinPlayer, openHost, startGame, tvPiles } from './helpers';

test('a full round: join, answer, auto-match, suggestion, 3-way merge vote, score', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  await expect(tv.getByText(code).first()).toBeVisible();
  await expect(tv.getByRole('img', { name: /QR code/ })).toBeVisible();

  const [ada, ben, cleo] = [
    await joinPlayer(browser, code, 'Ada'),
    await joinPlayer(browser, code, 'Ben'),
    await joinPlayer(browser, code, 'Cleo'),
  ];
  await expect(tv.getByText('Players 3/12')).toBeVisible();

  await startGame(tv);
  // "Pizza!" / "pizza" / "PIZZA" match automatically; "Taco" / "tacos" / "tako" don't.
  await answer(ada, ['Pizza!', 'Taco', 'sushi']);
  await answer(ben, ['pizza', 'tacos', 'Café']);
  await answer(cleo, ['PIZZA', 'tako', 'cafe']);

  await expect(tv.getByRole('button', { name: /Score it!/ })).toBeVisible();
  const piles = await tvPiles(tv);
  expect(piles.some((p) => /Pizza/i.test(p) && p.includes('×3'))).toBe(true);
  expect(piles.some((p) => /caf/i.test(p) && p.includes('×2'))).toBe(true);
  await expect(tv.getByText(/Possible matches/)).toBeVisible();

  // Phones show the suggestion; Cleo instead picks all three taco spellings.
  await expect(cleo.getByRole('region', { name: 'Suggested merges' })).toBeVisible();
  await cleo.getByRole('button', { name: /Object!/ }).click();
  for (const label of [/^Taco,/, /^tacos,/, /^tako,/]) await cleo.getByRole('button', { name: label }).click();
  await cleo.getByRole('button', { name: /Call the vote/ }).click();

  await expect(tv.getByText('OBJECTION!')).toBeVisible();
  await ada.getByRole('button', { name: /Same/ }).click();
  await ben.getByRole('button', { name: /Different/ }).click();
  await expect(tv.getByText('MERGED! 🤝')).toBeVisible({ timeout: 10_000 });
  await expect.poll(async () => (await tvPiles(tv)).some((p) => p.includes('×3') && /tak|tac/i.test(p))).toBe(true);

  await tv.getByRole('button', { name: /Score it!/ }).click();
  await expect(tv.getByText('Standings')).toBeVisible();
  // Ada: pizza 3 + taco 3 = 6. Ben/Cleo: pizza 3 + taco 3 + café 2 = 8.
  await expect(ben.getByText('+8', { exact: true })).toBeVisible();
  await expect(ada.getByText('+6', { exact: true })).toBeVisible();
});

test('split vote undoes a merge', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const players = [await joinPlayer(browser, code, 'Dee'), await joinPlayer(browser, code, 'Eve'), await joinPlayer(browser, code, 'Fin')];
  await startGame(tv, 'Single Shot');
  const words = ['cat', 'cats', 'dog'];
  for (let i = 0; i < 3; i++) {
    await players[i].getByRole('textbox', { name: /Your answer/ }).fill(words[i]);
    await players[i].getByRole('button', { name: /Lock in/ }).click();
  }
  const [dee, eve, fin] = players;
  await dee.getByRole('button', { name: /vote to merge cat and cats/i }).click();
  await eve.getByRole('button', { name: /Same/ }).click();
  await fin.getByRole('button', { name: /Same/ }).click();
  await expect(tv.getByText('MERGED! 🤝')).toBeVisible({ timeout: 10_000 });

  await fin.getByRole('button', { name: /split cat back into separate answers/ }).click();
  await dee.getByRole('button', { name: /Split/ }).click();
  await eve.getByRole('button', { name: /Split/ }).click();
  await expect(tv.getByText('SPLIT! ✂️')).toBeVisible({ timeout: 10_000 });
  await expect.poll(async () => (await tvPiles(tv)).length).toBe(0); // all three are lone answers again
});

test('several players can share one browser (separate tabs) and survive a refresh', async ({ browser }) => {
  const { tv, code, context } = await openHost(browser);
  const tabs = [];
  for (const name of ['One', 'Two', 'Three']) tabs.push(await joinPlayer(browser, code, name, context));
  await expect(tv.getByText('Players 3/12')).toBeVisible();

  await tabs[1].reload();
  await expect(tabs[1].getByText('You’re in!')).toBeVisible();
  await expect(tabs[1].locator('header')).toContainText('Two');
  await expect(tv.getByText('Players 3/12')).toBeVisible();

  // The host screen also resumes its room after a refresh.
  await tv.reload();
  await expect(tv.getByText(code).first()).toBeVisible();
  await expect(tv.getByText('Players 3/12')).toBeVisible();
});

test('mid-game refresh puts a player back into the round', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  await tv.getByRole('button', { name: /practice bot/ }).click();
  await tv.getByRole('button', { name: /practice bot/ }).click();
  const gil = await joinPlayer(browser, code, 'Gil');
  await startGame(tv, 'Rapid Five');
  await expect(gil.getByRole('textbox', { name: /^Answer 5 of 5/ })).toBeVisible();
  await gil.getByRole('textbox', { name: /^Answer 1 of 5/ }).fill('banana');
  await gil.waitForTimeout(500); // drafts sync after a short pause
  await gil.reload();
  await expect(gil.getByRole('textbox', { name: /^Answer 1 of 5/ })).toHaveValue('banana');
});

test('reduced motion: the reveal does not animate', async ({ browser }) => {
  const { tv, code } = await openHost(browser, { reducedMotion: 'reduce' });
  await tv.getByRole('button', { name: /practice bot/ }).click();
  await tv.getByRole('button', { name: /practice bot/ }).click();
  const hal = await joinPlayer(browser, code, 'Hal');
  await startGame(tv);
  await answer(hal, ['one', 'two', 'three']);
  await expect(tv.getByRole('button', { name: /Score it!/ })).toBeVisible();
  await tv.waitForTimeout(400);
  const running = await tv.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  expect(running).toBe(0);
});

test('accessibility basics: labelled controls and live announcements', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  await expect(tv.getByRole('button', { name: 'Mute sounds' })).toBeVisible();
  const page = await (await browser.newContext()).newPage();
  await page.goto(`/${code}`);
  await expect(page.getByRole('button', { name: 'pink colour' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'cool face' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ivy');
  await page.getByRole('button', { name: 'Join game' }).click();
  await expect(page.getByRole('status').filter({ hasText: /In the lobby with 1 players/ })).toBeAttached();
});
