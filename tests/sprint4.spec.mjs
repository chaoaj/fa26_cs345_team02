import { test, expect } from "@playwright/test";
import { createEnergySystem } from "../src/energy.js";
import { createRun } from "../src/run.js";
import { ENERGY_CONFIG, GAME_CONFIG } from "../src/config.js";
import { ALIEN_TYPES } from "../src/aliens.js";
import { enemiesForWave } from "../src/waves.js";
import { TOWER_TYPES, UPGRADE_COSTS } from "../src/towers.js";

function setup() {
  const wallet = createEnergySystem(ENERGY_CONFIG);
  return { wallet, run: createRun(wallet, { random: () => 0 }) };
}

test("blockers stop aliens, lose health, free the tile on destruction, and give no refund", () => {
  const { run, wallet } = setup();
  run.place("cocoon", 0, 9);
  run.startWave();
  const blocker = run.battlefield.placedUnits[0];
  const alien = run.aliens[0];
  alien.x = GAME_CONFIG.boardX + GAME_CONFIG.boardWidth;
  run.update(50);
  expect(blocker.health).toBe(run.types.cocoon.durability - alien.damage);
  const stoppedAt = alien.x;
  run.update(500);
  expect(alien.x).toBe(stoppedAt);
  expect(blocker.health).toBe(9);
  run.update(8500);
  expect(run.battlefield.placedUnits).toHaveLength(0);
  expect(wallet.getBalance()).toBe(300 - 5 + ENERGY_CONFIG.combatIncome.amount);
  run.update(50);
  expect(alien.x).toBeLessThan(stoppedAt);
  expect(run.place("worm", 0, 9)).toBe(true);
});

test("pause holds a pending spawn, a shot, contact damage and both income timers", () => {
  const { run, wallet } = setup();
  run.place("worm", 0, 0);
  run.place("cocoon", 0, 9);
  run.place("butterfly", 1, 0);
  run.update(60000);
  expect(wallet.getBalance()).toBe(280);
  run.startWave();
  run.aliens[0].x = GAME_CONFIG.boardX + GAME_CONFIG.boardWidth;
  run.battlefield.placedUnits[0].cooldownMs = 0;
  run.update(100);
  expect(run.projectiles).toHaveLength(1);
  const snapshot = () =>
    JSON.stringify({
      aliens: run.aliens,
      projectiles: run.projectiles,
      units: run.battlefield.placedUnits,
      energy: wallet.getBalance(),
      gold: wallet.getGold(),
    });
  const before = snapshot();
  for (let i = 0; i < 2; i++) {
    run.waves.togglePause();
    run.update(60000);
    expect(run.place("worm", 0, 1)).toBe(false);
    expect(run.sell(run.battlefield.placedUnits[0])).toBe(false);
    expect(snapshot()).toBe(before);
    run.waves.togglePause();
  }
  const secondSpawn = run.waves.getFormation()[1].atMs;
  run.update(secondSpawn - 101);
  expect(run.aliens).toHaveLength(1);
  run.update(1);
  expect(run.aliens).toHaveLength(2);
  run.update(4999 - secondSpawn);
  expect(wallet.getBalance()).toBe(280);
  run.update(1);
  expect(run.battlefield.placedUnits[2].energyProduced).toBe(
    run.types.butterfly.production.amount,
  );
  expect(wallet.getBalance()).toBe(
    280 +
      ENERGY_CONFIG.combatIncome.amount +
      run.types.butterfly.production.amount,
  );
});

test("every scheduled enemy and the final summon must die; each clear pays once and heals survivors", () => {
  const { run, wallet } = setup();
  run.place("cocoon", 0, 0);
  const tower = run.battlefield.placedUnits[0];
  let expectedGold = 0;
  for (let n = 1; n <= 15; n++) {
    expect(run.waves.getStage()).toBe(Math.ceil(n / 3));
    expect(run.waves.getWave()).toBe(((n - 1) % 3) + 1);
    expect(run.startWave()).toBe(true);
    expect(run.startWave()).toBe(false);
    tower.health = 1;
    // Resolve the first kill before the second spawn is due.
    run.aliens[0].takeDamage(100);
    run.update(1);
    expect(run.waves.getPhase()).toBe("combat");
    expect(run.aliens).toHaveLength(0);
    expect(wallet.getGold()).toBe(expectedGold + ALIEN_TYPES.basic.goldReward);
    expectedGold += ALIEN_TYPES.basic.goldReward;
    const formation = run.waves.getFormation();
    expect(formation.some(({ type }) => ALIEN_TYPES[type].boss)).toBe(
      n % 3 === 0,
    );
    expect(formation).toEqual(enemiesForWave(n, GAME_CONFIG.rows, () => 0));
    while (run.waves.getPendingCount() || run.aliens.length) {
      for (const alien of run.aliens) {
        alien.takeDamage(
          alien.maxHealth + (ALIEN_TYPES[alien.type].armor ?? 0),
        );
        expectedGold += ALIEN_TYPES[alien.type].goldReward;
      }
      run.update(100);
    }
    expectedGold += ENERGY_CONFIG.waveGold;
    expect(run.waves.getPhase()).toBe(n === 15 ? "victory" : "rewards");
    expect(run.stats.wavesSurvived).toBe(n);
    if (n < 15) {
      expect(run.rewards).toHaveLength(3);
      const supply = run.rewards.find(({ kind }) => kind === "energy");
      const option =
        supply ??
        run.rewards.find(({ kind }) => kind !== "gold" && kind !== "passive");
      expect(run.chooseReward(option)).toBe(true);
      expect(run.chooseReward(option)).toBe(false);
    }
    expect(wallet.getGold()).toBe(expectedGold);
    expect(run.battlefield.placedUnits[0]).toBe(tower);
    expect(tower.health).toBe(run.types.cocoon.durability);
    const savedEnergy = wallet.getBalance();
    run.update(60000);
    expect(wallet.getBalance()).toBe(savedEnergy);
    expect(wallet.getGold()).toBe(expectedGold);
    if (n === 1) {
      expect(run.upgrade("cocoon", 2)).toBe(true);
      expectedGold -= UPGRADE_COSTS[0];
    }
  }
  expect(run.startWave()).toBe(false);
  expect(run.levels.cocoon).toBe(2);
});

test("upgrades use Gold only in preparation and affect existing and future copies", () => {
  const { run, wallet } = setup();
  expect(run.upgrade("worm", 2)).toBe(false);
  wallet.addGold(120);
  expect(wallet.trySpendGold(5)).toBe(true); // A merchant can use the same wallet.
  expect(wallet.trySpendGold(116)).toBe(false);
  expect(wallet.getBalance()).toBe(300);
  for (const [row, type] of ["worm", "cocoon", "butterfly"].entries()) {
    run.place(type, row, 0);
    const offer = run.upgradeOffer(type);
    expect(run.upgrade(type, offer.level)).toBe(true);
    expect(run.upgrade(type, offer.level)).toBe(false);
    expect(run.types[type]).toEqual(offer.stats);
    run.update(GAME_CONFIG.placementCooldownMs);
    run.place(type, row, 1);
    const copies = run.battlefield.placedUnits.filter(
      (unit) => unit.type === type,
    );
    expect(copies.map((unit) => unit.health)).toEqual([
      offer.stats.durability,
      offer.stats.durability,
    ]);
  }
  expect(wallet.getGold()).toBe(115 - 3 * UPGRADE_COSTS[0]);
  expect(run.upgrade("worm", 3)).toBe(true);
  expect(run.upgradeOffer("worm")).toBeNull();
  expect(run.upgrade("worm", 4)).toBe(false);
  const left = wallet.getGold();
  run.startWave();
  expect(run.upgrade("cocoon", 3)).toBe(false);
  run.waves.togglePause();
  expect(run.upgrade("cocoon", 3)).toBe(false);
  expect(wallet.getGold()).toBe(left);
  run.waves.togglePause();
  const alien = run.aliens[0];
  alien.x = GAME_CONFIG.boardX + GAME_CONFIG.boardWidth;
  run.update(run.types.worm.projectileFireRate.intervalMs);
  expect(run.projectiles.map((p) => p.damage)).toEqual([
    run.types.worm.projectileDamage,
    run.types.worm.projectileDamage,
  ]);
  run.update(5000 - run.types.worm.projectileFireRate.intervalMs);
  expect(wallet.getBalance()).toBe(
    260 +
      ENERGY_CONFIG.combatIncome.amount +
      2 * run.types.butterfly.production.amount,
  );
});

test("a player can clear waves, pause combat and buy a previewed upgrade in the browser", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  const grid = page.getByRole("group", { name: "Battlefield tiles" });
  const start = page.getByRole("button", { name: "Start Wave" });
  const gold = page.getByLabel("Gold balance");
  const energy = page.getByLabel("Energy balance");
  const status = page.locator(".battle-status");
  const decisions = page.getByRole("dialog", { name: "Run decisions" });
  const rewards = decisions.locator(".choice-deck").getByRole("button");
  const buy = page.getByRole("button", {
    name: "Upgrade " + TOWER_TYPES.worm.name,
  });
  const place = async (row, col, name) => {
    await page
      .getByRole("button", { name: "Select " + name, exact: true })
      .click();
    await grid
      .getByRole("button", { name: `Lane ${row + 1}, tile ${col + 1}: empty` })
      .click();
    await page.clock.fastForward(GAME_CONFIG.placementCooldownMs + 40);
  };
  for (let row = 0; row < GAME_CONFIG.rows; row++) {
    for (let col = 0; col < 5; col++)
      await place(row, col, TOWER_TYPES.worm.name);
    await place(row, 5, TOWER_TYPES.butterfly.name);
  }
  const initialEnergy = String(
    ENERGY_CONFIG.initialEnergy -
      25 * TOWER_TYPES.worm.cost -
      5 * TOWER_TYPES.butterfly.cost,
  );
  await expect(energy).toHaveText(initialEnergy);
  await page.getByRole("button", { name: "Upgrades", exact: true }).click();
  await expect(buy).toBeDisabled();
  await start.click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.fastForward(60000);
  await expect(status).toContainText("Paused");
  await expect(gold).toHaveText("0");
  await expect(energy).toHaveText(initialEnergy);
  await decisions.getByRole("button", { name: "Resume" }).click();
  await page.clock.fastForward(120000);
  await expect(rewards).toHaveCount(3);
  await expect(gold).toHaveText("60");
  await rewards
    .filter({ hasNotText: TOWER_TYPES.worm.name + " level" })
    .first()
    .click();
  await expect(status).toContainText("Wave 2/3 · Preparation");
  await expect(buy.locator("..")).toContainText("2 damage");
  await expect(buy).toHaveText("Level 2 · 15 Gold");
  await buy.click();
  await buy.click();
  await expect(
    page.getByText(TOWER_TYPES.worm.name + " · Level 3", { exact: true }),
  ).toBeVisible();
  for (let n = 2; n <= 15; n++) {
    await expect(status).toHaveText(
      `Stage ${Math.ceil(n / 3)}/5 · Wave ${((n - 1) % 3) + 1}/3 · Preparation`,
    );
    if (n === 3) {
      await page.getByText("Incoming wave", { exact: true }).click();
      await expect(page.getByText(/Bulwark — Absorbs/)).toBeVisible();
      await page.getByRole("button", { name: "Merchant", exact: true }).click();
      const trade = decisions.getByRole("button", {
        name: "Trade 30 Energy for 6 Gold",
      });
      await expect(trade).toBeEnabled();
      const beforeTrade = {
        gold: Number(await gold.textContent()),
        energy: Number(await energy.textContent()),
      };
      await trade.click();
      await expect(gold).toHaveText(String(beforeTrade.gold + 6));
      await expect(energy).toHaveText(String(beforeTrade.energy - 30));
      await expect(trade).toHaveCount(0);
      const supply = decisions.getByRole("button", {
        name: "Energy cache · 7 Gold",
      });
      await expect(supply).toBeEnabled();
      await supply.click();
      await expect(supply).toHaveCount(0);
      await decisions.getByRole("button", { name: "Leave shop" }).click();
    }
    await start.click();
    await expect(page.locator(".workshop-card button:enabled")).toHaveCount(0);
    await page.clock.fastForward(180000);
    if (n < 15) {
      await expect(rewards).toHaveCount(3);
      await rewards.first().click();
    }
  }
  await expect(status).toContainText("Run complete!");
  await expect(start).toBeHidden();
  await expect(
    decisions.getByRole("heading", { name: "Victory!" }),
  ).toBeVisible();
  await expect(decisions.locator(".result-stats > div").first()).toHaveText(
    "15Waves survived",
  );
  await decisions.getByRole("button", { name: "New Run" }).click();
  await expect(status).toContainText("Stage 1/5 · Wave 1/3 · Preparation");
  await expect(energy).toHaveText("300");
  await expect(gold).toHaveText("0");
});
