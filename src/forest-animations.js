import { FOREST_SPRITES } from "./forest-sprites.js";

const STRIKE_SPEED = 1.6;
const REACTION_SPEED = 2;

// Cumulative times let every renderer use the timings from the sprite pack.
export const forestCreatures = Object.fromEntries(
  Object.entries(FOREST_SPRITES).map(([type, sprite]) => {
    const clips = Object.fromEntries(
      Object.entries(sprite.clips).map(([name, [row, durations]]) => {
        let duration = 0;
        const ends = durations.map((ms) => (duration += ms));
        return [name, { row, duration, ends }];
      }),
    );
    const impact = clips.attack.ends[sprite.hitFrame - 1];
    return [type, { ...sprite, clips, impact }];
  }),
);

export function creaturePose(creature, alien, before, now, reduced) {
  if (reduced) return { clip: "idle", ms: 0 };

  const { clips, impact } = creature;
  const recoveryMs = now - alien.strikeAt;
  const strikeMs = impact + recoveryMs * STRIKE_SPEED;
  if (strikeMs < clips.attack.duration && recoveryMs < 85)
    return { clip: "attack", ms: strikeMs };

  const hurtMs = (now - alien.hurtAt) * REACTION_SPEED;
  if (hurtMs < clips.hurt.duration) return { clip: "hurt", ms: hurtMs };
  if (strikeMs < clips.attack.duration) return { clip: "attack", ms: strikeMs };

  const moving = !before || alien.x < before.x;
  const { cooldown } = alien;
  if (!moving && cooldown > 0 && cooldown < impact / STRIKE_SPEED)
    return { clip: "attack", ms: impact - cooldown * STRIKE_SPEED };

  const clip = moving ? "move" : "idle";
  // Start neighboring enemies on different steps, with faster feet for Scouts.
  const speed = moving && alien.type === "runner" ? 1.4 : 1;
  return {
    clip,
    ms: ((now + alien.lane * 71) * speed) % clips[clip].duration,
  };
}

export function paintCreature(context, atlas, creature, x, floor, pose) {
  const { row, ends } = creature.clips[pose.clip];
  const frame = ends.findIndex((end) => pose.ms < end);
  const column = frame === -1 ? ends.length - 1 : frame;
  const [width, height] = creature.cell;
  const [anchorX, anchorY] = creature.anchor;
  const { scale } = creature;
  context.drawImage(
    atlas.canvas,
    column * width,
    row * height,
    width,
    height,
    Math.round(x - anchorX * scale),
    Math.round(floor - anchorY * scale),
    Math.round(width * scale),
    Math.round(height * scale),
  );
}
