export const ENERGY_CONFIG = {
  initialEnergy: 300,
  initialGold: 0,
  combatIncome: { intervalMs: 5000, amount: 2 },
  waveGold: 10,
  economyTower: {
    name: "Economy tower",
    cost: 5,
    production: { intervalMs: 5000, amount: 10 },
  },
  demoTower: { name: "Demo tower", cost: 15 },
};

export const GAME_CONFIG = {
  placementCooldownMs: 400,
  sidebarWidth: 180,
  boardX: 180 + 331 * (1372 / 1552),
  boardY: 201,
  boardWidth: 980,
  boardHeight: 490,
  width: 1552,
  height: 770,
  rows: 5,
  cols: 10,
};
