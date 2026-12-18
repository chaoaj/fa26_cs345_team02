import { createBattlefieldArt, FIELD } from "./battlefield-art.js";
import { ENERGY_CONFIG } from "./config.js";
import { createEnergySystem } from "./energy.js";
import { createGameSound } from "./game-sound.js";
import { createRun } from "./run.js";
import { createRunView } from "./run-view.js";

export function createGame(energy = createEnergySystem(ENERGY_CONFIG)) {
  let run = createRun(energy);
  let lastFrame = performance.now();
  let lastPhase = "preparation";
  let art;
  const sound = createGameSound();

  function start() {
    if (run.startWave()) {
      lastFrame = performance.now();
      sound.play("wave");
    }
    view.update();
  }

  function pause() {
    run.waves.togglePause();
    lastFrame = performance.now();
    view.update();
  }

  function restart() {
    energy.reset();
    run = createRun(energy);
    art.reset();
    lastFrame = performance.now();
    lastPhase = "preparation";
    view.setRun(run);
    game.loop();
  }

  const view = createRunView(run, energy, {
    start,
    pause,
    restart,
    sound,
    placed: (cell) => art?.added(cell),
  });
  view.update();
  const game = new window.p5((p) => {
    p.setup = () => {
      p.pixelDensity(1);
      const canvas = p.createCanvas(FIELD.width, FIELD.height);
      canvas.parent(view.surface);
      canvas.elt.setAttribute("aria-hidden", "true");
      p.imageMode(p.CENTER);
      p.noSmooth();
      art = createBattlefieldArt(p, view.surface);
      art.load();
    };

    p.draw = () => {
      const now = performance.now();
      const deltaMs = now - lastFrame;
      run.update(deltaMs);
      lastFrame = now;
      const phase = run.waves.getPhase();
      if (phase !== lastPhase) {
        if (phase === "victory" || phase === "defeat") sound.play(phase);
        else if (phase === "rewards") sound.play("claim");
        lastPhase = phase;
      }
      view.update();
      art.draw(run, view.buildingPreview, deltaMs);
      if (phase === "defeat" || (phase === "victory" && !art.animating))
        p.noLoop();
    };
  });

  const removeSketch = game.remove.bind(game);
  game.remove = () => {
    view.destroy();
    sound.destroy();
    removeSketch();
  };
  return game;
}
