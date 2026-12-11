import { expect, test } from '@playwright/test';
import { answer, joinPlayer, openHost, startGame } from './helpers';

test('power-ups: All in, Jinx and Banker are picked on the phone, revealed and scored', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const ada = await joinPlayer(browser, code, 'Ada');
  const ben = await joinPlayer(browser, code, 'Ben');
  const cleo = await joinPlayer(browser, code, 'Cleo');
  await expect(tv.getByRole('button', { name: /Power-ups/ })).toHaveAttribute('aria-pressed', 'true');
  await startGame(tv);

  // Ada writes her answers, then plays all three power-ups.
  for (const [i, a] of ['pizza', 'taco', 'sushi'].entries()) {
    await ada.getByRole('textbox', { name: new RegExp(`^Answer ${i + 1} of`) }).fill(a);
  }
  await ada.getByRole('button', { name: /All in/ }).click();
  await ada.getByRole('button', { name: /Jinx/ }).click();
  await ada.getByRole('radio', { name: /Cleo/ }).click();
  await ada.getByRole('button', { name: 'Bank “pizza”' }).click();
  await expect(ada.getByText('Jinxing Cleo: +2 if they match nobody')).toBeVisible();
  await ada.getByRole('button', { name: /Lock in/ }).click();
  await expect(ada.getByText('Banked “pizza”: +2 if matched, −1 if not')).toBeVisible();

  // Picks stay secret until answers close.
  await expect(tv.getByRole('region', { name: 'Power plays' })).toHaveCount(0);
  await answer(ben, ['pizza', 'taco', 'nachos']);
  await answer(cleo, ['kale', 'tofu', 'soup']);

  const strip = tv.getByRole('region', { name: 'Power plays' });
  await expect(strip).toContainText('Ada is all in');
  await expect(strip).toContainText('Ada jinxed Cleo');
  await expect(strip).toContainText('Ada banked “pizza”');

  // Piles 2 + 2, All in +4, Jinx +2 (Cleo matched nobody), Banker +2.
  await tv.getByRole('button', { name: /Score it!/ }).click();
  const results = tv.getByRole('region', { name: 'Power-ups' });
  await expect(results).toContainText('Cleo matched nobody!');
  await expect(ada.getByText('+12', { exact: true })).toBeVisible();
  await expect(cleo.getByText(/Ada jinxed you… and it worked/)).toBeVisible();

  // Next round: Ada has used all three so her tray is gone; Ben still has his.
  await tv.getByRole('button', { name: /Next round/ }).click();
  await expect(ben.getByRole('button', { name: /All in/ })).toBeEnabled();
  await expect(ada.getByRole('textbox', { name: /^Answer 1 of/ })).toBeVisible();
  await expect(ada.getByRole('region', { name: 'Power-ups' })).toHaveCount(0);
});

test('power-ups can be switched off in the lobby', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const ada = await joinPlayer(browser, code, 'Ada');
  await joinPlayer(browser, code, 'Ben');
  await joinPlayer(browser, code, 'Cleo');
  await tv.getByRole('button', { name: /Power-ups/ }).click();
  await expect(tv.getByRole('button', { name: /Power-ups/ })).toHaveAttribute('aria-pressed', 'false');
  await startGame(tv);
  await expect(ada.getByRole('textbox', { name: /^Answer 1 of/ })).toBeVisible();
  await expect(ada.getByRole('region', { name: 'Power-ups' })).toHaveCount(0);
});
