import { createGame } from "./src/game.js";
import { createEnergySystem } from "./src/energy.js";
import { createEnergyView } from "./src/energy-view.js";
import { ENERGY_CONFIG } from "./src/config.js";

export const energy = createEnergySystem(ENERGY_CONFIG);
const showLab = new URLSearchParams(window.location.search).has("lab");
export const game = showLab ? null : createGame(energy);

if (showLab) {
  const lab = createEnergyView(energy);
  window.setInterval(lab.update, 250);
}
