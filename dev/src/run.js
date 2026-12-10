import { ENERGY_CONFIG, GAME_CONFIG } from "./config.js";
import { createBattlefieldLayout } from "./battlefield-layout.js";
import { newScaledAlien } from "./aliens.js";
import { tickAttackers, updateProjectiles } from "./projectiles.js";
import { TOWER_TYPES, UPGRADE_COSTS, towerAtLevel } from "./towers.js";
import { createWaveSystem, stageScaling } from "./waves.js";

// One run owns the board, currencies and wave clock for the lifetime of a game.
export function createRun(energy) {
  const battlefield = createBattlefieldLayout();
  const units = battlefield.placedUnits;
  const aliens = [];
  const projectiles = [];
  const waves = createWaveSystem();
  const types = { ...TOWER_TYPES };
  const levels = { worm: 1, cocoon: 1, butterfly: 1 };
  const { boardX, boardY, boardWidth, boardHeight, cols, rows } = GAME_CONFIG;
  const tileWidth = boardWidth / cols;
  const tileHeight = boardHeight / rows;
  const rightEdge = boardX + boardWidth;
  let fixedIncomeMs = 0;

  function positionOf({ row, col }) {
    return {
      x: boardX + (col + 0.5) * tileWidth,
      y: boardY + (row + 0.5) * tileHeight,
    };
  }

  function canBuild() {
    return waves.getPhase() === "preparation" || waves.getPhase() === "combat";
  }

  function place(type, row, col) {
    if (!canBuild() || !Object.hasOwn(types, type)) return false;
    if (
      !Number.isInteger(row) ||
      row < 0 ||
      row >= rows ||
      !Number.isInteger(col) ||
      col < 0 ||
      col >= cols
    )
      return false;
    const { name, cost, durability } = types[type];
    const id = "tile-" + row + "-" + col;
    // The combat clock below handles live production. The standalone Energy
    // lab uses the wallet's click-to-collect prototype instead.
    if (!energy.placeTower(id, { name, cost })) return false;
    units.push({ id, row, col, type, health: durability, productionMs: 0 });
    return true;
  }

  function remove(tower) {
    energy.removeTower(tower.id);
    units.splice(units.indexOf(tower), 1);
  }

  function sell(tower) {
    if (!canBuild() || !units.includes(tower)) return false;
    remove(tower);
    energy.addEnergy(Math.floor(types[tower.type].cost / 2));
    return true;
  }

  function upgradeOffer(type) {
    const level = levels[type];
    const cost = UPGRADE_COSTS[level - 1];
    if (cost === undefined) return null;
    return { level: level + 1, cost, stats: towerAtLevel(type, level + 1) };
  }

  function upgrade(type, targetLevel) {
    const offer = upgradeOffer(type);
    if (
      waves.getPhase() !== "preparation" ||
      !offer ||
      offer.level !== targetLevel ||
      !energy.trySpendGold(offer.cost)
    )
      return false;
    const extraHealth = offer.stats.durability - types[type].durability;
    levels[type] = offer.level;
    types[type] = offer.stats;
    for (const unit of units) {
      if (unit.type !== type) continue;
      unit.health += extraHealth;
      if (unit.cooldownMs !== undefined) {
        unit.cooldownMs = Math.min(
          unit.cooldownMs,
          offer.stats.projectileFireRate.intervalMs,
        );
      }
    }
    return true;
  }

  function spawnDue(deltaMs) {
    const scale = stageScaling(waves.getStage());
    for (const { type, lane } of waves.takeSpawns(deltaMs)) {
      const x = rightEdge + (type === "basic" ? 35 : 105);
      const y = positionOf({ row: lane, col: 0 }).y;
      aliens.push(newScaledAlien(type, lane, x, y, scale));
    }
  }

  function startWave() {
    if (!waves.startWave(rows)) return false;
    spawnDue(0);
    return true;
  }

  // As on the blocking branch, aliens attack the first tower in their lane.
  // Test the whole movement step so a slow frame cannot skip a blocker.
  function advanceAlien(alien, deltaMs) {
    const previousX = alien.x;
    alien.update(deltaMs);
    let target;
    for (const unit of units) {
      if (unit.row !== alien.lane) continue;
      const x = positionOf(unit).x;
      if (x > previousX || alien.x > x + tileWidth / 2) continue;
      if (!target || unit.col > target.col) target = unit;
    }
    if (!target) return;
    alien.x = Math.min(previousX, positionOf(target).x + tileWidth / 2);
    alien.attackCooldownMs -= deltaMs;
    if (alien.attackCooldownMs <= 0) {
      target.health -= alien.damage;
      alien.attackCooldownMs += alien.attackInterval;
      if (target.health <= 0) remove(target);
    }
  }

  function grantIncome(deltaMs) {
    const fixed = ENERGY_CONFIG.combatIncome;
    fixedIncomeMs += deltaMs;
    let amount = Math.floor(fixedIncomeMs / fixed.intervalMs) * fixed.amount;
    fixedIncomeMs %= fixed.intervalMs;
    for (const unit of units) {
      const production = types[unit.type].production;
      if (!production) continue;
      unit.productionMs += deltaMs;
      amount +=
        Math.floor(unit.productionMs / production.intervalMs) *
        production.amount;
      unit.productionMs %= production.intervalMs;
    }
    if (amount) energy.addEnergy(amount);
  }

  function step(deltaMs) {
    spawnDue(deltaMs);
    for (const alien of aliens) {
      if (alien.defeated) continue;
      advanceAlien(alien, deltaMs);
      if (alien.x <= boardX) {
        alien.x = boardX;
        waves.lose();
        return;
      }
    }
    projectiles.push(
      ...tickAttackers({
        units,
        towerTypes: types,
        aliens,
        deltaTime: deltaMs,
        positionOf,
        rightEdge,
      }),
    );
    updateProjectiles(projectiles, aliens, deltaMs, rightEdge);
    for (let i = aliens.length - 1; i >= 0; i--) {
      const alien = aliens[i];
      if (!alien.defeated) continue;
      aliens.splice(i, 1);
      if (alien.type === "finalBoss") waves.queueSummon(alien.lane);
      energy.addGold(alien.goldReward);
    }
    grantIncome(deltaMs);
    if (waves.endWave(aliens)) {
      projectiles.length = 0;
      for (const unit of units) unit.health = types[unit.type].durability;
      energy.addGold(ENERGY_CONFIG.waveGold);
    }
  }

  function update(deltaMs) {
    // Small steps keep projectile hits and contact damage consistent on slow
    // frames. Stop immediately if this frame reaches preparation or an ending.
    if (!Number.isFinite(deltaMs)) return;
    while (deltaMs > 0 && waves.getPhase() === "combat") {
      const stepMs = Math.min(deltaMs, 50);
      step(stepMs);
      deltaMs -= stepMs;
    }
  }

  return {
    battlefield,
    aliens,
    projectiles,
    waves,
    types,
    levels,
    positionOf,
    canBuild,
    place,
    sell,
    upgradeOffer,
    upgrade,
    startWave,
    update,
  };
}