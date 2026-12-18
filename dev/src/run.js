import { ENERGY_CONFIG, GAME_CONFIG } from "./config.js";
import { createBattlefieldLayout } from "./battlefield-layout.js";
import { ALIEN_TYPES, newScaledAlien } from "./aliens.js";
import { tickAttackers, updateProjectiles } from "./projectiles.js";
import { captureBattle, restoreBattle } from "./run-checkpoint.js";
import {
  TOWER_TYPES,
  UNLOCKABLE_TOWERS,
  UPGRADE_COSTS,
  towerAtLevel,
} from "./towers.js";
import {
  createWaveSystem,
  PREPARATION_MS,
  stageScaling,
  WAVES_PER_STAGE,
} from "./waves.js";
import { createOffers, GEMS } from "./rewards.js";

// One run owns the board, currencies and wave clock for the lifetime of a game.
export function createRun(energy, { random = Math.random, checkpoint } = {}) {
  const battlefield = createBattlefieldLayout();
  const units = battlefield.placedUnits;
  const {
    units: restoredUnits,
    aliens,
    projectiles,
  } = restoreBattle(checkpoint);
  units.push(...restoredUnits);
  const levels = checkpoint
    ? { ...checkpoint.levels }
    : Object.fromEntries(Object.keys(TOWER_TYPES).map((type) => [type, 1]));
  const types = checkpoint
    ? Object.fromEntries(
        Object.entries(levels).map(([type, level]) => [
          type,
          towerAtLevel(type, level),
        ]),
      )
    : { ...TOWER_TYPES };
  const inventory = checkpoint?.inventory.map((gem) => ({ ...gem })) ?? [];
  const placementCooldowns = new Map(checkpoint?.cooldowns);
  const passives = new Set(checkpoint?.passives);
  const stats = checkpoint
    ? { ...checkpoint.stats }
    : {
        wavesSurvived: 0,
        enemiesDefeated: 0,
        towersAcquired: Object.keys(types).length,
      };
  let rewards = checkpoint?.rewards.map((offer) => ({ ...offer })) ?? [];
  let stock = checkpoint?.stock?.map((offer) => ({ ...offer })) ?? null;
  let shopping = checkpoint?.shopping ?? false;
  let nextGemId = checkpoint?.nextGemId ?? 1;
  const { boardX, boardY, boardWidth, boardHeight, cols, rows } = GAME_CONFIG;
  const waves = createWaveSystem({
    laneCount: rows,
    random,
    checkpoint: checkpoint?.wave,
  });
  const tileWidth = boardWidth / cols;
  const tileHeight = boardHeight / rows;
  const rightEdge = boardX + boardWidth;
  let fixedIncomeMs = checkpoint?.fixedIncomeMs ?? 0;
  let preparationMs = checkpoint?.preparationMs ?? PREPARATION_MS;
  if (checkpoint) {
    energy.restoreRun(
      checkpoint.wallet,
      units.map(({ id, type }) => ({
        id,
        name: types[type].name,
        cost: types[type].cost,
      })),
    );
  }

  function positionOf({ row, col }) {
    return {
      x: boardX + (col + 0.5) * tileWidth,
      y: boardY + (row + 0.5) * tileHeight,
    };
  }

  function canBuild() {
    return (
      !shopping &&
      (waves.getPhase() === "preparation" || waves.getPhase() === "combat")
    );
  }

  function canPlace(type, row, col) {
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
    return (
      energy.canAfford(types[type].cost) &&
      placementReady(type) &&
      !units.some((tower) => tower.row === row && tower.col === col)
    );
  }

  function place(type, row, col) {
    if (!canPlace(type, row, col)) return false;
    const { name, cost, durability } = types[type];
    const id = "tile-" + row + "-" + col;
    // The combat clock below handles live production. The standalone Energy
    // lab uses the wallet's click-to-collect prototype instead.
    if (!energy.placeTower(id, { name, cost })) return false;
    placementCooldowns.set(type, GAME_CONFIG.placementCooldownMs);
    units.push({
      id,
      row,
      col,
      type,
      health: durability,
      productionMs: 0,
      energyProduced: 0,
      damageTaken: 0,
      shotsFired: 0,
      gems: [],
    });
    return true;
  }

  function placementReady(type) {
    return !placementCooldowns.has(type);
  }

  function advancePlacementCooldowns(deltaMs) {
    for (const [type, remaining] of placementCooldowns) {
      if (remaining <= deltaMs) placementCooldowns.delete(type);
      else placementCooldowns.set(type, remaining - deltaMs);
    }
  }

  function remove(tower) {
    units.splice(units.indexOf(tower), 1);
    inventory.push(...tower.gems.splice(0));
    energy.removeTower(tower.id);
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
      shopping ||
      waves.getPhase() !== "preparation" ||
      !offer ||
      offer.level !== targetLevel ||
      !energy.trySpendGold(offer.cost)
    )
      return false;
    applyUpgrade(type, offer);
    return true;
  }

  function applyUpgrade(type, offer) {
    const extraHealth = offer.stats.durability - types[type].durability;
    levels[type] = offer.level;
    types[type] = offer.stats;
    for (const unit of units) {
      if (unit.type !== type) continue;
      unit.health += extraHealth;
      if (unit.cooldownMs !== undefined) {
        unit.cooldownMs = Math.min(
          unit.cooldownMs,
          offer.stats.projectileFireRate?.intervalMs ?? unit.cooldownMs,
        );
      }
    }
  }

  function equip(tower, gemId) {
    if (
      !canBuild() ||
      waves.getPhase() !== "preparation" ||
      !units.includes(tower) ||
      tower.gems.length >= levels[tower.type]
    )
      return false;
    const index = inventory.findIndex((gem) => gem.id === gemId);
    if (index < 0) return false;
    const gem = inventory[index];
    const type = types[tower.type];
    if (gem.stat === "income" ? !type.production : !type.projectileFireRate)
      return false;
    tower.gems.push(inventory.splice(index, 1)[0]);
    return true;
  }

  function unequip(tower, gemId) {
    if (
      !canBuild() ||
      waves.getPhase() !== "preparation" ||
      !units.includes(tower)
    )
      return false;
    const index = tower.gems.findIndex((gem) => gem.id === gemId);
    if (index < 0) return false;
    inventory.push(tower.gems.splice(index, 1)[0]);
    return true;
  }

  function gemEffect(tower, stat) {
    return tower.gems.reduce(
      (total, gem) => total + (gem.stat === stat ? gem.amount : 0),
      0,
    );
  }

  function attackStats(tower) {
    const type = types[tower.type];
    if (!type.projectileFireRate) return type;
    let support = 0;
    for (const ally of units) {
      if (
        Math.abs(ally.row - tower.row) <= 1 &&
        Math.abs(ally.col - tower.col) <= 1
      )
        support = Math.max(support, types[ally.type].support ?? 0);
    }
    const bonus = passives.has("shot") ? 1 : 0;
    return {
      ...type,
      projectileDamage:
        type.projectileDamage + bonus + support + gemEffect(tower, "damage"),
      projectileFireRate: {
        intervalMs:
          type.projectileFireRate.intervalMs * (1 - gemEffect(tower, "haste")),
      },
      slowMs: (type.slowMs ?? 0) + gemEffect(tower, "slowMs"),
    };
  }

  function offerOptions(shop = false) {
    return createOffers({
      types,
      upgradeOffer,
      passives,
      wave: waves.getWaveNumber(),
      random,
      gold: energy.getGold(),
      shop,
    });
  }

  function eligible(offer) {
    if (offer.kind === "upgrade")
      return upgradeOffer(offer.key)?.level === offer.level;
    if (offer.kind === "tower") return !Object.hasOwn(types, offer.key);
    return true;
  }

  function grant(offer) {
    const { key, kind } = offer;
    if (kind === "tower") {
      types[key] = towerAtLevel(key, 1);
      levels[key] = 1;
      stats.towersAcquired++;
    } else if (kind === "gem")
      inventory.push({ id: nextGemId++, ...GEMS[key] });
    else if (kind === "upgrade") applyUpgrade(key, upgradeOffer(key));
    else if (kind === "passive") passives.add(key);
    else if (kind === "energy") energy.addEnergy(offer.amount);
    else if (kind === "gold" || kind === "exchange")
      energy.addGold(offer.amount);
  }

  function chooseReward(offer) {
    if (
      waves.getPhase() !== "rewards" ||
      !rewards.includes(offer) ||
      !eligible(offer)
    )
      return false;
    rewards = [];
    grant(offer);
    waves.advanceAfterReward();
    preparationMs = PREPARATION_MS;
    return true;
  }

  function openShop() {
    if (
      waves.getPhase() !== "preparation" ||
      waves.getWave() !== WAVES_PER_STAGE
    )
      return false;
    // Stock persists when leaving and reopening within this preparation.
    stock ??= offerOptions(true);
    shopping = true;
    return true;
  }

  function buy(offer) {
    const index = stock?.indexOf(offer) ?? -1;
    if (!shopping || index < 0 || !canBuy(offer)) return false;
    stock.splice(index, 1);
    const paid =
      offer.kind === "exchange"
        ? energy.trySpend(offer.cost)
        : energy.trySpendGold(offer.cost);
    if (!paid) {
      stock.splice(index, 0, offer);
      return false;
    }
    grant(offer);
    return true;
  }

  function canBuy(offer) {
    if (offer.kind === "exchange") return energy.canAfford(offer.cost);
    if (!eligible(offer) || energy.getGold() < offer.cost) return false;
    if (offer.kind !== "tower") return true;
    const unowned = Object.keys(UNLOCKABLE_TOWERS).filter(
      (type) => !Object.hasOwn(types, type),
    );
    return unowned.length > 4 - Math.floor((waves.getWaveNumber() - 1) / 3);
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
    if (shopping || !waves.startWave()) return false;
    stock = null;
    spawnDue(0);
    return true;
  }

  function damageTower(tower, amount) {
    tower.health -= amount;
    tower.damageTaken += amount;
    if (tower.health <= 0) remove(tower);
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
    alien.blockedBy = target;
    if (!target) return;
    alien.x = Math.min(previousX, positionOf(target).x + tileWidth / 2);
    alien.attackCooldownMs -= deltaMs;
    if (alien.attackCooldownMs <= 0) {
      alien.attackCooldownMs += alien.attackInterval;
      damageTower(target, alien.damage);
      const thorns = types[target.type].thorns;
      if (thorns) alien.takeDamage(thorns);
      if (ALIEN_TYPES[alien.type].splash) {
        for (const neighbor of [...units]) {
          if (
            Math.abs(neighbor.row - target.row) === 1 &&
            neighbor.col === target.col
          )
            damageTower(neighbor, alien.damage / 2);
        }
      }
    }
  }

  function grantIncome(deltaMs) {
    const fixed = ENERGY_CONFIG.combatIncome;
    fixedIncomeMs += deltaMs;
    let amount =
      Math.floor(fixedIncomeMs / fixed.intervalMs) *
      (fixed.amount + (passives.has("income") ? 2 : 0));
    fixedIncomeMs %= fixed.intervalMs;
    for (const unit of units) {
      const production = types[unit.type].production;
      if (!production) continue;
      unit.productionMs += deltaMs;
      const produced =
        Math.floor(unit.productionMs / production.intervalMs) *
        (production.amount + gemEffect(unit, "income"));
      unit.energyProduced += produced;
      amount += produced;
      unit.productionMs %= production.intervalMs;
    }
    if (amount) energy.addEnergy(amount);
  }

  function step(deltaMs) {
    spawnDue(deltaMs);
    for (const alien of aliens) {
      if (alien.defeated) continue;
      advanceAlien(alien, deltaMs);
      if (!alien.defeated && alien.x <= boardX) {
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
        towerStats: attackStats,
      }),
    );
    updateProjectiles(projectiles, aliens, deltaMs, rightEdge);
    for (let i = aliens.length - 1; i >= 0; i--) {
      const alien = aliens[i];
      if (
        ALIEN_TYPES[alien.type].summon &&
        !alien.abilityUsed &&
        alien.health <= alien.maxHealth / 2
      ) {
        alien.abilityUsed = true;
        waves.queueSummon(alien.lane, "runner");
      }
      if (!alien.defeated) continue;
      aliens.splice(i, 1);
      if (alien.type === "finalBoss") waves.queueSummon(alien.lane);
      stats.enemiesDefeated++;
      energy.addGold(alien.goldReward + (passives.has("bounty") ? 2 : 0));
    }
    grantIncome(deltaMs);
    if (waves.endWave(aliens)) {
      projectiles.length = 0;
      stats.wavesSurvived++;
      for (const unit of units) unit.health = types[unit.type].durability;
      energy.addGold(ENERGY_CONFIG.waveGold + waves.getChallengeBonus());
      if (waves.getPhase() === "rewards") rewards = offerOptions();
    }
  }

  function update(deltaMs, timedWaves = false) {
    // Small steps keep projectile hits and contact damage consistent on slow
    // frames. Stop immediately if this frame reaches preparation or an ending.
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
    if (waves.getPhase() === "preparation" && !shopping) {
      const ready = timedWaves ? Math.min(preparationMs, deltaMs) : deltaMs;
      advancePlacementCooldowns(ready);
      if (!timedWaves) return;
      preparationMs -= ready;
      deltaMs -= ready;
      if (preparationMs === 0) startWave();
    }
    while (deltaMs > 0 && waves.getPhase() === "combat") {
      const stepMs = Math.min(deltaMs, 50);
      advancePlacementCooldowns(stepMs);
      step(stepMs);
      deltaMs -= stepMs;
    }
  }

  function saveCheckpoint() {
    return {
      wave: waves.checkpoint(),
      wallet: { energy: energy.getBalance(), gold: energy.getGold() },
      levels: { ...levels },
      inventory: inventory.map((gem) => ({ ...gem })),
      cooldowns: [...placementCooldowns],
      passives: [...passives],
      stats: { ...stats },
      rewards: rewards.map((offer) => ({ ...offer })),
      stock: stock?.map((offer) => ({ ...offer })) ?? null,
      shopping,
      nextGemId,
      fixedIncomeMs,
      preparationMs,
      ...captureBattle(units, aliens, projectiles),
    };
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
    canPlace,
    placementReady,
    place,
    sell,
    upgradeOffer,
    upgrade,
    inventory,
    passives,
    stats,
    equip,
    unequip,
    chooseReward,
    get rewards() {
      return rewards;
    },
    get shopping() {
      return shopping;
    },
    get stock() {
      return stock ?? [];
    },
    get preparationMs() {
      return preparationMs;
    },
    chooseChallenge: (key) => !shopping && waves.chooseChallenge(key),
    canBuy,
    openShop,
    closeShop() {
      shopping = false;
    },
    buy,
    startWave,
    update,
    saveCheckpoint,
  };
}
