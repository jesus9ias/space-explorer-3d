import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';

const { Given, When, Then } = createBdd();

// With no drawing, these scenarios do not depend on a graphics card.
async function openMission(page: Page): Promise<void> {
  await page.goto('/?phase=surface&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
}

const missionTime = (page: Page) => page.evaluate(() => window.dbg!.state().time);

Given('a mission in progress', async ({ page }) => {
  await openMission(page);
});

Given('a parked lander', async ({ page }) => {
  await openMission(page);
});

Given('a mission in progress with the player holding move right', async ({ page }) => {
  await openMission(page);
  await page.keyboard.down('KeyD');
  await expect.poll(() => page.evaluate(() => window.dbg!.frame().moveX)).toBe(1);
});

Given('a live mission that is paused', async ({ page }) => {
  await openMission(page);
  await page.keyboard.press('Escape');
});

Given('a paused mission with a mineral in cargo and a crater dug', async ({ page }) => {
  await openMission(page);
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      minerals: state.minerals.map((mineral, i) => ({ ...mineral, collected: i === 0 })),
      craters: [{ x: 0, z: 0, r: 6, depth: 2 }],
    })),
  );
  await page.keyboard.press('Escape');
});

When('the window loses focus', async ({ page }) => {
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
});

When('the player presses an arrow key or Space', async ({ page }) => {
  await page.evaluate(() => {
    const seen: boolean[] = [];
    window.addEventListener('keydown', (event) => seen.push(event.defaultPrevented));
    Object.assign(window, { seenKeydowns: seen });
  });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
});

When('the Space key auto-repeats while held', async ({ page }) => {
  // Playwright marks every down after the first as a repeat.
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.waitForTimeout(100);
});

When('the player presses R', async ({ page }) => {
  await page.keyboard.press('KeyR');
});

When('the player presses Escape', async ({ page }) => {
  await page.keyboard.press('Escape');
});

When('the player chooses Restart', async ({ page }) => {
  await page.getByRole('button', { name: 'Restart' }).click();
});

When('the player holds {string}', async ({ page }, key: string) => {
  await page.keyboard.down(key);
});

When('{int} seconds of real time pass', async ({ page }, seconds: number) => {
  await page.evaluate(() => {
    Object.assign(window, { pausedState: window.dbg!.state() });
  });
  await page.waitForTimeout(seconds * 1000);
});

Then('no movement key is considered held', async ({ page }) => {
  const frame = await page.evaluate(() => window.dbg!.frame());
  expect(frame.moveX).toBe(0);
  expect(frame.moveY).toBe(0);
});

Then('the mission is paused', async ({ page }) => {
  expect(await page.evaluate(() => window.dbg!.paused())).toBe(true);
});

Then('the page does not scroll', async ({ page }) => {
  const { scrollY, seen } = await page.evaluate(() => ({
    scrollY: window.scrollY,
    seen: (window as unknown as { seenKeydowns: boolean[] }).seenKeydowns,
  }));
  expect(scrollY).toBe(0);
  expect(seen).toEqual([true, true, true]);
});

Then('only one hop happens', async ({ page }) => {
  expect(await page.evaluate(() => window.dbg!.counts.LiftedOff)).toBe(1);
});

Then('the mission continues', async ({ page }) => {
  const before = await missionTime(page);
  await expect.poll(() => missionTime(page)).toBeGreaterThan(before);
  expect(before).toBeGreaterThan(0);
});

Then('the options Continue, Restart and Exit to missions are shown', async ({ page }) => {
  for (const name of ['Continue', 'Restart', 'Exit to missions']) {
    await expect(page.getByRole('button', { name })).toBeVisible();
  }
});

Then('a new mission starts with empty cargo and no craters', async ({ page }) => {
  const mission = await page.evaluate(() => {
    const state = window.dbg!.state();
    return {
      phase: state.phase,
      collected: state.minerals.filter((mineral) => mineral.collected).length,
      craters: state.craters.length,
      paused: window.dbg!.paused(),
    };
  });
  expect(mission).toEqual({ phase: 'DEPARTURE', collected: 0, craters: 0, paused: false });
});

Then(
  /^the input frame has (moveX|moveY) ([+-]1)$/,
  async ({ page }, axis: string, value: string) => {
    await expect
      .poll(() => page.evaluate((name) => window.dbg!.frame()[name as 'moveX' | 'moveY'], axis))
      .toBe(Number(value));
  },
);

Then("the mission time and the lander's state are unchanged", async ({ page }) => {
  const same = await page.evaluate(() => {
    const before = (window as unknown as { pausedState: unknown }).pausedState;
    return before === window.dbg!.state();
  });
  expect(same).toBe(true);
});
