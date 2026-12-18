import { ALIEN_TYPES } from "./aliens.js";

export function describeTower(tower) {
  const stats = [tower.durability + " HP"];
  if (tower.projectileDamage) {
    stats.push(
      tower.projectileDamage + " damage",
      "one shot every " + tower.projectileFireRate.intervalMs / 1000 + "s",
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

// Unique silhouettes and letter marks help distinguish units without relying on color.
const BUGS = {
  beetle: ["#e77834", "B", 2],
  spider: ["#8054a8", "W", 4],
  bee: ["#e2ab19", "H", 3],
  mantis: ["#67a841", "M", 2],
  shield: ["#6788ae", "S", 3],
  moth: ["#e9c4f1", "L", 2],
};

const ALIENS = {
  elite: ["#e177eb", "E", 5],
  runner: ["#f895ae", "R", 3],
  armored: ["#65cce9", "A", 4],
  summoner: ["#a299fb", "S", 5],
  bulwark: ["#82bfed", "B", 6],
  driller: ["#fb9858", "D", 3],
  brood: ["#e984cf", "Q", 7],
  rampager: ["#ff655a", "R", 5],
  finalBoss: ["#ffde7a", "Ω", 8],
};

export function drawBug(p, type, x, y, size) {
  const [color, mark, legs] = BUGS[type];
  p.push();
  p.translate(x, y);
  p.scale(size / 60);
  p.stroke("#231b1b");
  p.strokeWeight(2);
  p.fill(color);
  if (type === "bee" || type === "moth") {
    p.ellipse(-13, -5, 30, 33);
    p.ellipse(13, -5, 30, 33);
  }
  for (let n = 0; n < legs; n++) {
    const height = n * 8 - 9;
    p.line(-9, height, -23, height + 7);
    p.line(9, height, 23, height + 7);
  }
  p.ellipse(0, 2, 28, type === "mantis" ? 45 : 35);
  p.noStroke();
  p.fill("#231b1b");
  p.textAlign(p.CENTER, p.CENTER);
  p.textSize(15);
  p.text(mark, 0, 3);
  p.pop();
}

export function drawAlienBadge(p, alien) {
  const [color, mark, sides] = ALIENS[alien.type];
  p.push();
  p.translate(alien.x, alien.y);
  if (ALIEN_TYPES[alien.type].rage && alien.health <= alien.maxHealth / 2) {
    p.noFill();
    p.stroke("#fa523a");
    p.strokeWeight(4);
    p.circle(0, 0, alien.size + 7);
  }
  p.stroke("#291a45");
  p.strokeWeight(3);
  p.fill(color);
  p.beginShape();
  for (let n = 0; n < sides; n++) {
    const angle = (n / sides) * Math.PI * 2 + Math.PI;
    p.vertex(
      (Math.cos(angle) * alien.size) / 2,
      (Math.sin(angle) * alien.size) / 2,
    );
  }
  p.endShape(p.CLOSE);
  p.noStroke();
  p.fill("#291a45");
  p.textAlign(p.CENTER, p.CENTER);
  p.textSize(19);
  p.text(mark, 0, 0);
  p.pop();
}
