import { ALIEN_TYPES } from "./aliens.js";

export function describeTower(tower) {
  const stats = [tower.durability + " HP"];
  if (tower.projectileDamage) {
    stats.push(
      tower.projectileDamage + " damage",
      (tower.laneReach ? "volley every " : "one shot every ") +
        tower.projectileFireRate.intervalMs / 1000 +
        "s",
    );
  }
  if (tower.production)
    stats.push(
      "+" +
        tower.production.amount +
        " Energy every " +
        tower.production.intervalMs / 1000 +
        "s",
    );
  if (tower.support)
    stats.push("+" + tower.support + " damage to nearby shooters");
  if (tower.slowMs) stats.push(tower.slowMs / 1000 + "s slow");
  if (tower.projectileHits) stats.push("pierces up to " + tower.projectileHits);
  if (tower.laneReach) stats.push("covers neighboring lanes");
  if (tower.thorns) stats.push(tower.thorns + " damage when struck");
  return stats.join(" · ");
}

export function describeWave(formation) {
  const counts = new Map();
  for (const { type } of formation)
    counts.set(type, (counts.get(type) ?? 0) + 1);
  return [...counts].map(([type, count]) => {
    const { name, trait } = ALIEN_TYPES[type];
    return count + " × " + name + (trait ? " — " + trait : "");
  });
}
