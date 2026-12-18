import { canShootLane } from "./towers.js";

const FRAME_MS = 1000 / 60;
const HIT_RADIUS = 22;

export function newProjectile({
  lane,
  x,
  y,
  originY = y,
  turnX = x,
  source,
  damage,
  speed,
  splash,
  slowMs,
  hits = 1,
}) {
  return {
    lane,
    x,
    y,
    prevX: x,
    originX: x,
    originY,
    turnX,
    source,
    damage,
    speed,
    splash,
    slowMs,
    remainingHits: hits,
    hitTargets: hits > 1 ? new Set() : null,
    spent: false,

    update(deltaTime) {
      this.prevX = this.x;
      this.x += this.speed * (deltaTime / FRAME_MS);
    },
  };
}

// Counts every attacker's cooldown down and returns the projectiles fired this
// frame. `units` are the entries in battlefield.placedUnits; the cooldown is
// stored on each entry as `cooldownMs`, so selling a tower removes its timer.

export function tickAttackers({
  units,
  towerTypes,
  aliens,
  deltaTime,
  positionOf,
  rightEdge,
  towerStats = (unit) => towerTypes[unit.type],
}) {
  const fired = [];
  for (const unit of units) {
    const type = towerStats(unit);
    const intervalMs = type?.projectileFireRate?.intervalMs;
    if (!intervalMs) continue; // not an attacker

    // First tick after placement starts a full cycle.
    unit.cooldownMs = Math.max(0, (unit.cooldownMs ?? intervalMs) - deltaTime);
    if (unit.cooldownMs > 0) continue;

    const { x, y } = positionOf(unit);
    const targets = new Map();
    for (const alien of aliens) {
      if (
        alien.defeated ||
        alien.x <= x ||
        alien.x > rightEdge ||
        !canShootLane(type, unit.row, alien.lane)
      )
        continue;
      const front = targets.get(alien.lane);
      if (!front || alien.x < front.x) targets.set(alien.lane, alien);
    }
    if (!targets.size) continue;

    for (const [lane, target] of targets) {
      fired.push(
        newProjectile({
          lane,
          x,
          y: lane === unit.row ? y : target.y,
          originY: y,
          turnX: Math.max(x + 1, target.x - HIT_RADIUS),
          source: unit.type,
          damage: type.projectileDamage,
          speed: type.projectileSpeed,
          splash: type.splash,
          slowMs: type.slowMs,
          hits: type.projectileHits,
        }),
      );
    }
    unit.shotsFired = (unit.shotsFired ?? 0) + 1;
    unit.cooldownMs = intervalMs;
  }
  return fired;
}

function firstTarget(projectile, aliens) {
  let target;
  for (const alien of aliens) {
    if (
      alien.defeated ||
      alien.lane !== projectile.lane ||
      projectile.hitTargets?.has(alien) ||
      alien.x - HIT_RADIUS > projectile.x ||
      alien.x + HIT_RADIUS < projectile.prevX
    )
      continue;
    if (!target || alien.x < target.x) target = alien;
  }
  return target;
}

// Resolve hits front to back across the full movement step.
export function updateProjectiles(projectiles, aliens, deltaTime, rightEdge) {
  for (const projectile of projectiles) {
    projectile.update(deltaTime);

    for (
      let target = firstTarget(projectile, aliens);
      target;
      target = firstTarget(projectile, aliens)
    ) {
      target.takeDamage(projectile.damage);
      target.slowMs = Math.max(target.slowMs, projectile.slowMs ?? 0);
      if (projectile.splash) {
        for (const alien of aliens) {
          if (
            alien === target ||
            alien.defeated ||
            Math.abs(alien.lane - target.lane) > 1
          )
            continue;
          if (Math.abs(alien.x - target.x) <= projectile.splash)
            alien.takeDamage(projectile.damage);
        }
      }
      projectile.remainingHits--;
      if (projectile.remainingHits === 0) {
        projectile.spent = true;
        break;
      }
      projectile.hitTargets.add(target);
    }
    if (projectile.x > rightEdge) projectile.spent = true;
  }

  for (let index = projectiles.length - 1; index >= 0; index--) {
    if (projectiles[index].spent) projectiles.splice(index, 1);
  }
}
