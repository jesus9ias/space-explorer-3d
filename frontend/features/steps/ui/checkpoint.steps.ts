import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import '../../../src/app/debug';

const { Given, When, Then } = createBdd();

const RETRY = 'Retry from the atmosphere';
const phase = (page: Page) => page.evaluate(() => window.dbg!.state().phase);
const dialog = (page: Page) => page.getByRole('dialog');

async function openOrbit(page: Page): Promise<void> {
  await page.goto('/?phase=orbit&render=off');
  await page.waitForFunction(() => window.dbg !== undefined);
}

/** Puts the lander at the end of an empty orbit, so that play takes it into the atmosphere. */
async function enterAtmosphere(page: Page, hp?: number, time?: number): Promise<void> {
  await openOrbit(page);
  await page.evaluate(
    ([hp, time]) =>
      window.dbg!.setState((state) => ({
        ...state,
        ...(hp !== null && { hp }),
        ...(time !== null && { time }),
        orbit: {
          ...state.orbit,
          distance: state.orbit.goal,
          asteroids: [],
          pirates: [],
          fighters: [],
          bolts: [],
        },
      })),
    [hp ?? null, time ?? null] as const,
  );
  await expect.poll(() => phase(page)).not.toBe('ORBIT');
}

/** The explosion's last moment: the next step fails the mission. */
async function destroy(page: Page): Promise<void> {
  await page.evaluate(() =>
    window.dbg!.setState((state) => ({
      ...state,
      phase: 'EXPLODING',
      phaseTime: state.constants.EXPLOSION_TIME,
      failure: 'crash',
    })),
  );
  await expect(dialog(page)).toBeVisible();
}

async function failedWithCheckpoint(page: Page): Promise<void> {
  await enterAtmosphere(page);
  await destroy(page);
}

Given('a mission that has entered the atmosphere', async ({ page }) => {
  await enterAtmosphere(page);
});

Given(
  'a mission that has entered the atmosphere with {int} HP and {int} seconds on its clock',
  async ({ page }, hp: number, seconds: number) => {
    await enterAtmosphere(page, hp, seconds);
  },
);

Given(
  'the lander has collected a mineral and dug a crater before it was destroyed',
  async ({ page }) => {
    await page.evaluate(() =>
      window.dbg!.setState((state) => ({
        ...state,
        minerals: state.minerals.map((mineral, i) => ({ ...mineral, collected: i === 0 })),
        craters: [{ x: 0, z: 0, r: 6, depth: 2 }],
      })),
    );
    await destroy(page);
  },
);

Given('a failed mission with a checkpoint', async ({ page }) => {
  await failedWithCheckpoint(page);
});

Given('a mission in orbit', async ({ page }) => {
  await openOrbit(page);
});

When('the lander is destroyed on the planet', async ({ page }) => {
  await expect.poll(() => phase(page)).not.toBe('FAILED');
  await destroy(page);
});

When('the lander is destroyed in orbit', async ({ page }) => {
  await expect.poll(() => phase(page)).toBe('ORBIT');
  await destroy(page);
});

When('the player chooses Retry from the atmosphere', async ({ page }) => {
  await page.getByRole('button', { name: RETRY }).click();
});

When('the lander escapes with required minerals missing', async ({ page }) => {
  await page.evaluate(() => window.dbg!.setState((state) => ({ ...state, phase: 'ABORTED' })));
  await expect(dialog(page)).toBeVisible();
});

Then(
  'the failure screen offers Retry from the atmosphere as its primary button',
  async ({ page }) => {
    const retry = page.getByRole('button', { name: RETRY });
    await expect(retry).toBeFocused();
    await expect(retry).toHaveClass(/button--primary/);
  },
);

Then('it also offers Restart and Back to missions', async ({ page }) => {
  for (const name of ['Restart', 'Back to missions']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
});

Then('the failure screen offers Restart as its primary button', async ({ page }) => {
  const restart = page.getByRole('button', { name: 'Restart', exact: true });
  await expect(restart).toBeFocused();
  await expect(restart).toHaveClass(/button--primary/);
});

Then(
  /^(?:it|the failure screen|the result screen) does not offer Retry from the atmosphere$/,
  async ({ page }) => {
    await expect(dialog(page)).toBeVisible();
    await expect(page.getByRole('button', { name: RETRY })).toHaveCount(0);
  },
);

Then(
  'the mission is in ENTRY with {int} HP and {int} seconds on its clock',
  async ({ page }, hp: number, seconds: number) => {
    const mission = await page.evaluate(() => {
      const state = window.dbg!.state();
      return { phase: state.phase, hp: state.hp, time: state.time };
    });
    expect(mission.phase).toBe('ENTRY');
    expect(mission.hp).toBe(hp);
    // The entry runs on while the scenario reads it, and lasts under 2 s.
    expect(mission.time).toBeGreaterThanOrEqual(seconds);
    expect(mission.time).toBeLessThan(seconds + 2);
  },
);

Then('its cargo is empty and it has no craters', async ({ page }) => {
  const mission = await page.evaluate(() => {
    const state = window.dbg!.state();
    return {
      collected: state.minerals.filter((mineral) => mineral.collected).length,
      craters: state.craters.length,
    };
  });
  expect(mission).toEqual({ collected: 0, craters: 0 });
});

Then('the mission is in ENTRY', async ({ page }) => {
  expect(await phase(page)).toBe('ENTRY');
});
