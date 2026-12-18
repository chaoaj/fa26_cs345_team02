import { test, expect } from "@playwright/test";
import * as productionSettings from "../src/config.js";
import * as developmentSettings from "../dev/src/config.js";
import { TOWER_TYPES as productionTowers } from "../src/towers.js";
import { TOWER_TYPES as developmentTowers } from "../dev/src/towers.js";

for (const path of ["/", "/index-dev.html", "/dev/"]) {
  test(`${path} connects the defender tray, battlefield, and Energy HUD`, async ({
    page,
  }) => {
    const { ENERGY_CONFIG } =
      path === "/" ? productionSettings : developmentSettings;
    const towers = path === "/" ? productionTowers : developmentTowers;
    let expectedBalance = ENERGY_CONFIG.initialEnergy;
    await page.clock.install();
    await page.goto(path);
    await page.getByRole("button", { name: "New Game", exact: true }).click();
    const board = page.getByRole("group", { name: "Battlefield tiles" });
    const tile = (col) =>
      board.getByRole("button", {
        name: new RegExp("^Lane 1, tile " + col + ":"),
      });
    const balance = page.getByLabel("Energy balance");
    const attacker = page.getByRole("button", {
      name: "Select " + towers.worm.name,
    });
    await expect(board).toBeVisible();
    await expect(balance).toHaveText(String(expectedBalance));
    await attacker.click();
    await tile(1).click();
    expectedBalance -= towers.worm.cost;
    await expect(balance).toHaveText(String(expectedBalance));
    await expect(tile(1)).toHaveAccessibleName(
      "Lane 1, tile 1: " + towers.worm.name,
    );

    // A second placement on an occupied tile must leave the wallet alone.
    await attacker.click();
    await tile(1).click();
    await expect(page.getByText("That tile is occupied.")).toBeVisible();
    await expect(balance).toHaveText(String(expectedBalance));

    await page
      .getByRole("button", { name: "Select " + towers.butterfly.name })
      .click();
    await tile(2).click();
    expectedBalance -= towers.butterfly.cost;
    await expect(balance).toHaveText(String(expectedBalance));
    await page.clock.fastForward(towers.butterfly.production.intervalMs + 100);
    await expect(balance).toHaveText(String(expectedBalance));
    await page.getByRole("button", { name: "Start Wave" }).click();
    await page.clock.fastForward(towers.butterfly.production.intervalMs + 100);
    expectedBalance +=
      towers.butterfly.production.amount + ENERGY_CONFIG.combatIncome.amount;
    await expect(balance).toHaveText(String(expectedBalance));

    await page
      .getByRole("button", { name: "Select " + towers.cocoon.name })
      .click();
    await tile(3).click();
    expectedBalance -= towers.cocoon.cost;
    await expect(balance).toHaveText(String(expectedBalance));
  });
}
