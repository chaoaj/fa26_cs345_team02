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
  finalBoss: {
    name: "Boss Alien",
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

    defeated: false,

    update(deltaTime) {
      if (this.defeated) return;

      this.x -= this.speed * (deltaTime / (1000 / 60));
    },

    takeDamage(amount) {
      if (this.defeated || !Number.isFinite(amount) || amount <= 0) {
        return false;
      }

      this.health = Math.max(0, this.health - amount);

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

export function newBasicAlien(lane, x, y, ...levels) {
  return newAlien("basic", lane, x, y, ...levels);
}