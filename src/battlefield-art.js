import { ALIEN_TYPES } from "./aliens.js";
import { GAME_CONFIG } from "./config.js";
import {
  creaturePose,
  forestCreatures,
  paintCreature,
} from "./forest-animations.js";
import { pixelSprite } from "./pixel-art.js";
import { TOWER_TYPES } from "./towers.js";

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
const PORTRAITS = {
  worm: "worm.png",
  cocoon: "cocoon.png",
  butterfly: "butterfly.png",
};

// Keep props off the playable tiles and away from the lane labels.
const FOREST_PROPS = [
  ["woodland_mushroom", 265, 286, 13],
  ["woodland_mushroom", 280, 290, 8],
  ["rubble", 523, 280, 22],
  ["grove_crystal", 553, 290, 16],
  ["grove_crystal", 578, 68, 12],
];

export function defenderPortrait(type) {
  return PORTRAITS[type]
    ? new URL("bugs/" + PORTRAITS[type], ASSETS).href
    : null;
}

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
      ...Object.entries(TOWER_TYPES).map(([type, value]) => [
        type,
        "bugs/" + value.sprite,
      ]),
    ];
    for (const [name, path] of imagePaths) {
      p.loadImage(
        new URL(path, ASSETS).href,
        (asset) => {
          if (name === "terrain") {
            terrain = asset;
            surface.dataset.artwork = "ready";
          } else if (name === "basic") {
            if (frozen) asset.pause();
            basic = asset;
          } else {
            if (frozen) asset.pause();
            sprites[name] = asset;
          }
        },
        () => {
          if (name === "terrain") surface.dataset.artwork = "fallback";
        },
      );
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

  function burst(x, y, color, now, label = "") {
    if (reducedMotion.matches) return;
    effects.push({ x, y, color, now, label });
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

  function draw(run, preview, deltaMs) {
    const paused = run.waves.getPhase() === "paused";
    const freezeSprites = paused || reducedMotion.matches;
    if (frozen !== freezeSprites) {
      frozen = freezeSprites;
      for (const sprite of [...Object.values(sprites), basic]) {
        if (frozen) sprite?.pause();
        else sprite?.play();
      }
    }
    if (!paused) clock += Math.min(50, deltaMs);
    if (reducedMotion.matches) effects.length = 0;
    const now = clock;

    drawTerrain();
    drawFallen();
    const nextTowers = new Map();
    for (const tower of run.battlefield.placedUnits) {
      const { x, y } = centerOf(tower);
      const { durability } = run.types[tower.type];
      const before = previousTowers.get(tower.id);
      const fired = before && tower.cooldownMs > before.cooldown;
      const firedAt = fired ? now : (before?.firedAt ?? -Infinity);
      nextTowers.set(tower.id, { x, y, firedAt, cooldown: tower.cooldownMs });
      if (fired) burst(x + 12, y - 3, "#c9f777", now);
      const recoil = reducedMotion.matches
        ? 0
        : Math.max(0, 3 - (now - firedAt) / 40);
      p.noStroke();
      p.fill(8, 22, 12, 178);
      p.ellipse(Math.round(x), Math.round(y + 10), 29, 10);
      drawSprite(tower.type, sprites[tower.type], x - recoil, y - 2, 36);
      if (tower.health < durability)
        bar(x, y - 19, 22, tower.health / durability, "#adf27d");
      if (tower.gems.length) {
        p.fill("#d5b1ff");
        p.rect(Math.round(x + 9), Math.round(y + 8), 3, 3);
      }
    }
    for (const [id, { x, y }] of previousTowers) {
      if (!nextTowers.has(id)) burst(x, y, "#f2a770", now);
    }
    previousTowers = nextTowers;

    if (preview) {
      const { x, y } = centerOf(preview);
      p.drawingContext.globalAlpha = 0.65;
      drawSprite(preview.type, sprites[preview.type], x, y - 2, 34);
      p.drawingContext.globalAlpha = 1;
    }

    for (const shot of run.projectiles) {
      const x = Math.round(cameraX(shot.x));
      const y = Math.round(cameraY(shot.y)) - 3;
      p.noStroke();
      p.fill(200, 236, 92, 120);
      p.rect(x - 7, y, 7, 2);
      p.fill(shot.slowMs ? "#bce4fc" : "#eafd9a");
      p.rect(x, y - 1, shot.splash ? 7 : 4, shot.splash ? 5 : 3);
    }

    drawAliens(run, paused);
    drawEffects(now);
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
