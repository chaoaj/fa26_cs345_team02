import { test, expect } from "@playwright/test";
import { ALIEN_TYPES } from "../src/aliens.js";
import { GAME_CONFIG } from "../src/config.js";
import { TOWER_TYPES } from "../src/towers.js";

test("a base breach immediately ends the run and locks game controls", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  const board = page.getByRole("group", { name: "Battlefield tiles" });
  const tile = board.getByRole("button", { name: "Lane 1, tile 1: empty" });
  const status = page.locator(".battle-status");
  const startWave = page.getByRole("button", { name: "Start Wave" });
  const balance = page.getByLabel("Energy balance");
  const readGame = async () => {
    const { game } = await import("/sketch.js");
    return { looping: game.isLooping(), frame: game.frameCount };
  };

  await expect(board).toBeVisible();
  await page.getByRole("button", { name: "How to play" }).click();
  const instructions = page.getByRole("button", {
    name: "Dismiss instructions",
  });
  await expect(instructions).toBeVisible();
  await instructions.click();
  await expect(instructions).toBeHidden();
  await expect(startWave).toBeEnabled();
  await startWave.click();

  await page
    .getByRole("button", { name: "Select " + TOWER_TYPES.worm.name })
    .click();
  const pixelsPerSecond = ALIEN_TYPES.basic.speed * 60;
  const breachMs = ((GAME_CONFIG.boardWidth + 35) / pixelsPerSecond) * 1000;
  await page.clock.fastForward(Math.ceil(breachMs) + 100);
  await expect(status).toHaveText(/alien breached the base/i);
  const result = page.getByRole("dialog", { name: "Run decisions" });
  await expect(result.getByRole("heading", { name: "Defeat" })).toBeVisible();
  await expect(startWave).toBeHidden();
  await expect(
    page.locator('.field-tile[data-row="0"][data-col="0"]'),
  ).toBeDisabled();
  const previousBalance = await balance.textContent();
  const ended = await page.evaluate(readGame);
  expect(ended.looping).toBe(false);
  await page.clock.fastForward(1000);
  await expect(balance).toHaveText(previousBalance);
  expect(await page.evaluate(readGame)).toEqual(ended);

  await result.getByRole("button", { name: "New Run" }).click();
  await expect(startWave).toBeEnabled();
  await expect(tile).toBeEnabled();
  expect((await page.evaluate(readGame)).looping).toBe(true);
});
