import { test, expect } from "@playwright/test";
import { ENERGY_CONFIG } from "../src/config.js";
import { TOWER_TYPES } from "../src/towers.js";

test("the keyboard can choose a defender and target a tile", async ({
  page,
}) => {
  await page.goto("/");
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
    page.getByRole("button", { name: "Lane 1, tile 2: Attacker" }),
  ).toBeFocused();
  await expect(page.getByLabel("Energy balance")).toHaveText(
    String(ENERGY_CONFIG.initialEnergy - TOWER_TYPES.worm.cost),
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Select Attacker" }),
  ).toHaveAttribute("aria-pressed", "false");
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
    await page.getByRole("button", { name: "Select Blocker" }).tap();
    await page.getByRole("button", { name: "Lane 2, tile 3: empty" }).tap();
    await expect(balance).toHaveText(String(before - cost));
    await page.getByRole("button", { name: "Sell", exact: true }).tap();
    await page.getByRole("button", { name: "Lane 2, tile 3: Blocker" }).tap();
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
