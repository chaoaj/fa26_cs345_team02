export const ALIEN_TYPES = {
  basic: {
    name: "Basic Alien",
    sprite: "alien.gif",
    durability: 2,
    damage: 1,
    speed: 0.2,
    attackInterval: 1000,
    goldReward: 5,
    size: 45,
  },
  elite: {
    name: "Elite Alien",
    sprite: "alien.gif",
    durability: 10,
    damage: 2,
    speed: 0.15,
    attackInterval: 1000,
    goldReward: 20,
    size: 62,
  },
  runner: {
    name: "Scout",
    trait: "Rushes toward the base",
    durability: 2,
    damage: 1,
    speed: 0.38,
    attackInterval: 1000,
    goldReward: 6,
    size: 38,
  },
  armored: {
    name: "Shellback",
    trait: "Absorbs 1 damage per hit",
    armor: 1,
    durability: 6,
    damage: 2,
    speed: 0.13,
    attackInterval: 1000,
    goldReward: 9,
    size: 55,
  },
  summoner: {
    name: "Spore Carrier",
    trait: "Calls a Scout at half health",
    summon: true,
    durability: 6,
    damage: 1,
    speed: 0.15,
    attackInterval: 1000,
    goldReward: 10,
    size: 52,
  },
  bulwark: {
    name: "Bulwark",
    trait: "Absorbs 2 damage per hit",
    boss: true,
    armor: 2,
    durability: 14,
    damage: 3,
    speed: 0.13,
    attackInterval: 1000,
    goldReward: 25,
    size: 70,
  },
  driller: {
    name: "Driller",
    trait: "Strikes towers in adjacent lanes when it attacks",
    boss: true,
    splash: true,
    durability: 16,
    damage: 4,
    speed: 0.15,
    attackInterval: 1200,
    goldReward: 35,
    size: 72,
  },
  brood: {
    name: "Brood Mother",
    trait: "Calls a Scout at half health",
    boss: true,
    summon: true,
    durability: 20,
    damage: 4,
    speed: 0.12,
    attackInterval: 1000,
    goldReward: 40,
    size: 74,
  },
  rampager: {
    name: "Rampager",
    trait: "Moves 80% faster at half health",
    boss: true,
    rage: true,
    durability: 22,
    damage: 5,
    speed: 0.17,
    attackInterval: 1000,
    goldReward: 45,
    size: 76,
  },
  finalBoss: {
    name: "Hive Overlord",
    trait: "Enrages at half health and calls a Basic Alien when defeated",
    boss: true,
    rage: true,
    sprite: "alien.gif",
    durability: 30,
    damage: 10,
    speed: 0.1,
    attackInterval: 1000,
    goldReward: 100,
    size: 80,
  },
};

let nextAlienId = 1;

export function newAlien(
  type,
  lane,
  x,
  y,
  durabilityLevel = 0,
  damageLevel = 0,
  speedLevel = 0,
) {
  const base = ALIEN_TYPES[type];
  const maxHealth = base.durability + durabilityLevel;

  return {
    id: "alien-" + nextAlienId++,
    type,
    name: base.name,
    sprite: base.sprite,
    size: base.size,

    lane,
    x,
    y,

    maxHealth,
    health: maxHealth,
    damage: base.damage + damageLevel,
    speed: base.speed + speedLevel,
    attackInterval: base.attackInterval,
    attackCooldownMs: 0,
    goldReward: base.goldReward,
    slowMs: 0,
    abilityUsed: false,

    defeated: false,

    update(deltaTime) {
      if (this.defeated) return;

      const haste = base.rage && this.health <= this.maxHealth / 2 ? 1.8 : 1;
      const slowedMs = Math.min(deltaTime, this.slowMs);
      this.slowMs -= slowedMs;
      this.x -=
        this.speed * haste * ((deltaTime - slowedMs * 0.45) / (1000 / 60));
    },

    takeDamage(amount) {
      if (this.defeated || !Number.isFinite(amount) || amount <= 0) {
        return false;
      }

      this.health = Math.max(
        0,
        this.health - Math.max(1, amount - (base.armor ?? 0)),
      );

      if (this.health === 0) {
        this.defeated = true;
        return true;
      }

      return false;
    },
  };
}

export function newScaledAlien(
  type,
  lane,
  x,
  y,
  scale = { health: 1, damage: 1, speed: 1 },
) {
  const base = ALIEN_TYPES[type];
  return newAlien(
    type,
    lane,
    x,
    y,
    Math.round(base.durability * scale.health) - base.durability,
    base.damage * (scale.damage - 1),
    base.speed * (scale.speed - 1),
  );
}

export function restoreAlien(saved, blockedBy) {
  const { id, type, lane, x, y, maxHealth, health, damage, speed } = saved;
  const base = ALIEN_TYPES[type];
  const alien = newAlien(type, lane, x, y, maxHealth - base.durability);
  nextAlienId = Math.max(nextAlienId, Number(id.slice(6)) + 1);
  return Object.assign(alien, {
    id,
    health,
    damage,
    speed,
    blockedBy,
    slowMs: saved.slowMs,
    attackCooldownMs: saved.attackCooldownMs,
    abilityUsed: saved.abilityUsed,
  });
}

export function newBasicAlien(lane, x, y, ...levels) {
  return newAlien("basic", lane, x, y, ...levels);
}
