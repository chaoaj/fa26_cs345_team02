// Manual wave progression: five stages of three waves.

export const STAGE_COUNT = 5;
export const WAVES_PER_STAGE = 3;
export const TOTAL_WAVES = STAGE_COUNT * WAVES_PER_STAGE;

// One basic alien per lane. The third wave of each stage adds an elite in the
// middle lane, except the last wave of the run, which adds the final boss.
export function enemiesForWave(waveNumber, laneCount) {
  const enemies = [];
  for (let lane = 0; lane < laneCount; lane++) {
    enemies.push({ type: "basic", lane });
  }
  if (waveNumber % WAVES_PER_STAGE === 0) {
    enemies.push({
      type: waveNumber === TOTAL_WAVES ? "finalBoss" : "elite",
      lane: Math.floor(laneCount / 2),
    });
  }
  return enemies;
}

export function createWaveSystem() {
  let waveNumber = 1;
  let active = false;
  let runComplete = false;

  return {
    getStage: () => Math.ceil(waveNumber / WAVES_PER_STAGE),
    getWave: () => ((waveNumber - 1) % WAVES_PER_STAGE) + 1,
    isActive: () => active,
    isRunComplete: () => runComplete,

    // Returns the wave's enemies, or null if a wave cannot be started now.
    startWave(laneCount) {
      if (active || runComplete) return null;
      active = true;
      return enemiesForWave(waveNumber, laneCount);
    },

    // Call once every enemy in the active wave is defeated.
    endWave() {
      if (!active) return;
      active = false;
      if (waveNumber === TOTAL_WAVES) runComplete = true;
      else waveNumber++;
    },
  };
}