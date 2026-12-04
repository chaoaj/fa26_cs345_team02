import { test, expect } from "@playwright/test";
import { createEnergySystem } from "../src/energy.js";
import { createRun } from "../src/run.js";
import { ENERGY_CONFIG, GAME_CONFIG } from "../src/config.js";
import { ALIEN_TYPES } from "../src/aliens.js";
import { UPGRADE_COSTS } from "../src/towers.js";

function setup() {
  const wallet = createEnergySystem(ENERGY_CONFIG);
  return { wallet, run: createRun(wallet) };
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
  expect(wallet.getBalance()).toBe(285);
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
  run.update(349);
  expect(run.aliens).toHaveLength(1);
  run.update(1);
  expect(run.aliens).toHaveLength(2);
  run.update(4549);
  expect(wallet.getBalance()).toBe(285);
  run.update(1);
  expect(wallet.getBalance()).toBe(
    285 +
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
    run.update(3000);
    const milestone = n === 15 ? "finalBoss" : "elite";
    expect(run.aliens.some((alien) => alien.type === milestone)).toBe(
      n % 3 === 0,
    );
    for (const alien of run.aliens) alien.takeDamage(alien.maxHealth);
    run.update(1);
    expectedGold += GAME_CONFIG.rows * ALIEN_TYPES.basic.goldReward;
    if (n % 3 === 0) expectedGold += ALIEN_TYPES[milestone].goldReward;
    if (n === 15) {
      expect(run.waves.getPhase()).toBe("combat");
      expect(wallet.getGold()).toBe(expectedGold);
      run.update(999);
      expect(run.aliens).toHaveLength(0);
      run.update(1);
      expect(run.aliens).toHaveLength(1);
      run.aliens[0].takeDamage(100);
      run.update(1);
      expectedGold += ALIEN_TYPES.basic.goldReward;
    }
    expectedGold += ENERGY_CONFIG.waveGold;
    expect(run.waves.getPhase()).toBe(n === 15 ? "victory" : "preparation");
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
    270 +
      ENERGY_CONFIG.combatIncome.amount +
      2 * run.types.butterfly.production.amount,
  );
});

test("a player can clear waves, pause combat and buy a previewed upgrade in the browser", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const canvas = page.locator("canvas");
  const start = page.getByRole("button", { name: "Start Wave" });
  const gold = page.getByLabel("Gold balance");
  const energy = page.getByLabel("Energy balance");
  const status = page.locator('[role="status"]');
  await expect
    .poll(() =>
      canvas.evaluate((el) => {
        const scale = el.width / el.offsetWidth;
        return el.getContext("2d").getImageData(40 * scale, 160 * scale, 1, 1)
          .data[0];
      }),
    )
    .toBe(215);
  for (let row = 0; row < GAME_CONFIG.rows; row++) {
    await canvas.click({ position: { x: 90, y: 160 } });
    await canvas.click({
      position: {
        x: GAME_CONFIG.boardX + GAME_CONFIG.boardWidth / GAME_CONFIG.cols / 2,
        y:
          GAME_CONFIG.boardY +
          ((row + 0.5) * GAME_CONFIG.boardHeight) / GAME_CONFIG.rows,
      },
    });
  }
  await expect(energy).toHaveText("275");
  await page.getByText("Tower upgrades", { exact: true }).click();
  const buy = page.getByRole("button", { name: "Upgrade Attacker" });
  await expect(buy).toBeDisabled();
  await start.click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.fastForward(60000);
  await expect(status).toContainText("Paused");
  await expect(gold).toHaveText("0");
  await expect(energy).toHaveText("275");
  await page.getByRole("button", { name: "Resume" }).click();
  await page.clock.fastForward(20000);
  await expect(status).toContainText("Wave 2/3 · Preparation");
  await expect(gold).toHaveText("35");
  await expect(buy.locator("..")).toContainText("2 damage");
  await expect(buy).toHaveText("Level 2 · 15 Gold");
  await buy.click();
  await expect(gold).toHaveText("20");
  await expect(buy.locator("..")).toContainText("Attacker · Level 2");
  await start.click();
  await expect(buy).toBeDisabled();
  await page.clock.fastForward(20000);
  await expect(status).toContainText("Wave 3/3 · Preparation");
  await expect(gold).toHaveText("55");
  for (let n = 3; n <= 15; n++) {
    await expect(status).toHaveText(
      `Stage ${Math.ceil(n / 3)}/5 · Wave ${((n - 1) % 3) + 1}/3 · Preparation`,
    );
    await start.click();
    await page.clock.fastForward(120000);
  }
  await expect(status).toContainText("Run complete!");
  await expect(start).toBeDisabled();
  await expect(gold).toHaveText("695");
});
