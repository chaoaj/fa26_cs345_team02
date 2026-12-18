import { ENERGY_CONFIG, GAME_CONFIG } from "./config.js";
import { createEnergySystem } from "./energy.js";
import { createRun } from "./run.js";
import { createRunView } from "./run-view.js";
import { createSellButton } from "./sellbutton.js";
import { drawAlienBadge, drawBug } from "./field-guide.js";
import { STAGE_COUNT, WAVES_PER_STAGE } from "./waves.js";

export function createGame(
  energy = createEnergySystem({
    initialEnergy: ENERGY_CONFIG.initialEnergy,
    initialGold: ENERGY_CONFIG.initialGold,
  }),
) {
  let run = createRun(energy);
  let { battlefield, aliens, projectiles, waves, types } = run;
  const sellButton = createSellButton();
  const sprites = {};
  let lastFrame = performance.now();
  function startWave() {
    if (run.startWave()) lastFrame = performance.now();
    view.update();
  }
  function togglePause() {
    waves.togglePause();
    lastFrame = performance.now();
    view.update();
  }
  function restart() {
    view.destroy();
    energy.reset();
    run = createRun(energy);
    ({ battlefield, aliens, projectiles, waves, types } = run);
    sellButton.cancelSellingMode();
    lastFrame = performance.now();
    view = createRunView(run, energy, controls);
    view.update();
    game.loop();
  }

  function select(type) {
    sellButton.cancelSellingMode();
    battlefield.curUnit = type;
  }

  const controls = { start: startWave, pause: togglePause, restart, select };
  let view = createRunView(run, energy, controls);
  view.update();
  const waveButton = { x: 20, y: 560, width: 140, height: 50 };
  let alienImg;
  let backgroundImg;
  let imageError = "";
  const { sidebarWidth, boardX, boardY, boardWidth, boardHeight } = GAME_CONFIG;
  const tileWidth = boardWidth / GAME_CONFIG.cols;
  const tileHeight = boardHeight / GAME_CONFIG.rows;
  const choices = Object.entries(types);

  const game = new window.p5((p) => {
    function loadImages() {
      p.loadImage(
        new URL("../images/background/bugalienbackdrop.png", import.meta.url)
          .href,
        (image) => {
          backgroundImg = image;
        },
        imageLoadFailed,
      );
      for (const [type, definition] of choices) {
        p.loadImage(
          new URL("../images/bugs/" + definition.sprite, import.meta.url).href,
          (image) => {
            sprites[type] = image;
          },
          imageLoadFailed,
        );
      }
      p.loadImage(
        new URL("../images/symbols/sellbutton.png", import.meta.url).href,
        (image) => {
          sellButton.setImage(image);
        },
        imageLoadFailed,
      );
      p.loadImage(
        new URL("../images/symbols/sellbutton-dark.png", import.meta.url).href,
        (image) => {
          sellButton.setActiveImage(image);
        },
        imageLoadFailed,
      );
      p.loadImage(
        new URL("../images/aliens/alien.gif", import.meta.url).href,
        (image) => {
          alienImg = image;
        },
        imageLoadFailed,
      );
    }

    function imageLoadFailed() {
      imageError = "Could not load battlefield artwork. Refresh to try again.";
    }

    function imagesReady() {
      return Boolean(backgroundImg) && choices.every(([type]) => sprites[type]);
    }

    p.setup = () => {
      p.createCanvas(GAME_CONFIG.width, GAME_CONFIG.height);
      p.imageMode(p.CENTER);
      loadImages();
      p.describe(
        "Five lanes and ten columns. Select a tower in the sidebar, then click an empty tile. Start a wave to earn Energy and Gold. Pause combat or upgrade towers between waves using the controls above the board.",
      );
    };

    p.draw = () => {
      p.background(25, 65, 40);
      const now = performance.now();
      const elapsedMs = now - lastFrame;
      lastFrame = now;
      if (!imagesReady()) {
        p.push();
        p.fill(255);
        p.noStroke();
        p.textSize(20);
        p.textAlign(p.LEFT, p.TOP);
        p.text(imageError || "Loading battlefield…", 24, 24);
        p.pop();
        return;
      }
      run.update(elapsedMs);
      view.update();
      const defeated = waves.getPhase() === "defeat";
      p.image(
        backgroundImg,
        sidebarWidth + (p.width - sidebarWidth) / 2,
        p.height / 2,
        p.width - sidebarWidth,
        p.height,
      );
      drawSidebar();
      drawWaveControls();
      drawPlacedTowers();
      if (run.canBuild()) drawPreview();
      drawSellButton();
      drawSellRefund();
      drawProjectiles();
      drawAliens();
      if (defeated) {
        p.push();
        p.noStroke();
        p.fill(0, 190);
        p.rect(0, 0, p.width, p.height);
        p.fill(255);
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(52);
        p.text("Defeat", p.width / 2, p.height / 2 - 32);
        p.textSize(22);
        p.text(
          "An alien breached the base. Choose New Run to play again.",
          p.width / 2,
          p.height / 2 + 24,
        );
        p.pop();
        p.noLoop();
      }
    };

    function drawProjectiles() {
      p.push();
      p.noStroke();
      p.fill(255, 120, 200);
      for (const projectile of projectiles) {
        p.circle(projectile.x, projectile.y, 12);
      }
      p.pop();
    }

    function drawSidebar() {
      p.noStroke();
      p.fill(25, 65, 40);
      p.rect(0, 0, sidebarWidth, p.height);
      p.stroke(100, 150, 90);
      p.strokeWeight(3);
      p.line(sidebarWidth, 0, sidebarWidth, p.height);
      p.noStroke();
      p.fill(255, 220, 60);
      p.circle(35, 40, 30);
      p.fill(255);
      p.textSize(19);
      p.textAlign(p.LEFT, p.CENTER);
      p.text(energy.getBalance(), 60, 40);
      choices.forEach(([type, definition], index) => {
        const y = 160 + index * 115;
        p.push();
        p.rectMode(p.CENTER);
        p.stroke(battlefield.curUnit === type ? "#ffdc32" : "#829664");
        p.strokeWeight(battlefield.curUnit === type ? 4 : 2);
        p.fill(energy.canAfford(definition.cost) ? "#d7d7a5" : "#8a9276");
        p.rect(90, y, 110, 95, 10);
        p.image(sprites[type], 90, y - 10, 55, 55);
        p.noStroke();
        p.fill(35);
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(14);
        p.text(definition.name, 90, y + 24);
        p.text(
          run.placementReady(type)
            ? definition.cost + " Energy"
            : "Cooling down",
          90,
          y + 41,
        );
        p.pop();
      });
    }

    function drawWaveControls() {
      const { x, y, width, height } = waveButton;
      const phase = waves.getPhase();
      const ready = phase === "preparation" && !run.shopping;
      let label = "Start Wave";
      if (phase === "combat") label = "In Progress";
      if (phase === "rewards") label = "Choose Reward";
      if (run.shopping) label = "Shopping";
      if (phase === "paused") label = "Paused";
      if (phase === "victory") label = "Run Complete";
      p.push();
      p.noStroke();
      p.fill(255);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(19);
      p.text("Stage " + waves.getStage() + " / " + STAGE_COUNT, 90, 500);
      p.text("Wave " + waves.getWave() + " / " + WAVES_PER_STAGE, 90, 530);
      p.fill(ready ? "#ffdc32" : "#8a9276");
      p.rect(x, y, width, height, 10);
      p.fill(35);
      p.textSize(17);
      p.text(label, x + width / 2, y + height / 2);
      p.pop();
    }

    function isOverWaveButton() {
      const { x, y, width, height } = waveButton;
      return (
        p.mouseX >= x &&
        p.mouseX <= x + width &&
        p.mouseY >= y &&
        p.mouseY <= y + height
      );
    }

    function drawPlacedTowers() {
      for (const tower of battlefield.placedUnits) {
        const { x, y } = run.positionOf(tower);
        if (sprites[tower.type]) p.image(sprites[tower.type], x, y, 60, 60);
        else drawBug(p, tower.type, x, y, 60);
        const maxHealth = types[tower.type].durability;
        if (tower.health < maxHealth) {
          p.noStroke();
          p.fill(80);
          p.rect(x - 20, y - 36, 40, 5);
          p.fill(140, 230, 100);
          p.rect(x - 20, y - 36, (40 * tower.health) / maxHealth, 5);
        }
      }
    }

    function drawPreview() {
      const col = Math.floor((p.mouseX - boardX) / tileWidth);
      const row = Math.floor((p.mouseY - boardY) / tileHeight);
      if (
        battlefield.curUnit === null ||
        col < 0 ||
        col >= GAME_CONFIG.cols ||
        row < 0 ||
        row >= GAME_CONFIG.rows
      )
        return;
      if (sellButton.isSellingMode()) return;
      const { x, y } = run.positionOf({ row, col });
      const valid = run.canPlace(battlefield.curUnit, row, col);
      p.push();
      p.rectMode(p.CENTER);
      p.stroke(valid ? "#c8ffb5" : "#ff9e89");
      p.strokeWeight(3);
      p.fill(valid ? "rgba(44, 124, 73, .6)" : "rgba(106, 32, 46, .7)");
      p.rect(x, y, tileWidth - 4, tileHeight - 4, 5);
      if (valid) {
        p.tint(255, 150);
        const image = sprites[battlefield.curUnit];
        if (image) p.image(image, x, y, 60, 60);
        else drawBug(p, battlefield.curUnit, x, y, 56);
      } else {
        p.fill(255);
        p.noStroke();
        p.textAlign(p.CENTER, p.CENTER);
        p.textSize(28);
        p.text("×", x, y);
      }
      p.pop();
    }

    function drawSellButton() {
      // Draw the large button
      if (sellButton.isSellingMode() && sellButton.getActiveImage()) {
        p.image(sellButton.getActiveImage(), p.width - 45, 45, 70, 70);
      } else if (sellButton.getImage()) {
        p.image(sellButton.getImage(), p.width - 45, 45, 70, 70);
      }

      // Draw the small cursor icon
      if (sellButton.isSellingMode() && sellButton.getActiveImage()) {
        p.image(
          sellButton.getActiveImage(),
          p.mouseX + 18,
          p.mouseY + 18,
          25,
          25,
        );
      }
    }

    function drawSellRefund() {
      if (!sellButton.isSellingMode()) return;

      const col = Math.floor((p.mouseX - boardX) / tileWidth);
      const row = Math.floor((p.mouseY - boardY) / tileHeight);

      if (
        col < 0 ||
        col >= GAME_CONFIG.cols ||
        row < 0 ||
        row >= GAME_CONFIG.rows
      )
        return;

      const tower = battlefield.placedUnits.find(
        (tower) => tower.row === row && tower.col === col,
      );

      if (!tower) return;

      const refund = Math.floor(types[tower.type].cost * 0.5);

      p.push();
      p.fill(255);
      p.stroke(0);
      p.strokeWeight(3);
      p.textSize(16);
      p.textAlign(p.LEFT, p.TOP);
      p.text("Refund: " + refund + " Energy", p.mouseX + 20, p.mouseY + 40);
      p.pop();
    }

    function drawAliens() {
      for (const alien of aliens) {
        if (alien.defeated) continue;

        if (alien.type !== "basic") drawAlienBadge(p, alien);
        else if (alienImg)
          p.image(alienImg, alien.x, alien.y, alien.size, alien.size);

        const healthY = alien.y - alien.size / 2 - 7;
        p.push();
        p.rectMode(p.CENTER);
        p.noStroke();

        p.fill(80);
        p.rect(alien.x, healthY, 35, 5);

        const healthWidth = 35 * (alien.health / alien.maxHealth);

        p.fill(50, 220, 50);
        p.rect(alien.x - (35 - healthWidth) / 2, healthY, healthWidth, 5);

        p.pop();
      }
    }

    p.mousePressed = () => {
      if (!run.canBuild() || !imagesReady()) return;

      // Check if sell button was clicked
      if (p.mouseButton === p.LEFT && checkSellButtonClick()) {
        sellButton.toggleSellingMode();
        return;
      }

      if (p.mouseButton === p.LEFT && isOverWaveButton()) {
        startWave();
        return;
      }

      // Right-click cancels selling mode
      if (p.mouseButton === p.RIGHT) {
        sellButton.cancelSellingMode();
        battlefield.curUnit = null;
        return;
      }

      if (p.mouseButton !== p.LEFT) return;

      // Handle selling towers
      if (sellButton.isSellingMode()) {
        const col = Math.floor((p.mouseX - boardX) / tileWidth);
        const row = Math.floor((p.mouseY - boardY) / tileHeight);

        if (
          col < 0 ||
          col >= GAME_CONFIG.cols ||
          row < 0 ||
          row >= GAME_CONFIG.rows
        )
          return;

        const index = battlefield.placedUnits.findIndex(
          (tower) => tower.row === row && tower.col === col,
        );

        if (index === -1) return;

        const tower = battlefield.placedUnits[index];

        if (run.sell(tower)) sellButton.cancelSellingMode();

        return;
      }

      // DOM controls are handled by their own click listeners.
      if (
        p.mouseX < 0 ||
        p.mouseX >= p.width ||
        p.mouseY < 0 ||
        p.mouseY >= p.height
      )
        return;
      for (let index = 0; index < choices.length; index++) {
        const [type, definition] = choices[index];
        const cardY = 160 + index * 115;
        if (
          p.mouseX >= 35 &&
          p.mouseX <= 145 &&
          p.mouseY >= cardY - 47.5 &&
          p.mouseY <= cardY + 47.5
        ) {
          if (energy.canAfford(definition.cost)) battlefield.curUnit = type;
          return;
        }
      }
      const col = Math.floor((p.mouseX - boardX) / tileWidth);
      const row = Math.floor((p.mouseY - boardY) / tileHeight);
      if (
        col < 0 ||
        col >= GAME_CONFIG.cols ||
        row < 0 ||
        row >= GAME_CONFIG.rows
      )
        return;
      if (battlefield.curUnit !== null) {
        if (run.place(battlefield.curUnit, row, col))
          battlefield.curUnit = null;
        return;
      }
      if (waves.getPhase() === "preparation")
        view.inspect(
          battlefield.placedUnits.find(
            (tower) => tower.row === row && tower.col === col,
          ),
        );

      function checkSellButtonClick() {
        return (
          p.mouseX >= p.width - 80 &&
          p.mouseX <= p.width - 10 &&
          p.mouseY >= 10 &&
          p.mouseY <= 80
        );
      }
    };
  });

  const remove = game.remove.bind(game);
  game.remove = () => {
    view.destroy();
    remove();
  };
  return game;
}
