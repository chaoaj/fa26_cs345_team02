import { test, expect } from "@playwright/test";
import { ENERGY_CONFIG, GAME_CONFIG } from "../src/config.js";
import { createEnergySystem } from "../src/energy.js";
import { GEMS } from "../src/rewards.js";
import { createRun } from "../src/run.js";
import { enemiesForWave } from "../src/waves.js";

function startRun() {
  let seed = 12;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const wallet = createEnergySystem(ENERGY_CONFIG);
  return { run: createRun(wallet, { random }), wallet };
}

function clearWave(run) {
  expect(run.startWave()).toBe(true);
  while (run.waves.getPhase() === "combat") {
    for (const alien of run.aliens) alien.takeDamage(alien.maxHealth + 2);
    run.update(100);
  }
}

test("merchant purchases and boss rewards preserve eligible unlocks", () => {
  const { run, wallet } = startRun();
  const bosses = [];
  for (let wave = 1; wave <= 15; wave++) {
    const preview = run.waves.getFormation();
    const prepGold = wallet.getGold();
    expect(run.openShop()).toBe(wave % 3 === 0);
    if (run.shopping) {
      const affordable = run.stock.find(run.canBuy);
      expect(affordable).toBeDefined();
      expect(run.startWave()).toBe(false);
      const prepEnergy = wallet.getBalance();
      run.update(60000);
      expect(wallet.getBalance()).toBe(prepEnergy);
      expect(run.buy(affordable)).toBe(true);
      expect(run.buy(affordable)).toBe(false);
      expect(wallet.getGold()).toBe(prepGold - affordable.cost);
      expect(wallet.getBalance()).toBe(prepEnergy + affordable.amount);
      run.closeShop();
      expect(run.openShop()).toBe(true);
      expect(run.stock).not.toContain(affordable);
      run.closeShop();
    }
    expect(run.waves.getFormation()).toEqual(preview);
    clearWave(run);
    if (wave === 15) {
      expect(run.waves.getPhase()).toBe("victory");
      expect(run.rewards).toHaveLength(0);
      break;
    }
    expect(run.rewards).toHaveLength(3);
    expect(new Set(run.rewards.map(({ key, kind }) => kind + key)).size).toBe(
      3,
    );
    expect(
      run.rewards
        .filter(({ kind }) => kind === "tower")
        .every(({ key }) => !run.types[key]),
    ).toBe(true);
    const reward =
      run.rewards.find(({ kind }) => kind === "tower") ?? run.rewards[0];
    if (wave % 3 === 0) {
      expect(reward.kind).toBe("tower");
      expect(["Rare", "Epic", "Legendary"]).toContain(reward.rarity);
      bosses.push(reward.key);
    }
    expect(run.chooseReward(reward)).toBe(true);
    if (reward.kind === "tower") expect(run.types[reward.key]).toBeDefined();
    expect(run.chooseReward(reward)).toBe(false);
  }
  expect(new Set(bosses).size).toBe(4);
});

test("gem identity survives removal, sale, and destruction without duplication", () => {
  const { run, wallet } = startRun();
  wallet.addGold(100);
  expect(run.place("worm", 0, 0)).toBe(true);
  expect(run.place("worm", 1, 9)).toBe(false);
  run.update(GAME_CONFIG.placementCooldownMs);
  expect(run.place("worm", 1, 9)).toBe(true);
  const [defender, exposed] = run.battlefield.placedUnits;
  const ruby = { ...GEMS.ruby, id: 100 };
  const amber = { ...GEMS.amber, id: 101 };
  run.inventory.push(ruby, amber);
  expect(run.equip(defender, ruby.id)).toBe(true);
  expect(run.equip(defender, amber.id)).toBe(false);
  expect(run.equip(exposed, ruby.id)).toBe(false);
  expect(run.upgrade("worm", 2)).toBe(true);
  expect(run.equip(defender, amber.id)).toBe(true);
  expect(run.unequip(defender, amber.id)).toBe(true);
  expect(run.inventory[0]).toBe(amber);
  expect(run.equip(defender, amber.id)).toBe(true);
  const before = wallet.getBalance();
  expect(run.sell(defender)).toBe(true);
  expect(run.sell(defender)).toBe(false);
  expect(wallet.getBalance()).toBe(
    before + Math.floor(run.types.worm.cost / 2),
  );
  expect(run.inventory[0]).toBe(ruby);
  expect(run.inventory[1]).toBe(amber);
  expect(run.equip(exposed, ruby.id)).toBe(true);
  run.startWave();
  while (!run.aliens.some(({ lane }) => lane === 1)) run.update(100);
  const alien = run.aliens.find(({ lane }) => lane === 1);
  alien.x = GAME_CONFIG.boardX + GAME_CONFIG.boardWidth;
  exposed.health = 1;
  run.update(50);
  expect(run.battlefield.placedUnits).toHaveLength(0);
  expect(run.inventory).toHaveLength(2);
  expect(run.inventory.find(({ id }) => id === ruby.id)).toBe(ruby);
});

test("formation varies while opening lanes and final bosses stay playable", () => {
  const first = enemiesForWave(1, 5, () => 0);
  const second = enemiesForWave(1, 5, () => 0.99);
  expect(first).not.toEqual(second);
  expect(new Set(first.slice(0, 5).map(({ lane }) => lane)).size).toBe(5);
  expect(
    enemiesForWave(15, 5).filter(({ type }) => type === "finalBoss"),
  ).toHaveLength(5);
});
