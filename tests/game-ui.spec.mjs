import { test, expect } from "@playwright/test";
import { ENERGY_CONFIG } from "../src/config.js";
import { TOWER_TYPES } from "../src/towers.js";

test("the keyboard can choose a defender and target a tile", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await page.keyboard.press("1");
  const emptyStart = page.getByRole("button", {
    name: "Lane 1, tile 1: empty",
  });
  const emptyNext = page.getByRole("button", { name: "Lane 1, tile 2: empty" });
  await expect(emptyStart).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(emptyNext).toBeFocused();
  await expect(emptyNext).toHaveAttribute("data-target", "ready");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", {
      name: "Lane 1, tile 2: " + TOWER_TYPES.worm.name,
    }),
  ).toBeFocused();
  await expect(page.getByLabel("Energy balance")).toHaveText(
    String(ENERGY_CONFIG.initialEnergy - TOWER_TYPES.worm.cost),
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Select " + TOWER_TYPES.worm.name }),
  ).toHaveAttribute("aria-pressed", "false");
});

test("forest enemies and hive workers stop animating while paused", async ({
  page,
}) => {
  await page.clock.install();
  const sprite = page.waitForResponse("**/images/forest-ruins/moss_slime.png");
  const hiveArt = page.waitForResponse("**/images/defenders/honey-hive.png");
  await page.goto("/");
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  expect((await sprite).ok()).toBe(true);
  expect((await hiveArt).ok()).toBe(true);
  await expect(page.locator(".battle-surface")).toHaveAttribute(
    "data-artwork",
    "ready",
  );

  const canvas = page.locator("canvas");
  const frame = () => canvas.evaluate((element) => element.toDataURL());
  await page
    .getByRole("button", { name: "Select " + TOWER_TYPES.butterfly.name })
    .click();
  await page.getByRole("button", { name: "Lane 3, tile 2: empty" }).click();
  await page.getByRole("button", { name: "Start Wave" }).click();
  await page.clock.fastForward(5800);
  const moving = await frame();
  await page.clock.runFor(200);
  expect(await frame()).not.toBe(moving);

  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.runFor(50);
  const paused = await frame();
  await page.clock.runFor(400);
  expect(await frame()).toBe(paused);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.clock.runFor(200);
  expect(await frame()).not.toBe(paused);
});

test.describe("mobile game controls", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("the board fits the screen and selling previews the refund", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "New Game", exact: true }).tap();
    const fits = await page.evaluate(
      () =>
        globalThis.document.documentElement.scrollWidth <=
        globalThis.innerWidth,
    );
    expect(fits).toBe(true);
    const balance = page.getByLabel("Energy balance");
    const before = ENERGY_CONFIG.initialEnergy;
    const cost = TOWER_TYPES.cocoon.cost;
    const refund = Math.floor(cost / 2);
    const blocker = TOWER_TYPES.cocoon.name;
    await page.getByRole("button", { name: "Select " + blocker }).tap();
    await page.getByRole("button", { name: "Lane 2, tile 3: empty" }).tap();
    await expect(balance).toHaveText(String(before - cost));
    await page.getByRole("button", { name: "Sell", exact: true }).tap();
    await page
      .getByRole("button", { name: "Lane 2, tile 3: " + blocker })
      .tap();
    const sell = page.getByRole("button", {
      name: "Sell for " + refund + " Energy",
    });
    await expect(sell).toBeVisible();
    await expect(balance).toHaveText(String(before - cost));
    await sell.tap();
    await expect(balance).toHaveText(String(before - cost + refund));
    await expect(
      page.getByRole("button", { name: "Lane 2, tile 3: empty" }),
    ).toHaveCount(1);
  });
});
