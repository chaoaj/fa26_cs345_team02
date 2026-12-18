import { test, expect } from "@playwright/test";
import { ALIEN_TYPES } from "../src/aliens.js";
import { GAME_CONFIG } from "../src/config.js";

test("a base breach immediately ends the run and locks game controls", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");

  const canvas = page.locator("canvas");
  const status = page.getByRole("status").filter({ hasText: "Defeat" });
  const startWave = page.getByRole("button", { name: "Start Wave" });
  const balance = page.getByLabel("Energy balance");
  const readGame = async () => {
    const { game } = await import("/sketch.js");
    return { looping: game.isLooping(), frame: game.frameCount };
  };

  await expect(canvas).toBeVisible();
  const instructions = page.getByText("Dismiss instructions");
  await expect(instructions).toBeVisible();
  await instructions.click();
  await expect(instructions).toBeHidden();
  await expect
    .poll(() =>
      canvas.evaluate((element, width) => {
        const scale = element.width / width;
        return Array.from(
          element.getContext("2d").getImageData(40 * scale, 160 * scale, 1, 1)
            .data,
        );
      }, GAME_CONFIG.width),
    )
    .toEqual([215, 215, 165, 255]);
  await expect(status).toHaveCount(0);
  await expect(startWave).toBeEnabled();
  await startWave.click();

  // Select a tower before the breach so a later board click could spend Energy.
  await canvas.click({ position: { x: 90, y: 160 } });
  const pixelsPerSecond = ALIEN_TYPES.basic.speed * 60;
  const breachMs = ((GAME_CONFIG.boardWidth + 35) / pixelsPerSecond) * 1000;
  await page.clock.fastForward(Math.ceil(breachMs) + 100);
  await expect(status).toHaveText(/alien breached the base/i);
  await expect(startWave).toBeDisabled();
  const previousBalance = await balance.textContent();
  const ended = await page.evaluate(readGame);
  expect(ended.looping).toBe(false);

  await canvas.click({
    position: { x: GAME_CONFIG.boardX + 10, y: GAME_CONFIG.boardY + 10 },
  });
  await page.clock.fastForward(1_000);
  await expect(balance).toHaveText(previousBalance);
  expect(await page.evaluate(readGame)).toEqual(ended);
  await page.getByRole("button", { name: "New Run" }).click();
  await expect(startWave).toBeEnabled();
  expect((await page.evaluate(readGame)).looping).toBe(true);
  await expect(instructions).toBeHidden();
});
