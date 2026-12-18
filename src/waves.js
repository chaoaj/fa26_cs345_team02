import { addReinforcements, waveChallenges } from "./wave-challenges.js";

export const WAVE_PLAN = [
  // Stage 1
  [
    { basic: 10, elite: 0, boss: 0, seconds: 15 },
    { basic: 15, elite: 1, boss: 0, seconds: 20 },
    { basic: 30, elite: 5, boss: 1, seconds: 30 },
  ],
  // Stage 2
  [
    { basic: 25, elite: 3, boss: 0, seconds: 35 },
    { basic: 35, elite: 6, boss: 0, seconds: 45 },
    { basic: 45, elite: 10, boss: 1, seconds: 55 },
  ],
  // Stage 3
  [
    { basic: 40, elite: 8, boss: 0, seconds: 55 },
    { basic: 50, elite: 12, boss: 0, seconds: 65 },
    { basic: 60, elite: 18, boss: 2, seconds: 75 },
  ],
  // Stage 4
  [
    { basic: 55, elite: 14, boss: 0, seconds: 70 },
    { basic: 65, elite: 20, boss: 1, seconds: 80 },
    { basic: 75, elite: 26, boss: 2, seconds: 90 },
  ],
  // Stage 5
  [
    { basic: 70, elite: 22, boss: 0, seconds: 85 },
    { basic: 80, elite: 30, boss: 1, seconds: 90 },
    { basic: 90, elite: 40, boss: "everyLane", seconds: 90 },
  ],
];

export const STAGE_COUNT = WAVE_PLAN.length;
export const WAVES_PER_STAGE = 3;
export const TOTAL_WAVES = STAGE_COUNT * WAVES_PER_STAGE;
export const PREPARATION_MS = 30000;

// Every alien gets tougher after stage 1.
export function stageScaling(stage) {
  const step = Math.max(0, stage - 1);
  return {
    health: 1 + 0.5 * step,
    damage: 1 + 0.25 * step,
    speed: 1 + 0.1 * step,
  };
}

const BOSSES = ["bulwark", "driller", "brood", "rampager", "finalBoss"];

function pickLane(lanes, laneCount, random) {
  if (!lanes.length) {
    for (let lane = 0; lane < laneCount; lane++) lanes.push(lane);
  }
  return lanes.splice(Math.floor(random() * lanes.length), 1)[0];
}

function regularTypes(basic, elite, stage) {
  const total = basic + elite;
  const types = [];
  let placedElites = 0;
  for (let i = 0; i < total; i++) {
    const elitesDue = Math.floor(((i + 1) * elite) / total);
    if (elitesDue > placedElites) {
      types.push("elite");
      placedElites++;
    } else if (stage >= 4 && i % 9 === 4) types.push("summoner");
    else if (stage >= 3 && i % 5 === 2) types.push("armored");
    else if (stage >= 2 && i % 4 === 1) types.push("runner");
    else types.push("basic");
  }
  return types;
}

export function enemiesForWave(waveNumber, laneCount, random = Math.random) {
  const stage = Math.ceil(waveNumber / WAVES_PER_STAGE);
  const wave = ((waveNumber - 1) % WAVES_PER_STAGE) + 1;
  const plan = WAVE_PLAN[stage - 1][wave - 1];
  const everyLane = plan.boss === "everyLane";
  const bossCount = everyLane ? 0 : plan.boss;

  const types = regularTypes(plan.basic, plan.elite, stage);
  const boss = wave === WAVES_PER_STAGE ? BOSSES[stage - 1] : "elite";
  for (let i = 0; i < bossCount; i++) types.push(boss);

  const windowMs = plan.seconds * 1000;
  const intervalMs = types.length > 1 ? windowMs / (types.length - 1) : 0;
  const enemies = [];
  const lanes = [];
  types.forEach((type, i) => {
    const lane = pickLane(lanes, laneCount, random);
    enemies.push({ type, lane, atMs: Math.round(i * intervalMs) });
  });

  if (everyLane) {
    const atMs = windowMs + 2000;
    for (let l = 0; l < laneCount; l++)
      enemies.push({ type: "finalBoss", lane: l, atMs });
  }
  return enemies;
}

export function createWaveSystem({
  laneCount = 5,
  random = Math.random,
  checkpoint,
} = {}) {
  let waveNumber = checkpoint?.waveNumber ?? 1;
  let phase = checkpoint?.phase ?? "preparation";
  let elapsedMs = checkpoint?.elapsedMs ?? 0;
  let pending = checkpoint?.pending.slice() ?? [];
  let formation =
    checkpoint?.formation.slice() ??
    enemiesForWave(waveNumber, laneCount, random);
  const stage = () => Math.ceil(waveNumber / WAVES_PER_STAGE);
  let challenges = waveChallenges(stage(), laneCount);
  let challenge = checkpoint?.challenge ?? "standard";
  let nextFormation = addReinforcements(formation, challenges[challenge]);

  return {
    getStage: stage,
    getWave: () => ((waveNumber - 1) % WAVES_PER_STAGE) + 1,
    getWaveNumber: () => waveNumber,
    getPhase: () => phase,
    getPendingCount: () => pending.length,
    getFormation: () => nextFormation.map((spawn) => ({ ...spawn })),
    getChallenge: () => challenge,
    getChallengeBonus: () => challenges[challenge].bonusGold,
    checkpoint: () => ({
      waveNumber,
      phase,
      elapsedMs,
      challenge,
      pending: pending.map((spawn) => ({ ...spawn })),
      formation: formation.map((spawn) => ({ ...spawn })),
    }),

    chooseChallenge(key) {
      if (phase !== "preparation" || !Object.hasOwn(challenges, key))
        return false;
      challenge = key;
      nextFormation = addReinforcements(formation, challenges[key]);
      return true;
    },

    startWave() {
      if (phase !== "preparation") return false;
      elapsedMs = 0;
      pending = [...nextFormation];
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

    queueSummon(lane, type = "basic") {
      pending.push({ type, lane, atMs: elapsedMs + 1000 });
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
      else phase = "rewards";
      return true;
    },

    advanceAfterReward() {
      if (phase !== "rewards") return false;
      waveNumber++;
      formation = enemiesForWave(waveNumber, laneCount, random);
      challenges = waveChallenges(stage(), laneCount);
      challenge = "standard";
      nextFormation = formation;
      phase = "preparation";
      return true;
    },
  };
}
