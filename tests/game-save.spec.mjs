import { test, expect } from "@playwright/test";
import { ENERGY_CONFIG } from "../src/config.js";
import { createEnergySystem } from "../src/energy.js";
import { newProjectile } from "../src/projectiles.js";
import { validCheckpoint } from "../src/run-checkpoint.js";
import { createRun } from "../src/run.js";
import { TOWER_TYPES } from "../src/towers.js";

const jsonCopy = (value) => JSON.parse(JSON.stringify(value));

function finishWave(run) {
  expect(run.startWave()).toBe(true);
  while (run.waves.getPhase() === "combat") {
    for (const alien of run.aliens) alien.takeDamage(alien.maxHealth + 4);
    run.update(100);
  }
  expect(run.waves.getPhase()).toBe("rewards");
}

test("checkpoint restores a live fight, including hit history, timers and a sold tile", () => {
  const wallet = createEnergySystem(ENERGY_CONFIG);
  const run = createRun(wallet, { random: () => 0 });
  expect(run.place("butterfly", 0, 1)).toBe(true);
  expect(run.place("cocoon", 0, 8)).toBe(true);
  expect(run.startWave()).toBe(true);
  run.update(3900);
  const [alien] = run.aliens;
  const shot = newProjectile({
    lane: alien.lane,
    x: alien.x - 6,
    y: alien.y,
    damage: 2,
    speed: 4,
    hits: 3,
  });
  shot.hitTargets.add(alien);
  shot.remainingHits = 2;
  run.projectiles.push(shot);
  run.waves.togglePause();

  const saved = jsonCopy(run.saveCheckpoint());
  expect(validCheckpoint(saved)).toBe(true);
  const restored = createRun(wallet, { checkpoint: saved, random: () => 0.9 });
  expect(jsonCopy(restored.saveCheckpoint())).toEqual(saved);
  expect(wallet.getTowers()).toHaveLength(2);
  expect(restored.projectiles[0].hitTargets.has(restored.aliens[0])).toBe(true);
  restored.update(60000);
  expect(jsonCopy(restored.saveCheckpoint())).toEqual(saved);

  restored.waves.togglePause();
  restored.update(10);
  expect(restored.aliens[0].health).toBe(alien.health);
  const hive = restored.battlefield.placedUnits[0];
  restored.update(
    TOWER_TYPES.butterfly.production.intervalMs - hive.productionMs,
  );
  expect(hive.energyProduced).toBe(TOWER_TYPES.butterfly.production.amount);
  const balance = wallet.getBalance();
  expect(restored.sell(hive)).toBe(true);
  expect(wallet.getBalance()).toBe(
    balance + Math.floor(TOWER_TYPES.butterfly.cost / 2),
  );
  expect(restored.place("butterfly", hive.row, hive.col)).toBe(true);
});

test("checkpoint preserves offered rewards and a merchant's purchased stock", () => {
  const wallet = createEnergySystem(ENERGY_CONFIG);
  let run = createRun(wallet, { random: () => 0.5 });
  finishWave(run);
  const reward = jsonCopy(run.saveCheckpoint());
  expect(validCheckpoint(reward)).toBe(true);
  run = createRun(wallet, { checkpoint: reward, random: () => 0.1 });
  expect(run.rewards).toEqual(reward.rewards);
  expect(run.chooseReward(run.rewards[0])).toBe(true);
  finishWave(run);
  expect(run.chooseReward(run.rewards[0])).toBe(true);
  expect(run.openShop()).toBe(true);
  const purchase = run.stock[0];
  expect(run.buy(purchase)).toBe(true);
  const shop = jsonCopy(run.saveCheckpoint());
  expect(validCheckpoint(shop)).toBe(true);
  run = createRun(wallet, { checkpoint: shop, random: () => 0.9 });
  expect(run.shopping).toBe(true);
  expect(run.stock).toEqual(shop.stock);
  expect(wallet.getBalance()).toBe(shop.wallet.energy);
  expect(wallet.getGold()).toBe(shop.wallet.gold);
  expect(run.buy(purchase)).toBe(false);
});

test("the title menu starts a new game and remembers settings", async ({
  page,
}) => {
  await page.goto("/");
  const title = page.getByRole("navigation", { name: "Main menu" });
  await expect(title.getByRole("button", { name: "Continue" })).toBeDisabled();
  await expect(
    page.getByRole("group", { name: "Battlefield tiles" }),
  ).toBeHidden();
  await title.getByRole("button", { name: "Settings" }).click();
  let settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("checkbox", { name: "Reduce motion" }).check();
  await settings.getByRole("checkbox", { name: "Sound effects" }).check();
  await page.reload();
  await title.getByRole("button", { name: "Settings" }).click();
  settings = page.getByRole("dialog", { name: "Settings" });
  await expect(
    settings.getByRole("checkbox", { name: "Reduce motion" }),
  ).toBeChecked();
  await expect(
    settings.getByRole("checkbox", { name: "Sound effects" }),
  ).toBeChecked();
  await settings.getByRole("button", { name: "Back" }).click();
  await title.getByRole("button", { name: "New Game" }).click();
  await expect(page.getByRole("button", { name: "Mute sound" })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Battlefield tiles" }),
  ).toBeVisible();
});

test("Continue restores a saved fight after a reload and waits for Resume", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog", { name: "Run decisions" });
  const balance = page.getByLabel("Energy balance");
  await button("New Game").click();
  await button("Select " + TOWER_TYPES.butterfly.name).click();
  await button("Lane 1, tile 2: empty").click();
  await button("Start Wave").click();
  await page.clock.fastForward(5400);
  await button("Game Menu").click();
  await dialog.getByRole("button", { name: "Save Game", exact: true }).click();
  await expect(dialog.getByRole("status")).toHaveText(
    "Game saved in this browser.",
  );
  const savedEnergy = await balance.textContent();
  await page.reload();
  await expect(page.getByText("Stage 1 · Wave 1 · Battle")).toBeVisible();
  await page.clock.fastForward(60000);
  await button("Continue").click();
  await expect(
    dialog.getByRole("heading", { name: "Battle paused" }),
  ).toBeVisible();
  await expect(balance).toHaveText(savedEnergy);
  await page.clock.fastForward(30000);
  await expect(balance).toHaveText(savedEnergy);
  await dialog.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(
    button("Lane 1, tile 2: " + TOWER_TYPES.butterfly.name),
  ).toBeVisible();
  await page.clock.fastForward(5000);
  await expect(balance).toHaveText(
    String(
      Number(savedEnergy) +
        ENERGY_CONFIG.combatIncome.amount +
        TOWER_TYPES.butterfly.production.amount,
    ),
  );
});

test("a failed Save & Return leaves the current run available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage disabled", "QuotaExceededError");
    };
  });
  await page.goto("/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("New Game").click();
  await button("Game Menu").click();
  await button("Main Menu").click();
  await button("Save & Return").click();
  const dialog = page.getByRole("dialog", { name: "Run decisions" });
  await expect(dialog.getByRole("status")).toContainText("Could not save");
  await expect(button("New Game")).toBeHidden();
  await button("Back").click();
  await button("Back to Game").click();
  await expect(button("Start Wave")).toBeEnabled();
});
