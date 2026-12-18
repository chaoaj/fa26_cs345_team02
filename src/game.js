import { createBattlefieldArt, FIELD } from "./battlefield-art.js";
import { ENERGY_CONFIG } from "./config.js";
import { createEnergySystem } from "./energy.js";
import { createGameSound } from "./game-sound.js";
import {
  readSave,
  readSettings,
  writeSave,
  writeSettings,
} from "./game-storage.js";
import { createRun } from "./run.js";
import { createRunView } from "./run-view.js";
import { createTitleMenu } from "./title-menu.js";

export function createGame(energy = createEnergySystem(ENERGY_CONFIG)) {
  let run;
  let playing = false;
  let lastFrame = performance.now();
  let lastPhase = "preparation";
  let art;
  const values = readSettings();
  const sound = createGameSound(values.sound);
  const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const applyMotion = () =>
    document.body.toggleAttribute(
      "data-reduce-game-motion",
      values.reduceMotion,
    );
  const settings = {
    values,
    reducedMotion: () => values.reduceMotion || systemMotion.matches,
    change(key, checked) {
      values[key] = checked;
      applyMotion();
      if (key === "sound") {
        sound.setEnabled(checked);
        sound.play("open");
      }
      return writeSettings(values);
    },
  };
  applyMotion();

  function start() {
    if (run.startWave()) {
      lastFrame = performance.now();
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
    begin(createRun(energy));
  }

  function begin(nextRun) {
    run = nextRun;
    playing = true;
    if (run.waves.getPhase() === "combat") run.waves.togglePause();
    art?.reset();
    lastFrame = performance.now();
    lastPhase = run.waves.getPhase();
    title.hide();
    view.setVisible(true);
    view.setRun(run);
    if (art) game.loop();
  }

  function mainMenu() {
    playing = false;
    game.noLoop();
    view.setVisible(false);
    title.show(readSave());
  }

  function continueGame() {
    const { saved, error } = readSave();
    if (!saved) {
      title.show({ error });
      return;
    }
    begin(createRun(energy, { checkpoint: saved.run }));
  }

  const view = createRunView(run, energy, {
    start,
    pause,
    restart,
    mainMenu,
    save: () => writeSave(run.saveCheckpoint()),
    settings,
    sound,
    placed: (cell) => art?.added(cell),
  });
  const title = createTitleMenu(settings, { newGame: restart, continueGame });
  title.show(readSave());

  const game = new window.p5((p) => {
    p.setup = () => {
      p.pixelDensity(1);
      const canvas = p.createCanvas(FIELD.width, FIELD.height);
      canvas.parent(view.surface);
      canvas.elt.setAttribute("aria-hidden", "true");
      p.imageMode(p.CENTER);
      p.noSmooth();
      art = createBattlefieldArt(p, view.surface, settings.reducedMotion);
      art.load();
      if (!playing) p.noLoop();
    };

    p.draw = () => {
      if (!playing) return;
      const now = performance.now();
      const deltaMs = view.suspended || document.hidden ? 0 : now - lastFrame;
      run.update(deltaMs, values.timedWaves);
      lastFrame = now;
      const phase = run.waves.getPhase();
      if (phase !== lastPhase) {
        if (phase === "victory" || phase === "defeat") sound.play(phase);
        else if (phase === "rewards") sound.play("claim");
        else if (phase === "combat" && lastPhase === "preparation")
          sound.play("wave");
        lastPhase = phase;
      }
      view.update();
      art.draw(run, view.buildingPreview, deltaMs);
      if (phase === "defeat" || (phase === "victory" && !art.animating))
        p.noLoop();
    };
  });

  function refreshClock() {
    lastFrame = performance.now();
  }
  document.addEventListener("visibilitychange", refreshClock);

  const removeSketch = game.remove.bind(game);
  game.remove = () => {
    title.destroy();
    view.destroy();
    sound.destroy();
    document.removeEventListener("visibilitychange", refreshClock);
    document.body.removeAttribute("data-reduce-game-motion");
    removeSketch();
  };
  return game;
}
