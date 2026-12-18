import { ALIEN_TYPES } from "./aliens.js";
import { GAME_CONFIG } from "./config.js";
import {
  defenderArt,
  drawDefenseShot,
  drawDefender,
  drawHiveWorkers,
} from "./defender-art.js";
import {
  creaturePose,
  forestCreatures,
  paintCreature,
} from "./forest-animations.js";
import { pixelSprite } from "./pixel-art.js";
import { canShootLane } from "./towers.js";

// The camera fits both existing game boards into the same pixel-art viewport.
// Simulation coordinates still belong to GAME_CONFIG.
export const FIELD = {
  width: 640,
  height: 320,
  x: 74,
  y: 68,
  gridWidth: 492,
  gridHeight: 200,
};
const { rows, cols, boardX, boardY, boardWidth, boardHeight } = GAME_CONFIG;
const tileWidth = FIELD.gridWidth / cols;
const tileHeight = FIELD.gridHeight / rows;
const cameraX = (x) => FIELD.x + ((x - boardX) * FIELD.gridWidth) / boardWidth;
const cameraY = (y) =>
  FIELD.y + ((y - boardY) * FIELD.gridHeight) / boardHeight;
const centerOf = ({ row, col }) => ({
  x: FIELD.x + (col + 0.5) * tileWidth,
  y: FIELD.y + (row + 0.5) * tileHeight,
});

const ASSETS = new URL("../images/", import.meta.url);

// Keep props off the playable tiles and away from the lane labels.
const FOREST_PROPS = [
  ["woodland_mushroom", 265, 286, 13],
  ["woodland_mushroom", 280, 290, 8],
  ["rubble", 523, 280, 22],
  ["grove_crystal", 553, 290, 16],
  ["grove_crystal", 578, 68, 12],
];

export function createBattlefieldArt(p, surface) {
  const sprites = {};
  const forest = {};
  let terrain;
  let basic;
  const effects = [];
  const fallen = [];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let previousAliens = new Map();
  let previousTowers = new Map();
  let clock = 0;
  let frozen = reducedMotion.matches;

  function load() {
    const imagePaths = [
      ["terrain", "background/colony-glade.webp"],
      ["basic", "aliens/alien.gif"],
    ];
    for (const [name, path] of imagePaths) {
      p.loadImage(
        new URL(path, ASSETS).href,
        (asset) => {
          if (name === "terrain") {
            terrain = asset;
            surface.dataset.artwork = "ready";
          } else {
            if (frozen) asset.pause();
            basic = asset;
          }
        },
        () => {
          if (name === "terrain") surface.dataset.artwork = "fallback";
        },
      );
    }
    for (const [type, url] of Object.entries(defenderArt)) {
      p.loadImage(url, (asset) => {
        sprites[type] = asset;
      });
    }
    const forestNames = new Set([
      ...Object.values(forestCreatures).map(({ name }) => name),
      ...FOREST_PROPS.map(([name]) => name),
    ]);
    for (const name of forestNames) {
      p.loadImage(new URL(`forest-ruins/${name}.png`, ASSETS).href, (asset) => {
        forest[name] = asset;
      });
    }
  }

  function placeProps() {
    for (const [name, x, floor, width] of FOREST_PROPS) {
      const image = forest[name];
      if (!image) continue;
      const height = Math.round((width * image.height) / image.width);
      p.image(image, x, Math.round(floor - height / 2), width, height);
    }
  }

  function drawTerrain() {
    p.noStroke();
    p.background("#202f21");
    if (terrain)
      p.image(
        terrain,
        FIELD.width / 2,
        FIELD.height / 2,
        FIELD.width,
        FIELD.height,
      );
    placeProps();
    p.fill(12, 29, 17, 90);
    p.rect(FIELD.x - 2, FIELD.y - 2, FIELD.gridWidth + 4, FIELD.gridHeight + 4);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = Math.round(FIELD.x + col * tileWidth);
        const y = FIELD.y + row * tileHeight;
        if ((row + col) % 2 === 0) p.fill(142, 170, 91, 54);
        else p.fill(28, 61, 31, 57);
        p.rect(x + 1, y + 1, Math.ceil(tileWidth) - 1, tileHeight - 1);
      }
    }
    p.fill("#eed28a");
    p.rect(FIELD.x - 2, FIELD.y, 2, FIELD.gridHeight);
    p.fill("#af8ed6");
    p.rect(FIELD.x + FIELD.gridWidth + 1, FIELD.y, 2, FIELD.gridHeight);
    for (let row = 0; row < rows; row++) {
      const y = FIELD.y + row * tileHeight + tileHeight / 2;
      p.fill("#f0d791");
      p.rect(FIELD.x - 5, y - 1, 7, 3);
      p.fill("#c5a4f4");
      p.rect(FIELD.x + FIELD.gridWidth - 2, y - 1, 7, 3);
    }
  }

  function drawSprite(type, sprite, x, y, size) {
    if (sprite) {
      p.image(sprite, Math.round(x), Math.round(y), size, size);
      return;
    }
    const pixels = pixelSprite(type);
    const height = Math.round((pixels.height * size) / pixels.width);
    p.drawingContext.drawImage(
      pixels,
      Math.round(x - size / 2),
      Math.round(y - height / 2),
      size,
      height,
    );
  }

  function bar(x, y, width, ratio, color) {
    p.noStroke();
    p.fill("#0d1815");
    p.rect(Math.round(x - width / 2) - 1, Math.round(y) - 1, width + 2, 5);
    p.fill(color);
    p.rect(
      Math.round(x - width / 2),
      Math.round(y),
      Math.ceil(width * ratio),
      3,
    );
  }

  function burst(x, y, color, now, label = "", labelColor = color) {
    if (reducedMotion.matches) return;
    effects.push({ x, y, color, now, label, labelColor });
    if (effects.length > 64) effects.shift();
  }

  function drawEffects(now) {
    p.noStroke();
    for (let index = effects.length - 1; index >= 0; index--) {
      const effect = effects[index];
      const age = (now - effect.now) / 480;
      if (age >= 1) {
        effects.splice(index, 1);
        continue;
      }
      p.fill(effect.color);
      for (let bit = 0; bit < 6; bit++) {
        const angle = (bit / 6) * Math.PI * 2;
        const distance = 3 + age * 18;
        p.rect(
          Math.round(effect.x + Math.cos(angle) * distance),
          Math.round(effect.y + Math.sin(angle) * distance * 0.7),
          age < 0.5 ? 3 : 2,
          2,
        );
      }
      if (effect.label) {
        p.fill(effect.labelColor);
        p.textFont("Pixelify Sans");
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(13);
        p.text(
          effect.label,
          Math.round(effect.x),
          Math.round(effect.y - 16 - age * 13),
        );
      }
    }
  }

  function drawAliens(run, paused) {
    const now = clock;
    const nextAliens = new Map();
    for (const alien of run.aliens) {
      const x = cameraX(alien.x);
      const y = cameraY(alien.y);
      const floor = y + 11;
      const spec = ALIEN_TYPES[alien.type];
      const creature = forestCreatures[alien.type];
      const atlas = forest[creature.name];
      const before = previousAliens.get(alien.id);
      const hit = before && alien.health < before.health;
      // The cooldown is reset by the same simulation step that damages a tower.
      const struck = before && alien.attackCooldownMs > before.cooldown;
      const track = {
        type: alien.type,
        lane: alien.lane,
        x: alien.x,
        drawX: x,
        drawY: y,
        health: alien.health,
        gold: alien.goldReward,
        cooldown: alien.attackCooldownMs,
        hurtAt: hit ? now : (before?.hurtAt ?? -Infinity),
        strikeAt: struck
          ? now - (alien.attackInterval - alien.attackCooldownMs)
          : (before?.strikeAt ?? -Infinity),
      };
      const pose =
        paused && !reducedMotion.matches && before
          ? before.pose
          : creaturePose(creature, track, before, now, reducedMotion.matches);
      track.pose = pose;
      nextAliens.set(alien.id, track);

      if (hit) burst(x, y, "#e8baf9", now);
      if (struck) burst(x - 8, y + 4, "#ffc5a4", now);
      const size = Math.round(alien.size * 0.53);
      p.noStroke();
      p.fill(20, 11, 27, 165);
      p.ellipse(Math.round(x), Math.round(floor), size, 9);
      if (spec.rage && alien.health <= alien.maxHealth / 2) {
        p.noFill();
        p.stroke("#ef9361");
        p.ellipse(Math.round(x), Math.round(floor), size + 4, 11);
        p.noStroke();
      }
      if (atlas)
        paintCreature(p.drawingContext, atlas, creature, x, floor, pose);
      else
        drawSprite(alien.type, alien.type === "basic" && basic, x, y - 2, size);
      bar(
        x,
        atlas ? floor - creature.barHeight : y - size / 2 - 2,
        spec.boss ? 34 : 15,
        alien.health / alien.maxHealth,
        spec.boss ? "#fca591" : "#d5a5e7",
      );
    }
    for (const [id, alien] of previousAliens) {
      if (nextAliens.has(id)) continue;
      const { type, drawX, drawY, gold } = alien;
      if (!reducedMotion.matches) fallen.push({ type, drawX, drawY, at: now });
      burst(
        drawX,
        drawY,
        "#ffde84",
        now,
        "+" + (gold + (run.passives.has("bounty") ? 2 : 0)),
      );
    }
    previousAliens = nextAliens;
  }

  function drawFallen() {
    for (let index = fallen.length - 1; index >= 0; index--) {
      const { type, drawX, drawY, at } = fallen[index];
      const creature = forestCreatures[type];
      const atlas = forest[creature.name];
      const ms = (clock - at) * 1.5;
      if (
        !atlas ||
        reducedMotion.matches ||
        ms >= creature.clips.death.duration
      )
        fallen.splice(index, 1);
      else
        paintCreature(p.drawingContext, atlas, creature, drawX, drawY + 11, {
          clip: "death",
          ms,
        });
    }
  }

  function drawTowers(run, preview, inCombat) {
    const now = clock;
    const reduced = reducedMotion.matches;
    const blocked = new Set(run.aliens.map(({ blockedBy }) => blockedBy));
    const nextTowers = new Map();
    for (const tower of run.battlefield.placedUnits) {
      const { x, y } = centerOf(tower);
      const spec = run.types[tower.type];
      const floor = y + 12;
      const before = previousTowers.get(tower);
      const fired = tower.shotsFired > (before?.shotsFired ?? 0);
      const hit = tower.damageTaken > (before?.damageTaken ?? 0);
      const produced = tower.energyProduced - (before?.energyProduced ?? 0);
      const motion = {
        x,
        y,
        placedAt: before?.placedAt ?? now,
        firedAt: fired ? now : (before?.firedAt ?? -Infinity),
        hitAt: hit ? now : (before?.hitAt ?? -Infinity),
        shotsFired: tower.shotsFired,
        damageTaken: tower.damageTaken,
        energyProduced: tower.energyProduced,
      };
      nextTowers.set(tower, motion);
      const plantSeed = tower.row * 10 + tower.col;
      const animation = (at, duration) =>
        reduced ? 0 : Math.max(0, 1 - (now - at) / duration);
      const brace = spec.role === "Blocking" && blocked.has(tower);
      const warmup = tower.cooldownMs > 0 && tower.cooldownMs <= 400;
      const aim =
        !reduced &&
        inCombat &&
        warmup &&
        run.aliens.some(
          (alien) =>
            !alien.defeated &&
            cameraX(alien.x) > x &&
            cameraX(alien.x) <= FIELD.x + FIELD.gridWidth &&
            canShootLane(spec, tower.row, alien.lane),
        )
          ? 1 - tower.cooldownMs / 400
          : 0;
      const arrival = animation(motion.placedAt, 200);
      const kick = animation(motion.firedAt, 260);
      const impact = animation(motion.hitAt, 330);

      p.noStroke();
      p.fill(8, 22, 12, 148);
      p.ellipse(Math.round(x), Math.round(floor - 1), 29, 8);
      drawDefender(
        p,
        tower.type,
        sprites[tower.type],
        x,
        floor - 12 * arrival ** 2,
        {
          breathe:
            reduced || spec.production ? 0 : Math.sin(now / 240 + plantSeed),
          brace: brace ? 1 : 0,
          kick,
          impact,
          aim,
        },
      );
      if (tower.type === "butterfly" && !reduced)
        drawHiveWorkers(p, x, floor, now, inCombat, plantSeed);
      if (spec.production && inCombat)
        bar(
          x,
          floor + 3,
          16,
          tower.productionMs / spec.production.intervalMs,
          "#fbd070",
        );
      if (fired)
        burst(
          x + 17,
          y - 5,
          tower.type === "lantern" ? "#a2fad7" : "#e9fca3",
          now,
        );
      if (hit) burst(x + 14, y, spec.thorns ? "#ffaecc" : "#f2bb83", now);
      if (produced) burst(x, y - 10, "#ffe184", now, "+" + produced, "#dffba8");
      if (tower.health < spec.durability)
        bar(x, y - 19, 22, tower.health / spec.durability, "#adf27d");
      if (tower.gems.length) {
        p.fill("#d5b1ff");
        p.rect(Math.round(x + 9), Math.round(y + 8), 3, 3);
      }
    }
    for (const [tower, { x, y }] of previousTowers) {
      if (!nextTowers.has(tower)) burst(x, y, "#f2a770", now);
    }
    previousTowers = nextTowers;

    if (preview) {
      const { x, y } = centerOf(preview);
      p.drawingContext.globalAlpha = 0.65;
      drawDefender(p, preview.type, sprites[preview.type], x, y + 12);
      p.drawingContext.globalAlpha = 1;
    }
  }

  function draw(run, preview, deltaMs) {
    const phase = run.waves.getPhase();
    const paused = phase === "paused";
    const reduced = reducedMotion.matches;
    const freezeSprites = paused || reduced;
    if (frozen !== freezeSprites) {
      frozen = freezeSprites;
      if (frozen) basic?.pause();
      else basic?.play();
    }
    if (!paused) clock += Math.min(50, deltaMs);
    if (reduced) effects.length = 0;

    drawTerrain();
    drawFallen();
    drawTowers(run, preview, phase === "combat" || paused);

    for (const shot of run.projectiles)
      drawDefenseShot(p, shot, cameraX, cameraY, clock, reduced);
    drawAliens(run, paused);
    drawEffects(clock);
  }

  return {
    load,
    draw,
    get animating() {
      return fallen.length > 0 || effects.length > 0;
    },
    added(defender) {
      const { x, y } = centerOf(defender);
      burst(x, y, "#cff88a", clock);
    },
    reset() {
      effects.length = 0;
      fallen.length = 0;
      clock = 0;
      previousAliens.clear();
      previousTowers.clear();
    },
  };
}
