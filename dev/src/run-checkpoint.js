import { ALIEN_TYPES, restoreAlien } from "./aliens.js";
import { GAME_CONFIG } from "./config.js";
import { newProjectile } from "./projectiles.js";
import { GEMS, PASSIVES } from "./rewards.js";
import { TOWER_TYPES, UNLOCKABLE_TOWERS, UPGRADE_COSTS } from "./towers.js";
import { waveChallenges } from "./wave-challenges.js";
import { PREPARATION_MS, TOTAL_WAVES } from "./waves.js";

const { rows, cols } = GAME_CONFIG;
const playablePhases = ["preparation", "combat", "paused", "rewards"];
const towerTypes = { ...TOWER_TYPES, ...UNLOCKABLE_TOWERS };
const passiveKeys = PASSIVES.map(({ key }) => key);
const challengeKeys = Object.keys(waveChallenges(1, rows));
const statKeys = ["wavesSurvived", "enemiesDefeated", "towersAcquired"];
const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const time = (value) => Number.isFinite(value) && value >= 0;
const listOf = (value, check) => Array.isArray(value) && value.every(check);
const laneNumber = (lane) => count(lane) && lane < rows;
const unique = (items) => new Set(items).size === items.length;
const validLevel = (level) =>
  count(level) && level > 0 && level <= UPGRADE_COSTS.length + 1;

function validWave(wave) {
  const schedule = (spawns) =>
    listOf(
      spawns,
      (spawn, index) =>
        isRecord(spawn) &&
        Object.hasOwn(ALIEN_TYPES, spawn.type) &&
        laneNumber(spawn.lane) &&
        time(spawn.atMs) &&
        (index === 0 || spawns[index - 1].atMs <= spawn.atMs),
    );
  return (
    isRecord(wave) &&
    playablePhases.includes(wave.phase) &&
    count(wave.waveNumber) &&
    wave.waveNumber >= 1 &&
    wave.waveNumber <= TOTAL_WAVES &&
    time(wave.elapsedMs) &&
    (wave.challenge === undefined || challengeKeys.includes(wave.challenge)) &&
    schedule(wave.formation) &&
    wave.formation.length > 0 &&
    schedule(wave.pending)
  );
}

function validGem(gem) {
  return (
    isRecord(gem) &&
    count(gem.id) &&
    gem.id > 0 &&
    Object.values(GEMS).some(
      (known) =>
        known.name === gem.name &&
        known.description === gem.description &&
        known.stat === gem.stat &&
        known.amount === gem.amount,
    )
  );
}

function validOffer(offer, levels, shop) {
  if (
    !isRecord(offer) ||
    typeof offer.name !== "string" ||
    typeof offer.description !== "string" ||
    typeof offer.rarity !== "string" ||
    (shop && !count(offer.cost)) ||
    (offer.listPrice !== undefined &&
      (!shop || !count(offer.listPrice) || offer.listPrice < offer.cost))
  )
    return false;
  const { kind, key } = offer;
  if (kind === "exchange")
    return shop && key === "sell-energy" && count(offer.amount);
  if (kind === "tower") return Object.hasOwn(UNLOCKABLE_TOWERS, key);
  if (kind === "upgrade")
    return Object.hasOwn(levels, key) && validLevel(offer.level);
  if (kind === "gem") return Object.hasOwn(GEMS, key);
  if (kind === "passive") return passiveKeys.includes(key);
  return (kind === "energy" || kind === "gold") && count(offer.amount);
}

export function validCheckpoint(save) {
  if (
    !isRecord(save) ||
    !validWave(save.wave) ||
    !count(save.wallet?.energy) ||
    !count(save.wallet?.gold) ||
    !isRecord(save.levels) ||
    !Object.keys(TOWER_TYPES).every((type) =>
      Object.hasOwn(save.levels, type),
    ) ||
    !Object.entries(save.levels).every(
      ([type, level]) => Object.hasOwn(towerTypes, type) && validLevel(level),
    ) ||
    !statKeys.every((key) => count(save.stats?.[key])) ||
    !time(save.fixedIncomeMs) ||
    (save.preparationMs !== undefined &&
      (!time(save.preparationMs) || save.preparationMs > PREPARATION_MS)) ||
    !listOf(save.passives, (key) => passiveKeys.includes(key)) ||
    !listOf(save.inventory, validGem) ||
    !listOf(
      save.cooldowns,
      (entry) =>
        Array.isArray(entry) &&
        Object.hasOwn(save.levels, entry[0]) &&
        time(entry[1]),
    ) ||
    !listOf(save.rewards, (offer) => validOffer(offer, save.levels, false)) ||
    (save.stock !== null &&
      !listOf(save.stock, (offer) => validOffer(offer, save.levels, true))) ||
    typeof save.shopping !== "boolean" ||
    (save.shopping &&
      (save.wave.phase !== "preparation" || save.stock === null)) ||
    (save.wave.phase === "rewards" && save.rewards.length === 0)
  )
    return false;

  const validUnit = (tower) =>
    isRecord(tower) &&
    Object.hasOwn(save.levels, tower.type) &&
    laneNumber(tower.row) &&
    count(tower.col) &&
    tower.col < cols &&
    tower.id === `tile-${tower.row}-${tower.col}` &&
    time(tower.health) &&
    tower.health > 0 &&
    time(tower.productionMs) &&
    (tower.cooldownMs === undefined || time(tower.cooldownMs)) &&
    listOf(tower.gems, validGem);
  if (!listOf(save.units, validUnit) || !unique(save.units.map(({ id }) => id)))
    return false;

  const gemIds = save.inventory
    .concat(save.units.flatMap(({ gems }) => gems))
    .map(({ id }) => id);
  if (
    !unique(gemIds) ||
    !count(save.nextGemId) ||
    save.nextGemId < 1 ||
    !gemIds.every((id) => id < save.nextGemId)
  )
    return false;

  const validAlien = (alien) =>
    isRecord(alien) &&
    typeof alien.id === "string" &&
    /^alien-[1-9]\d*$/.test(alien.id) &&
    count(Number(alien.id.slice(6)) + 1) &&
    Object.hasOwn(ALIEN_TYPES, alien.type) &&
    laneNumber(alien.lane) &&
    [alien.x, alien.y].every(Number.isFinite) &&
    [
      alien.maxHealth,
      alien.health,
      alien.damage,
      alien.speed,
      alien.slowMs,
      alien.attackCooldownMs,
    ].every(time) &&
    alien.health > 0 &&
    alien.health <= alien.maxHealth &&
    typeof alien.abilityUsed === "boolean";
  if (!listOf(save.aliens, validAlien)) return false;
  const activeIds = new Set(save.aliens.map(({ id }) => id));
  const validShot = (shot) =>
    isRecord(shot) &&
    laneNumber(shot.lane) &&
    [shot.x, shot.y, shot.prevX, shot.originX, shot.originY, shot.turnX].every(
      Number.isFinite,
    ) &&
    time(shot.damage) &&
    time(shot.speed) &&
    (shot.splash === undefined || time(shot.splash)) &&
    (shot.slowMs === undefined || time(shot.slowMs)) &&
    count(shot.remainingHits) &&
    shot.remainingHits >= 1 &&
    (shot.hitIds === null
      ? shot.remainingHits === 1
      : listOf(shot.hitIds, (id) => activeIds.has(id)));
  return (
    activeIds.size === save.aliens.length && listOf(save.projectiles, validShot)
  );
}

export function captureBattle(units, aliens, projectiles) {
  const live = new Set(aliens);
  const defenders = new Set(units);
  return {
    units: units.map(
      ({ id, row, col, type, health, productionMs, cooldownMs, gems }) => ({
        id,
        row,
        col,
        type,
        health,
        productionMs,
        cooldownMs,
        gems: gems.map((gem) => ({ ...gem })),
      }),
    ),
    aliens: aliens.map(
      ({
        id,
        type,
        lane,
        x,
        y,
        maxHealth,
        health,
        damage,
        speed,
        attackCooldownMs,
        slowMs,
        abilityUsed,
        blockedBy,
      }) => ({
        id,
        type,
        lane,
        x,
        y,
        maxHealth,
        health,
        damage,
        speed,
        attackCooldownMs,
        slowMs,
        abilityUsed,
        blockedBy: defenders.has(blockedBy) ? blockedBy.id : undefined,
      }),
    ),
    projectiles: projectiles.map(
      ({
        lane,
        x,
        y,
        prevX,
        originX,
        originY,
        turnX,
        source,
        damage,
        speed,
        splash,
        slowMs,
        remainingHits,
        hitTargets,
      }) => ({
        lane,
        x,
        y,
        prevX,
        originX,
        originY,
        turnX,
        source,
        damage,
        speed,
        splash,
        slowMs,
        remainingHits,
        hitIds: hitTargets
          ? [...hitTargets]
              .filter((alien) => live.has(alien))
              .map(({ id }) => id)
          : null,
      }),
    ),
  };
}

export function restoreBattle(checkpoint) {
  if (!checkpoint) return { units: [], aliens: [], projectiles: [] };
  const units = checkpoint.units.map((unit) => ({
    ...unit,
    gems: unit.gems.map((gem) => ({ ...gem })),
    energyProduced: 0,
    damageTaken: 0,
    shotsFired: 0,
  }));
  const unitsById = new Map(units.map((tower) => [tower.id, tower]));
  const aliens = checkpoint.aliens.map((alien) =>
    restoreAlien(alien, unitsById.get(alien.blockedBy)),
  );
  const aliensById = new Map(aliens.map((alien) => [alien.id, alien]));
  const projectiles = checkpoint.projectiles.map((shot) => {
    const projectile = newProjectile({
      ...shot,
      x: shot.originX,
      hits: shot.remainingHits,
    });
    projectile.x = shot.x;
    projectile.prevX = shot.prevX;
    if (shot.hitIds)
      projectile.hitTargets = new Set(
        shot.hitIds.map((id) => aliensById.get(id)),
      );
    return projectile;
  });
  return { units, aliens, projectiles };
}
