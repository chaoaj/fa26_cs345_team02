import { expect, test } from "@playwright/test";
import { ALIEN_TYPES } from "../src/aliens.js";
import { ENERGY_CONFIG } from "../src/config.js";
import { createEnergySystem } from "../src/energy.js";
import { validCheckpoint } from "../src/run-checkpoint.js";
import { createRun } from "../src/run.js";
import { PREPARATION_MS } from "../src/waves.js";

function setup() {
  const wallet = createEnergySystem(ENERGY_CONFIG);
  return { wallet, run: createRun(wallet, { random: () => 0.5 }) };
}

function clearCombat(run) {
  while (run.waves.getPhase() === "combat") {
    for (const alien of run.aliens) alien.takeDamage(alien.maxHealth + 4);
    run.update(100);
  }
  expect(run.waves.getPhase()).toBe("rewards");
}

function reachMerchant(run) {
  for (let wave = 1; wave <= 2; wave++) {
    expect(run.startWave()).toBe(true);
    clearCombat(run);
    expect(run.chooseReward(run.rewards[0])).toBe(true);
  }
}

test("the wave matches its scout report and only pays the raid bonus on clear", () => {
  const { run, wallet } = setup();
  const baseline = run.waves.getFormation();
  expect(run.chooseChallenge("flank")).toBe(true);
  const flanks = run.waves
    .getFormation()
    .filter(({ type }) => type === "runner");
  expect(flanks).toHaveLength(4);
  expect(new Set(flanks.map(({ lane }) => lane))).toEqual(new Set([0, 4]));
  expect(run.chooseChallenge("armored")).toBe(true);
  const armored = run.waves
    .getFormation()
    .filter(({ type }) => type === "armored");
  expect(armored).toHaveLength(2);
  expect(armored.every(({ lane }) => lane === 2)).toBe(true);
  expect(run.chooseChallenge("standard")).toBe(true);
  expect(run.waves.getFormation()).toEqual(baseline);
  run.chooseChallenge("flank");
  const plan = run.waves.getFormation();
  const bonus = run.waves.getChallengeBonus();
  expect(run.startWave()).toBe(true);
  expect(run.chooseChallenge("standard")).toBe(false);

  const checkpoint = JSON.parse(JSON.stringify(run.saveCheckpoint()));
  expect(validCheckpoint(checkpoint)).toBe(true);
  const restored = createRun(wallet, { checkpoint });
  expect(restored.waves.getFormation()).toEqual(plan);
  expect(restored.waves.getChallengeBonus()).toBe(bonus);
  clearCombat(restored);
  const payout =
    plan.reduce((total, { type }) => total + ALIEN_TYPES[type].goldReward, 0) +
    ENERGY_CONFIG.waveGold +
    bonus;
  expect(restored.stats.enemiesDefeated).toBe(plan.length);
  expect(wallet.getGold()).toBe(payout);
  restored.update(1000);
  expect(wallet.getGold()).toBe(payout);
  restored.chooseReward(restored.rewards[0]);
  expect(restored.waves.getChallenge()).toBe("standard");
});

test("the countdown holds at the merchant and restores the exact time left", () => {
  const { run, wallet } = setup();
  reachMerchant(run);
  run.update(90000);
  expect(run.preparationMs).toBe(PREPARATION_MS);
  run.update(4500, true);
  expect(run.openShop()).toBe(true);
  const balance = wallet.getBalance();
  run.update(60000, true);
  expect(run.preparationMs).toBe(PREPARATION_MS - 4500);
  expect(wallet.getBalance()).toBe(balance);
  const saved = JSON.parse(JSON.stringify(run.saveCheckpoint()));
  expect(validCheckpoint(saved)).toBe(true);

  const restored = createRun(wallet, { checkpoint: saved });
  expect(restored.shopping).toBe(true);
  restored.closeShop();
  restored.update(saved.preparationMs - 1, true);
  expect(restored.waves.getPhase()).toBe("preparation");
  expect(restored.preparationMs).toBe(1);
  expect(wallet.getBalance()).toBe(balance);
  restored.update(1, true);
  expect(restored.waves.getPhase()).toBe("combat");
  expect(restored.aliens).toHaveLength(1);
});

test("the merchant discount and one-time exchange survive saving and reopening", () => {
  const { run, wallet } = setup();
  reachMerchant(run);
  expect(run.openShop()).toBe(true);
  const deal = run.stock.find(({ listPrice }) => listPrice);
  expect(deal.cost).toBeLessThan(deal.listPrice);
  const saved = JSON.parse(JSON.stringify(run.saveCheckpoint()));
  expect(validCheckpoint(saved)).toBe(true);
  const restored = createRun(wallet, { checkpoint: saved });
  expect(restored.stock).toEqual(saved.stock);
  const exchange = restored.stock.find(({ kind }) => kind === "exchange");
  const gold = wallet.getGold();
  wallet.trySpend(wallet.getBalance() - exchange.cost + 1);
  expect(restored.buy(exchange)).toBe(false);
  expect(wallet.getGold()).toBe(gold);
  wallet.addEnergy(1);
  expect(restored.buy(exchange)).toBe(true);
  expect(wallet.getBalance()).toBe(0);
  expect(wallet.getGold()).toBe(gold + exchange.amount);
  expect(restored.buy(exchange)).toBe(false);
  restored.closeShop();
  expect(restored.openShop()).toBe(true);
  expect(restored.stock.some(({ kind }) => kind === "exchange")).toBe(false);
});

test("a save from before scouting defaults to manual preparation and a standard wave", () => {
  const { run, wallet } = setup();
  const saved = JSON.parse(JSON.stringify(run.saveCheckpoint()));
  delete saved.preparationMs;
  delete saved.wave.challenge;
  expect(validCheckpoint(saved)).toBe(true);
  const restored = createRun(wallet, { checkpoint: saved });
  restored.update(90000);
  expect(restored.preparationMs).toBe(PREPARATION_MS);
  expect(restored.waves.getChallenge()).toBe("standard");
  expect(restored.waves.getFormation()).toEqual(saved.wave.formation);
  expect(restored.waves.getPhase()).toBe("preparation");
});

test("a player can scout a raid and hold the countdown until leaving the report", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Settings").click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("checkbox", { name: "Timed waves" }).check();
  await button("Back").click();
  await button("New Game").click();
  const timer = page.getByRole("timer");
  await expect(timer).toContainText("Wave starts in");
  await button("Scout Wave").click();
  const report = page.getByRole("dialog", { name: "Run decisions" });
  const flank = report.getByRole("button", { name: "Flank Raid", exact: true });
  await flank.click();
  await expect(flank).toHaveAttribute("aria-pressed", "true");
  const lanes = report.getByRole("list", { name: "Incoming enemies by lane" });
  await expect(
    lanes.getByRole("listitem").first().locator("strong"),
  ).toHaveText("4");
  const held = await page.locator(".wave-clock").textContent();
  await page.clock.fastForward(60000);
  await expect(page.locator(".wave-clock")).toHaveText(held);
  await button("Back to Game").click();
  await expect(page.locator(".encounter-line")).toContainText("14 aliens");
  await page.clock.fastForward(PREPARATION_MS + 50);
  await expect(page.locator(".battle-status")).toContainText("In combat");
  await expect(button("Pause")).toBeVisible();
});
