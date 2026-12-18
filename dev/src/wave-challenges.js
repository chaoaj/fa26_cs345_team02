export function waveChallenges(stage, laneCount) {
  return {
    standard: {
      name: "Standard",
      bonusGold: 0,
      reinforcements: 0,
      lanes: [],
    },
    flank: {
      name: "Flank Raid",
      bonusGold: 6 + stage * 2,
      type: "runner",
      reinforcements: 2 + Math.ceil(stage / 2) * 2,
      lanes: [...new Set([0, laneCount - 1])],
    },
    armored: {
      name: "Armored Column",
      bonusGold: 9 + stage * 4,
      type: "armored",
      reinforcements: stage + 1,
      lanes: [Math.floor(laneCount / 2)],
    },
  };
}

export function addReinforcements(formation, challenge) {
  const { type, reinforcements, lanes } = challenge;
  if (!reinforcements) return formation;
  const duration = formation.at(-1).atMs;
  const extra = Array.from({ length: reinforcements }, (_, index) => ({
    type,
    lane: lanes[index % lanes.length],
    atMs: Math.round(duration * (0.22 + (0.52 * index) / reinforcements)),
  }));
  return [...formation, ...extra].sort((a, b) => a.atMs - b.atMs);
}
