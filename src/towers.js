// The three basic roles from basictowers, with the artwork from battlefieldlayout.
import { ENERGY_CONFIG } from "./config.js";

export const TOWER_TYPES = {
  worm: {
    name: "Attacker",
    cost: 10,
    sprite: "worm.gif",
    durability: 2,
    projectileDamage: 1,
    projectileSpeed: 5,
    projectileFireRate: { intervalMs: 2500 },
  },

  cocoon: {
    name: "Blocker",
    cost: 5,
    sprite: "cocoon.png",
    durability: 10,
  },

  butterfly: {
    ...ENERGY_CONFIG.economyTower,
    sprite: "butterfly.gif",
    durability: 3,
  },
};

// Placeholder balance values: each fire-rate upgrade level shortens the delay
// between shots by this much, but never below the floor.
const FIRE_INTERVAL_STEP_MS = 250;
const MIN_FIRE_INTERVAL_MS = 250;

// Existing constructor names are retained for teammates adding combat later.
export function newBasicAttacker(
  durabilityLevel = 0,
  damageLevel = 0,
  speedLevel = 0,
  fireRateLevel = 0,
) {
  const base = TOWER_TYPES.worm;
  return {
    ...base,
    durability: base.durability + durabilityLevel,
    projectileDamage: base.projectileDamage + damageLevel,
    projectileSpeed: base.projectileSpeed + speedLevel,
    projectileFireRate: {
      ...base.projectileFireRate,
      intervalMs: Math.max(
        MIN_FIRE_INTERVAL_MS,
        base.projectileFireRate.intervalMs -
          fireRateLevel * FIRE_INTERVAL_STEP_MS,
      ),
    },
  };
}

export function newBasicBlocker(durabilityLevel = 0) {
  return {
    ...TOWER_TYPES.cocoon,
    durability: TOWER_TYPES.cocoon.durability + durabilityLevel,
  };
}

export function newBasicEconomy(durabilityLevel = 0) {
  return {
    ...TOWER_TYPES.butterfly,
    production: { ...TOWER_TYPES.butterfly.production },
    durability: TOWER_TYPES.butterfly.durability + durabilityLevel,
  };
}

// The first purchase raises a type to level 2, the second to level 3.
export const UPGRADE_COSTS = [15, 30];

export function towerAtLevel(type, level) {
  const upgrades = level - 1;
  if (type === "worm") return newBasicAttacker(upgrades, upgrades, 0, upgrades);
  if (type === "cocoon") return newBasicBlocker(4 * upgrades);
  const tower = newBasicEconomy(upgrades);
  tower.production.amount += 5 * upgrades;
  return tower;
}
