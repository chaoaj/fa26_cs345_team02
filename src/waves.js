// Manual wave progression: five stages of three waves.
export const STAGE_COUNT = 5;
export const WAVES_PER_STAGE = 3;
export const TOTAL_WAVES = STAGE_COUNT * WAVES_PER_STAGE;
const SPAWN_SPACING_MS = 450;

export function enemiesForWave(waveNumber, laneCount) {
  const enemies = [];
  for (let lane = 0; lane < laneCount; lane++) {
    enemies.push({ type: "basic", lane, atMs: lane * SPAWN_SPACING_MS });
  }
  if (waveNumber % WAVES_PER_STAGE === 0) {
    enemies.push({
      type: waveNumber === TOTAL_WAVES ? "finalBoss" : "elite",
      lane: Math.floor(laneCount / 2),
      atMs: laneCount * SPAWN_SPACING_MS,
    });
  }
  return enemies;
}

export function createWaveSystem() {
  let waveNumber = 1;
  let phase = "preparation";
  let elapsedMs = 0;
  let pending = [];

  return {
    getStage: () => Math.ceil(waveNumber / WAVES_PER_STAGE),
    getWave: () => ((waveNumber - 1) % WAVES_PER_STAGE) + 1,
    getPhase: () => phase,

    startWave(laneCount) {
      if (phase !== "preparation") return false;
      elapsedMs = 0;
      pending = enemiesForWave(waveNumber, laneCount);
      phase = "combat";
      return true;
    },

    takeSpawns(deltaMs) {
      if (phase !== "combat") return [];
      elapsedMs += deltaMs;
      const due = [];
      while (pending.length && pending[0].atMs <= elapsedMs)
        due.push(pending.shift());
      return due;
    },

    queueSummon(lane) {
      // The final boss calls one last basic alien as it falls.
      pending.push({ type: "basic", lane, atMs: elapsedMs + 1000 });
      pending.sort((a, b) => a.atMs - b.atMs);
    },

    togglePause() {
      if (phase === "combat") phase = "paused";
      else if (phase === "paused") phase = "combat";
    },

    lose() {
      phase = "defeat";
    },

    endWave(liveEnemies) {
      if (phase !== "combat" || pending.length || liveEnemies.length)
        return false;
      if (waveNumber === TOTAL_WAVES) phase = "victory";
      else {
        waveNumber++;
        phase = "preparation";
      }
      return true;
    },
  };
}
