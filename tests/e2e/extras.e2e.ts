import { expect, test, type Page } from '@playwright/test';
import { joinPlayer, openHost, setToggle, startGame } from './helpers';

/** Type one answer (and optionally a Call it guess) and lock in. */
async function one(phone: Page, answer: string, call?: string) {
  await phone.getByRole('textbox', { name: /^Your answer/ }).fill(answer);
  if (call !== undefined) await phone.getByRole('textbox', { name: /Call it/ }).fill(call);
  await phone.waitForTimeout(400); // the guess is saved as you type
  await phone.getByRole('button', { name: /Lock in/ }).click();
  await expect(phone.getByText('Locked in!')).toBeVisible();
}

test('call it, hot seat, comeback pick and tonight’s tally in one game', async ({ browser }) => {
  const { tv, code } = await openHost(browser);
  const players: Record<string, Page> = {};
  for (const name of ['Ada', 'Ben', 'Cal']) players[name] = await joinPlayer(browser, code, name);
  const { Ada: ada, Ben: ben, Cal: cal } = players;

  for (let i = 0; i < 4; i++) await tv.getByRole('button', { name: 'Fewer rounds' }).click(); // 2 rounds
  await setToggle(tv, /Call it/, true);
  await expect(tv.getByText('2 rounds + 3 hot seats')).toBeVisible();
  await startGame(tv, 'Single Shot', { comeback: true, hotSeat: 1 });
  await expect(tv.getByText('CALL IT ON')).toBeVisible();

  // Round 1: Ada calls the biggest pile.
  await one(ada, 'tea', 'Tea');
  await one(ben, 'tea', 'milk');
  await one(cal, 'milk');
  await tv.getByRole('button', { name: /Score it/ }).click();
  await expect(tv.getByRole('region', { name: 'Call it' })).toContainText('Ada: “Tea”');
  await expect(ada.getByText('+6', { exact: true })).toBeVisible(); // 4 for the pile + 2 for calling it
  await expect(ben.getByText('You called “milk”')).toBeVisible();

  // Three hot seat rounds, one each.
  const sat: string[] = [];
  for (let k = 1; k <= 3; k++) {
    await tv.getByRole('button', { name: /Next round/ }).click();
    await expect(tv.getByText(`HOT SEAT ${k}/3`)).toBeVisible();
    let seat = '';
    for (const [name, phone] of Object.entries(players)) {
      if (await phone.getByText('You’re in the hot seat!').isVisible()) seat = name;
    }
    expect(seat, 'someone is in the seat').not.toBe('');
    expect(sat).not.toContain(seat);
    sat.push(seat);
    await expect(tv.getByText(`${seat} is in the hot seat`)).toBeVisible();
    const [first, second] = Object.keys(players).filter((n) => n !== seat);
    await expect(players[first].getByRole('textbox', { name: /^Your answer/ })).toHaveAttribute('placeholder', `Your guess for ${seat}`);
    await expect(players[first].getByRole('textbox', { name: /Call it/ })).toHaveCount(0);
    if (k === 1) {
      await one(players[seat], 'KFC');
      await one(players[first], 'kfc');
      await one(players[second], 'Pizza Hut');
      await expect(tv.getByText(`${seat}’s answer`)).toBeVisible();
      await tv.getByRole('button', { name: /Score it/ }).click();
      await expect(tv.getByRole('region', { name: 'Hot seat' })).toContainText(`1 of 2 got ${seat}`);
      await expect(players[seat].getByText('1 of 2 guessed you')).toBeVisible();
      await expect(players[first].getByText(`You know ${seat}!`)).toBeVisible();
      await expect(players[second].getByText(`${seat} put “KFC”`)).toBeVisible();
    } else {
      for (const [i, name] of [seat, first, second].entries()) await one(players[name], `nope ${i}`);
      await tv.getByRole('button', { name: /Score it/ }).click();
      await expect(tv.getByRole('region', { name: 'Hot seat' })).toContainText(`0 of 2 got ${seat}`);
    }
  }
  expect(sat.sort()).toEqual(['Ada', 'Ben', 'Cal']);

  // Cal is last (at most 2 points against Ada's 6+): comeback pick before the final round.
  await tv.getByRole('button', { name: /Next round/ }).click();
  await expect(tv.getByRole('heading', { name: /Cal is choosing/ })).toBeVisible();
  await expect(ada.getByText('Cal is picking')).toBeVisible();
  const choice = cal.getByRole('group', { name: 'Categories' }).getByRole('button').first();
  const category = (await choice.innerText()).replace(/^\W+/u, '').trim();
  await choice.click();
  await expect(tv.getByText(`Cal’s pick: ${category}`)).toBeVisible();
  await expect(tv.getByText('ROUND 2/2')).toBeVisible();

  await one(ada, 'a'); await one(ben, 'b'); await one(cal, 'c');
  await tv.getByRole('button', { name: /Score it/ }).click();
  await tv.getByRole('button', { name: /Final results/ }).click();
  await tv.getByRole('button', { name: /Back to lobby/ }).click();
  await expect(tv.getByRole('region', { name: 'Tonight\'s wins' })).toContainText('1 game played');
});
