import { pixelSprite } from "./pixel-art.js";
import { TOWER_TYPES, UNLOCKABLE_TOWERS } from "./towers.js";

export const defenderArt = Object.fromEntries(
  Object.entries({ ...TOWER_TYPES, ...UNLOCKABLE_TOWERS })
    .filter(([, tower]) => tower.sprite)
    .map(([type, tower]) => [
      type,
      new URL("../images/defenders/" + tower.sprite, import.meta.url).href,
    ]),
);

export function drawDefender(p, type, atlas, x, floor, motion = {}) {
  const { breathe = 0, kick = 0, brace = 0, impact = 0, aim = 0 } = motion;
  const sprite = atlas?.canvas ?? pixelSprite(type);
  const width = Math.round(37 * (1 + kick * 0.2 + brace * 0.08));
  const height = Math.round(
    ((37 * sprite.height) / sprite.width) *
      (1 + breathe * 0.06 - kick * 0.24 - brace * 0.15 - impact * 0.12),
  );
  const left = Math.round(x - width / 2 + brace * 3 - kick * 6 - impact * 3);
  p.drawingContext.drawImage(
    sprite,
    left,
    Math.round(floor - height),
    width,
    height,
  );

  if (aim > 0) {
    const muzzle = Math.round(x + 16);
    const y = Math.round(floor - height * 0.58);
    p.fill(type === "lantern" ? "#8df9d8" : "#efffa4");
    p.rect(muzzle, y - 2, 2 + Math.floor(4 * aim), 2);
    p.rect(muzzle + 5, y - 5, 2, 2);
  }
  if (brace) {
    // The guard leans into the hit. Two bright edge pixels show contact.
    p.fill(type === "bramble" ? "#ffc2dd" : "#ffe0a4");
    const edge = Math.round(x + 18);
    const guardY = Math.round(floor - height * 0.65);
    p.rect(edge + 3, guardY - 2, 2, 5);
    p.rect(edge + 6, guardY, 2, 2);
  }
}

export function drawHiveWorkers(p, x, floor, now, busy, seed) {
  const count = busy ? 3 : 1;
  for (let index = 0; index < count; index++) {
    const beat = now / 290 + index * 2.1 + seed;
    const px = Math.round(x + 4 + Math.sin(beat) * (15 + index * 4));
    const py = Math.round(floor - 24 + Math.cos(beat * 0.8 + index) * 8);
    const wingsUp = (Math.floor(now / 65) + index) % 2 === 0;
    p.fill("#342416");
    p.rect(px - 3, py - 1, 7, 4);
    p.fill("#ffcf55");
    p.rect(px - 2, py, 2, 2);
    p.rect(px + 1, py, 2, 2);
    p.fill("#f8f2c9");
    p.rect(px - 1, py - (wingsUp ? 4 : 3), 3, 2);
  }
}

export function drawDefenseShot(p, shot, screenX, screenY, now, reduced) {
  const { source, originX, originY, turnX } = shot;
  const cross = Math.min(1, (shot.x - originX) / Math.max(1, turnX - originX));
  const sway =
    !reduced && source === "lantern" ? Math.sin(now / 46 + shot.lane) * 2 : 0;
  const x = Math.round(screenX(shot.x));
  const y = Math.round(screenY(originY + (shot.y - originY) * cross) + sway);
  p.noStroke();
  if (source === "lantern") {
    p.fill("#5baf92");
    p.rect(x - 7, y, 8, 2);
    p.fill("#a2fad7");
    p.rect(x - 2, y - 2, 6, 4);
    p.fill("#fff4b5");
    p.rect(x, y - 1, 3, 2);
  } else if (source === "thorn") {
    p.fill("#5f9e54");
    p.rect(x - 13, y, 13, 2);
    p.fill("#e3f68e");
    p.rect(x - 5, y - 1, 9, 3);
    p.rect(x + 4, y, 3, 1);
  } else {
    p.fill(200, 236, 92, 120);
    p.rect(x - 7, y, 7, 2);
    p.fill(shot.slowMs ? "#bce4fc" : "#efc462");
    p.rect(x, y - 1, shot.splash ? 7 : 4, shot.splash ? 5 : 3);
  }
}
