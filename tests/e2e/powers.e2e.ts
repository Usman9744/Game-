import { expect, test } from '@playwright/test';
import { joinPlayer, openHost, startGame } from './helpers';

test('power-ups: one per round, picked on the phone, revealed and scored', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const ada = await joinPlayer(browser, code, 'Ada');
  const ben = await joinPlayer(browser, code, 'Ben');
  const cleo = await joinPlayer(browser, code, 'Cleo');
  await expect(tv.getByRole('button', { name: /Power-ups/ })).toHaveAttribute('aria-pressed', 'true');
  await startGame(tv);

  const write = async (phone: typeof ada, answers: string[]) => {
    for (const [i, a] of answers.entries()) await phone.getByRole('textbox', { name: new RegExp(`^Answer ${i + 1} of`) }).fill(a);
  };
  const lock = async (phone: typeof ada) => {
    await phone.getByRole('button', { name: /Lock in/ }).click();
    await expect(phone.getByText('Locked in!')).toBeVisible();
  };

  // Ada picks Jinx, changes her mind to All in: only one stays picked.
  await write(ada, ['pizza', 'taco', 'sushi']);
  await ada.getByRole('button', { name: /Jinx/ }).click();
  await ada.getByRole('button', { name: /All in/ }).click();
  await expect(ada.getByRole('button', { name: /All in/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(ada.getByRole('button', { name: /Jinx/ })).toHaveAttribute('aria-pressed', 'false');
  await lock(ada);

  await write(ben, ['pizza', 'taco', 'nachos']);
  await ben.getByRole('button', { name: /Jinx/ }).click();
  await ben.getByRole('radio', { name: /Cleo/ }).click();
  await expect(ben.getByText('Jinxing Cleo: +2 if they match nobody')).toBeVisible();
  await lock(ben);

  // Picks stay secret until answers close.
  await expect(tv.getByRole('region', { name: 'Power plays' })).toHaveCount(0);
  await write(cleo, ['kale', 'tofu', 'soup']);
  await cleo.getByRole('button', { name: 'Bank “kale”' }).click();
  await lock(cleo);
  await expect(cleo.getByText('Banked “kale”: +2 if matched, −1 if not')).toBeVisible();

  const strip = tv.getByRole('region', { name: 'Power plays' });
  await expect(strip).toContainText('Ada is all in');
  await expect(strip).toContainText('Ben jinxed Cleo');
  await expect(strip).toContainText('Cleo banked “kale”');

  await tv.getByRole('button', { name: /Score it!/ }).click();
  await expect(tv.getByRole('region', { name: 'Power-ups' })).toContainText('Cleo matched nobody!');
  await expect(ada.getByText('+8', { exact: true })).toBeVisible(); // piles 2 + 2, All in +4
  await expect(ben.getByText('+6', { exact: true })).toBeVisible(); // piles 2 + 2, Jinx +2
  await expect(cleo.getByText('−1', { exact: true }).first()).toBeVisible(); // the bank bounced
  await expect(cleo.getByText(/Ben jinxed you… and it worked/)).toBeVisible();

  // Next round: Ada's All in is used up, the others are still there.
  await tv.getByRole('button', { name: /Next round/ }).click();
  await expect(ada.getByRole('button', { name: /All in/ })).toBeDisabled();
  await expect(ada.getByRole('button', { name: /Jinx/ })).toBeEnabled();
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
