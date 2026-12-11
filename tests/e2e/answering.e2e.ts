import { expect, test } from '@playwright/test';
import { answer, joinPlayer, openHost, startGame } from './helpers';
import { BUILT_IN_PROMPTS } from '../../shared/prompts';

test('answering screen shows who is done, typing or still thinking', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const [ada, ben] = [await joinPlayer(browser, code, 'Ada'), await joinPlayer(browser, code, 'Ben')];
  await joinPlayer(browser, code, 'Cleo');
  await startGame(tv);

  const player = (name: string) => tv.getByRole('list', { name: 'Players' }).getByRole('listitem', { name: new RegExp(`^${name}:`) });
  const caption = tv.getByRole('status').filter({ hasText: /thinking|Everyone/ });

  // Nobody has typed yet.
  for (const name of ['Ada', 'Ben', 'Cleo']) await expect(player(name)).toHaveAccessibleName(/Thinking/);
  await expect(caption).toHaveText('Ada, Ben and Cleo are still thinking…');
  await expect(tv.getByRole('progressbar', { name: '0 of 3 players locked in' })).toBeVisible();

  // Ben starts typing: his pill says so, then settles to "Writing" once he pauses.
  await ben.getByRole('textbox', { name: /^Answer 1 of/ }).pressSequentially('pizz');
  await expect(player('Ben')).toHaveAccessibleName(/Typing/);
  await expect(player('Ben')).toHaveAccessibleName(/Writing/, { timeout: 8_000 });

  // Ada locks in: her pill turns to Done, the ring and caption update.
  await answer(ada, ['pizza', 'tacos', 'sushi']);
  await expect(player('Ada')).toHaveAccessibleName(/Done/);
  await expect(tv.getByRole('progressbar', { name: '1 of 3 players locked in' })).toBeVisible();
  await expect(caption).toHaveText('Ben and Cleo are still thinking…');
});

test('answering screen draws a backdrop scene for the prompt category', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  for (const name of ['Ada', 'Ben', 'Cleo']) await joinPlayer(browser, code, name);
  await startGame(tv);
  const scene = tv.locator('svg[data-scene]');
  await expect(scene).toHaveCount(1);
  await expect(scene).toHaveAttribute('aria-hidden', 'true');
  const category = await scene.getAttribute('data-scene');
  expect(BUILT_IN_PROMPTS.map((p) => p.category)).toContain(category);
  // The scene sits behind the game: it must not catch clicks meant for the menu.
  await tv.getByRole('button', { name: 'Host controls' }).click();
  await expect(tv.getByRole('button', { name: /Skip prompt/ })).toBeVisible();
});

test('the TV can go fullscreen with the button or the F key', async ({ browser }) => {
  const { tv } = await openHost(browser);
  const isFull = () => tv.evaluate(() => !!document.fullscreenElement);

  await tv.getByRole('button', { name: 'Enter fullscreen' }).click();
  await expect.poll(isFull).toBe(true);
  await expect(tv.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible();

  await tv.keyboard.press('f');
  await expect.poll(isFull).toBe(false);
  await expect(tv.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible();

  await tv.keyboard.press('F');
  await expect.poll(isFull).toBe(true);
});
