import { ENERGY_CONFIG } from "./config.js";

export const TOWER_TYPES = {
  worm: {
    name: "Seed Spitter",
    cost: 10,
    sprite: "seed-spitter.png",
    role: "Single target",
    rarity: "Common",
    description:
      "Steady damage in one lane. Fragile against enemies that get close.",
    durability: 2,
    projectileDamage: 1,
    projectileSpeed: 5,
    projectileFireRate: { intervalMs: 2500 },
  },

  cocoon: {
    name: "Bark Beetle",
    cost: 5,
    sprite: "bark-beetle.png",
    role: "Blocking",
    rarity: "Common",
    description: "High health holds enemies in place. Deals no damage.",
    durability: 10,
  },

  butterfly: {
    ...ENERGY_CONFIG.economyTower,
    name: "Honey Hive",
    sprite: "honey-hive.png",
    role: "Economy",
    rarity: "Common",
    description: "Bees gather honey for Energy during combat.",
    durability: 3,
  },
};

export const UNLOCKABLE_TOWERS = {
  beetle: {
    name: "Bombardier",
    role: "Area damage",
    rarity: "Rare",
    description: "Explosive shots splash across nearby lanes. Fires slowly.",
    cost: 22,
    durability: 5,
    projectileDamage: 4,
    projectileSpeed: 5,
    projectileFireRate: { intervalMs: 3600 },
    splash: 75,
  },
  spider: {
    name: "Web Weaver",
    role: "Control",
    rarity: "Rare",
    description: "Web shots slow one enemy for 2 seconds. Low direct damage.",
    cost: 16,
    durability: 4,
    projectileDamage: 1,
    projectileSpeed: 6,
    projectileFireRate: { intervalMs: 2400 },
    slowMs: 2000,
  },
  bee: {
    name: "Hive Keeper",
    role: "Support",
    rarity: "Epic",
    description:
      "Boosts nearby shooters, including adjacent lanes. Cannot attack.",
    cost: 20,
    durability: 5,
    support: 2,
  },
  mantis: {
    name: "Praying Mantis",
    role: "Single target",
    rarity: "Legendary",
    description: "Strong, quick attacks in one lane. Expensive to place.",
    cost: 30,
    durability: 6,
    projectileDamage: 7,
    projectileSpeed: 8,
    projectileFireRate: { intervalMs: 1800 },
  },
  shield: {
    name: "Shield Beetle",
    role: "Blocking",
    rarity: "Epic",
    description:
      "Absorbs the heaviest enemy hits. Uses a tile without dealing damage.",
    cost: 21,
    durability: 28,
  },
  moth: {
    name: "Luna Moth",
    role: "Economy",
    rarity: "Rare",
    description:
      "Produces large bursts of Energy during combat. Expensive and unarmed.",
    cost: 18,
    durability: 5,
    production: { intervalMs: 5000, amount: 12 },
  },
  thorn: {
    name: "Thorn Launcher",
    sprite: "thorn-launcher.png",
    role: "Piercing",
    rarity: "Rare",
    openingReward: true,
    description: "Fires a thorn through up to three enemies in one lane.",
    cost: 20,
    durability: 5,
    projectileDamage: 2,
    projectileSpeed: 8,
    projectileFireRate: { intervalMs: 3100 },
    projectileHits: 3,
  },
  lantern: {
    name: "Firefly Lantern",
    sprite: "firefly-lantern.png",
    role: "Multi-lane",
    rarity: "Epic",
    openingReward: true,
    description:
      "Sends fireflies down its lane and neighboring lanes with enemies ahead.",
    cost: 24,
    durability: 4,
    projectileDamage: 2,
    projectileSpeed: 7,
    projectileFireRate: { intervalMs: 2800 },
    laneReach: 1,
  },
  bramble: {
    name: "Bramble Guard",
    sprite: "bramble-guard.png",
    role: "Blocking",
    rarity: "Rare",
    openingReward: true,
    description:
      "Holds the lane and deals thorn damage to enemies that hit it.",
    cost: 17,
    durability: 18,
    thorns: 2,
  },
};

export function canShootLane(tower, from, to) {
  return (
    Boolean(tower.projectileFireRate) &&
    Math.abs(from - to) <= (tower.laneReach ?? 0)
  );
}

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
  if (type === "butterfly") {
    const tower = newBasicEconomy(upgrades);
    tower.production.amount += 5 * upgrades;
    return tower;
  }
  const base = UNLOCKABLE_TOWERS[type];
  const tower = {
    ...base,
    durability: base.durability + upgrades * (type === "shield" ? 6 : 2),
  };
  if (base.projectileFireRate) {
    tower.projectileDamage += upgrades;
    tower.projectileFireRate = {
      intervalMs:
        base.projectileFireRate.intervalMs - upgrades * FIRE_INTERVAL_STEP_MS,
    };
  }
  if (base.production)
    tower.production = {
      ...base.production,
      amount: base.production.amount + 5 * upgrades,
    };
  if (base.support) tower.support += upgrades;
  if (base.slowMs) tower.slowMs += 500 * upgrades;
  if (base.thorns) tower.thorns += upgrades;
  return tower;
}
