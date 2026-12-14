import { expect, test, type Page } from '@playwright/test';
import { joinPlayer, openHost, startGame } from './helpers';

test('custom ranking and 5-answer prompts: rank on the phone, reveal by place, same-order bonus', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const ada = await joinPlayer(browser, code, 'Ada');
  const ben = await joinPlayer(browser, code, 'Ben');
  const cleo = await joinPlayer(browser, code, 'Cleo');

  // The TV adds a ranking prompt…
  await tv.getByRole('textbox', { name: 'Custom prompt' }).fill('Who’s the better player?');
  await tv.getByRole('radio', { name: 'Ranking' }).click();
  await expect(tv.getByRole('button', { name: 'Add', exact: true })).toBeDisabled();
  for (const [i, o] of ['Reus', 'Lewandowski', 'Suárez'].entries()) await tv.getByRole('textbox', { name: `Option ${i + 1}` }).fill(o);
  await tv.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(tv.getByText('1 queued')).toBeVisible();

  // …and Ada adds a 5-answer prompt from her phone.
  await ada.getByRole('button', { name: 'Add a custom prompt' }).click();
  await ada.getByRole('textbox', { name: 'Prompt text' }).fill('Things in a lunchbox');
  await ada.getByRole('radio', { name: '5 answers' }).click();
  await ada.getByRole('button', { name: 'Add prompt' }).click();
  await expect(tv.getByText('2 queued')).toBeVisible();

  await startGame(tv); // built-in ranking rounds off: only the custom one plays as a ranking
  await expect(tv.getByRole('heading', { level: 1 })).toContainText('Who’s the better player?');
  await expect(tv.getByText('RANK 3')).toBeVisible();

  const rank = async (phone: Page, picks: string[]) => {
    for (const o of picks) await phone.getByRole('group', { name: 'Options to rank' }).getByRole('button', { name: o, exact: true }).click();
    await phone.getByRole('button', { name: /Lock in/ }).click();
    await expect(phone.getByText('Locked in!')).toBeVisible();
  };
  await expect(ada.getByText('Tap your #1 first')).toBeVisible();
  await rank(ada, ['Reus', 'Lewandowski']); // Suárez fills in at #3
  await expect(ada.getByRole('status').getByRole('listitem')).toHaveText(['🥇Reus', '🥈Lewandowski', '🥉Suárez']);
  await rank(ben, ['Reus', 'Lewandowski']);
  await rank(cleo, ['Lewandowski', 'Reus']);

  // Reveal: one row per place.
  const board = tv.getByRole('list', { name: 'Rankings' });
  await expect(board).toBeVisible();
  await expect(board.getByRole('listitem')).toHaveCount(3);
  await tv.getByRole('button', { name: /Score it/ }).click();

  // Ada: #1 Reus (2) + #2 Lewandowski (2) + #3 Suárez (3) + same order as Ben (3) = 10.
  await expect(ada.getByText('+10', { exact: true })).toBeVisible();
  await expect(ada.getByText('Same order as Ben')).toBeVisible();
  await expect(cleo.getByText('+3', { exact: true }).first()).toBeVisible();
  await expect(tv.getByRole('region', { name: 'Same order' })).toContainText('Ada & Ben');

  // Next: Ada's prompt asks for 5 answers.
  await tv.getByRole('button', { name: /Next round/ }).click();
  await expect(tv.getByRole('heading', { level: 1 })).toContainText('Things in a lunchbox');
  await expect(ben.getByRole('textbox', { name: /^Answer \d of 5/ })).toHaveCount(5);
});
