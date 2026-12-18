import { ALIEN_TYPES } from "./aliens.js";
import { FIELD } from "./battlefield-art.js";
import { GAME_CONFIG } from "./config.js";
import { describeWave } from "./field-guide.js";
import {
  action,
  DEFENDER_KEYS,
  defenderCards,
  element,
  fieldGuide,
  gemWorkshop,
  offerCards,
  portrait,
  settingsControls,
  updateBalance,
  upgradeCards,
} from "./game-ui.js";
import { scoutReport } from "./scout-view.js";
import { canShootLane } from "./towers.js";
import { STAGE_COUNT, WAVES_PER_STAGE } from "./waves.js";

const PANELS = {
  build: "Defenders",
  upgrades: "Upgrades",
  gems: "Gem inventory",
};
const { rows, cols } = GAME_CONFIG;

function markup() {
  return `
    <header class="game-header">
      <div class="game-brand">
        <span class="brand-badge"></span>
        <h1>Bugs <span>vs.</span> <em>Aliens</em></h1>
      </div>
      <div class="game-wallet">
        <div class="resource energy">
          <span class="resource-icon"></span>
          <div><span>Energy</span><output aria-label="Energy balance"></output></div>
        </div>
        <div class="resource gold">
          <span class="resource-icon"></span>
          <div><span>Gold</span><output aria-label="Gold balance"></output></div>
        </div>
        <button type="button" class="icon-button sound" aria-label="Enable sound" title="Enable sound">♫</button>
        <button type="button" class="icon-button help" aria-label="How to play" title="How to play">?</button>
        <button type="button" class="icon-button session-menu" aria-label="Game Menu" title="Game Menu">☰</button>
      </div>
    </header>
    <div class="game-layout">
      <section class="battle-station framed-panel" aria-labelledby="field-title">
        <div class="battle-header">
          <div>
            <span class="phase-tag"></span>
            <h2 id="field-title">Colony Glade</h2>
          </div>
          <div class="wave-meter">
            <span class="stage-count"></span>
            <div class="wave-count"></div>
            <ol class="wave-markers" aria-label="Waves in this stage">
              <li></li><li></li><li></li>
            </ol>
            <span class="wave-clock" role="timer" hidden></span>
          </div>
        </div>
        <div class="battle-surface" data-artwork="loading">
          <div class="lane-labels" aria-hidden="true"></div>
          <div class="cell-grid" role="group" aria-label="Battlefield tiles" aria-describedby="grid-instructions"></div>
          <p id="grid-instructions" class="sr-only">Use the arrow keys to move across lanes and tiles. Press Enter or Space to use a tile.</p>
          <div class="map-legend" aria-hidden="true"><span>Colony</span><span>Alien rift</span></div>
          <div class="boss-stack" aria-label="Boss health"></div>
        </div>
        <div class="battle-console">
          <div class="encounter">
            <span class="encounter-icon"></span>
            <div class="encounter-copy">
              <details class="incoming-detail">
                <summary><strong>Incoming wave</strong><span class="encounter-line"></span></summary>
                <ul></ul>
              </details>
              <div class="combat-detail" hidden><strong></strong><span></span></div>
            </div>
          </div>
          <div class="wave-actions">
            <button type="button" class="game-button scout">Scout Wave</button>
            <button type="button" class="game-button merchant" hidden>Merchant</button>
            <button type="button" class="game-button pause" title="Pause (P)" hidden>Pause</button>
            <button type="button" class="game-button primary start"><span aria-hidden="true">▶</span> Start Wave</button>
          </div>
        </div>
        <div class="battle-status sr-only" role="status"></div>
      </section>
      <aside class="workbench framed-panel" aria-labelledby="workbench-title">
        <header class="workbench-header">
          <span class="workbench-icon"></span>
          <div><h2 id="workbench-title">Defenders</h2><p class="workbench-count"></p></div>
        </header>
        <nav class="workbench-nav" aria-label="Defender controls">
          <button type="button" data-panel="build" aria-pressed="true">Build</button>
          <button type="button" data-panel="upgrades" aria-pressed="false">Upgrades</button>
          <button type="button" data-panel="gems" aria-pressed="false">Gems <span class="gem-count"></span></button>
        </nav>
        <div class="workbench-content" aria-label="Defender options"></div>
        <section class="lane-tools" aria-labelledby="coverage-title">
          <h3 id="coverage-title">Lane coverage</h3>
          <div class="coverage-lanes"></div>
          <p class="coverage-caption">Shooters covering each lane</p>
        </section>
        <footer class="workbench-footer">
          <p class="field-feedback" aria-live="polite">Pick a defender, then an open tile.</p>
          <button type="button" class="game-button sell-tool" aria-pressed="false">Sell</button>
        </footer>
      </aside>
    </div>
    <footer class="game-footer">
      <span><kbd>1</kbd>–<kbd>0</kbd> Quick pick <kbd>P</kbd> Pause <kbd>Esc</kbd> Cancel</span>
      <span><i></i> Protect the colony</span>
    </footer>
    <dialog class="game-dialog" aria-label="Run decisions"></dialog>`;
}

function replaceKeepingFocus(node, elements) {
  const active = document.activeElement;
  const key = node.contains(active) && active.dataset.focusKey;
  node.replaceChildren(...elements);
  if (key) {
    [...node.querySelectorAll("button:not(:disabled), select")]
      .find((control) => control.dataset.focusKey === key)
      ?.focus({ preventScroll: true });
  }
}

export function createRunView(initialRun, energy, controls) {
  let run = initialRun;
  let panel = "build";
  let inspected;
  let hovering;
  let focused;
  let sellMode = false;
  let visible = false;
  let overlay = "";
  let backsTo = "";
  let previousPhase = "";
  let dialogKind = "";
  let lastWave = 0;
  let tradeFeedback = "";
  const summaries = new Map();
  const root = element("main", "game-shell");
  root.innerHTML = markup();
  root.hidden = true;
  document.body.classList.add("game-mode");
  document.body.prepend(root);
  const get = (selector) => root.querySelector(selector);
  const surface = get(".battle-surface");
  const grid = get(".cell-grid");
  const workbench = get(".workbench-content");
  const dialog = get(".game-dialog");
  const startButton = get(".start");
  const pauseButton = get(".pause");
  const shopButton = get(".merchant");
  const scoutButton = get(".scout");
  const waveClock = get(".wave-clock");
  const feedback = get(".field-feedback");
  const sellTool = get(".sell-tool");
  const laneTools = get(".lane-tools");
  const incoming = get(".incoming-detail");
  const combat = get(".combat-detail");
  const panelButtons = [...root.querySelectorAll("[data-panel]")];
  const status = get(".battle-status");

  get(".brand-badge").append(portrait("brand"));
  get(".workbench-icon").append(portrait("brand"));
  get(".energy .resource-icon").append(portrait("energy"));
  get(".gold .resource-icon").append(portrait("gold"));
  get(".encounter-icon").append(portrait("basic"));
  const [energyOutput, goldOutput] = root.querySelectorAll("output");
  const soundButton = get(".sound");

  surface.style.setProperty(
    "--field-ratio",
    FIELD.width + " / " + FIELD.height,
  );
  grid.style.inset = [
    FIELD.y / FIELD.height,
    1 - (FIELD.x + FIELD.gridWidth) / FIELD.width,
    1 - (FIELD.y + FIELD.gridHeight) / FIELD.height,
    FIELD.x / FIELD.width,
  ]
    .map((n) => n * 100 + "%")
    .join(" ");
  grid.style.setProperty("--columns", String(cols));
  grid.style.setProperty("--rows", String(rows));
  const laneLabels = get(".lane-labels");
  laneLabels.style.top = (FIELD.y / FIELD.height) * 100 + "%";
  laneLabels.style.height = (FIELD.gridHeight / FIELD.height) * 100 + "%";
  for (let row = 0; row < rows; row++)
    laneLabels.append(element("span", "", row + 1));

  function towerAt({ row, col }) {
    return run.battlefield.placedUnits.find(
      (tower) => tower.row === row && tower.col === col,
    );
  }

  function announce(message, tone = "") {
    feedback.textContent = message;
    feedback.dataset.tone = tone;
  }

  function idleHint() {
    return run.waves.getPhase() === "combat"
      ? "Build or inspect while defenders fight."
      : "Pick a defender, then an open tile.";
  }

  function cancelSelection() {
    run.battlefield.curUnit = null;
    sellMode = false;
    inspected = undefined;
    announce(idleHint());
    update();
  }

  function choosePanel(value) {
    panel = value;
    update();
  }

  function select(type, useKeyboard = false) {
    if (!run.canBuild()) return;
    if (run.battlefield.curUnit === type) {
      cancelSelection();
      return;
    }
    inspected = undefined;
    sellMode = false;
    run.battlefield.curUnit = type;
    panel = "build";
    const tower = run.types[type];
    const label = !energy.canAfford(tower.cost)
      ? tower.name + " needs " + tower.cost + " Energy."
      : tower.name + " selected. Choose an open tile.";
    announce(label);
    update();
    if (useKeyboard) focusCell(focused?.index ?? 0);
  }

  function inspect(tower) {
    run.battlefield.curUnit = null;
    inspected = tower;
    if (tower) {
      panel = "gems";
      const defender = run.types[tower.type];
      const refund = Math.floor(defender.cost / 2);
      announce(
        sellMode
          ? defender.name + " refunds " + refund + " Energy."
          : defender.name +
              " · Lane " +
              (tower.row + 1) +
              ", tile " +
              (tower.col + 1),
      );
    } else announce(idleHint());
    update();
  }

  function sell(tower) {
    const defender = run.types[tower.type];
    if (!run.sell(tower)) return;
    inspected = undefined;
    sellMode = false;
    announce(
      "Sold " +
        defender.name +
        " · +" +
        Math.floor(defender.cost / 2) +
        " Energy.",
      "good",
    );
    controls.sound.play("claim");
    update();
  }

  function activate(cell, keepSelecting) {
    if (!run.canBuild()) return;
    const type = run.battlefield.curUnit;
    const tower = towerAt(cell);
    if (!type) {
      if (sellMode && !tower) {
        announce("Choose an occupied tile to sell.", "bad");
        return;
      }
      if (!tower) {
        inspected = undefined;
        announce("Pick a defender from the Build tab first.");
        update();
      } else inspect(tower);
      return;
    }
    if (!run.place(type, cell.row, cell.col)) {
      const message = tower
        ? "That tile is occupied."
        : !energy.canAfford(run.types[type].cost)
          ? "You need more Energy."
          : "That defender is cooling down.";
      announce(message, "bad");
      controls.sound.play("blocked");
      update();
      return;
    }
    if (!keepSelecting) run.battlefield.curUnit = null;
    controls.placed(cell);
    controls.sound.play("build");
    announce(run.types[type].name + " deployed.", "good");
    update();
  }

  const cells = Array.from({ length: rows * cols }, (_, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const button = element("button", "field-tile");
    const cell = { row, col, button, index };
    button.type = "button";
    button.tabIndex = index === 0 ? 0 : -1;
    button.dataset.row = row;
    button.dataset.col = col;
    button.addEventListener("pointerenter", () => {
      hovering = cell;
      highlight();
    });
    button.addEventListener("pointerleave", () => {
      hovering = undefined;
      highlight();
    });
    button.addEventListener("focus", () => {
      focused = cell;
      highlight();
    });
    button.addEventListener("blur", highlight);
    button.addEventListener("click", (event) => activate(cell, event.shiftKey));
    grid.append(button);
    return cell;
  });

  function focusCell(index) {
    for (const cell of cells)
      cell.button.tabIndex = cell.index === index ? 0 : -1;
    cells[index].button.focus({ preventScroll: true });
  }

  const coverage = Array.from({ length: rows }, (_, row) => {
    const target = action(
      "",
      () => {
        const firstOpen = cells.find(
          (cell) => cell.row === row && !towerAt(cell),
        );
        focusCell(firstOpen?.index ?? row * cols);
        surface.scrollIntoView({ block: "nearest" });
      },
      { className: "coverage-marker", key: "lane-" + row },
    );
    const count = element("strong");
    target.append(element("span", "", row + 1), count);
    get(".coverage-lanes").append(target);
    return { target, count };
  });

  function currentTile() {
    if (hovering) return hovering;
    return focused?.button.matches(":focus-visible") ? focused : undefined;
  }

  function highlight() {
    const active = currentTile();
    const type = run.battlefield.curUnit;
    const activeTower = active && towerAt(active);
    for (const cell of cells) {
      let state = "";
      if (run.canBuild() && cell === active) {
        if (type)
          state = run.canPlace(type, cell.row, cell.col) ? "ready" : "invalid";
        else if (activeTower) state = sellMode ? "sell" : "inspect";
      }
      if (cell.button.dataset.target !== state)
        cell.button.dataset.target = state;
    }
  }

  function renderGrid() {
    for (const cell of cells) {
      const tower = towerAt(cell);
      const label =
        "Lane " +
        (cell.row + 1) +
        ", tile " +
        (cell.col + 1) +
        ": " +
        (tower ? run.types[tower.type].name : "empty");
      if (cell.button.getAttribute("aria-label") !== label)
        cell.button.setAttribute("aria-label", label);
      cell.button.dataset.selected = String(
        Boolean(tower && inspected === tower),
      );
      cell.button.disabled = !run.canBuild();
    }
    highlight();
  }

  function keyboard(event) {
    if (
      !visible ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.defaultPrevented ||
      event.target instanceof HTMLSelectElement
    )
      return;
    const offsets = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const index = focused?.index ?? 0;
    if (grid.contains(event.target) && Object.hasOwn(offsets, event.key)) {
      event.preventDefault();
      const [vertical, horizontal] = offsets[event.key];
      const row = Math.min(rows - 1, Math.max(0, cells[index].row + vertical));
      const col = Math.min(
        cols - 1,
        Math.max(0, cells[index].col + horizontal),
      );
      focusCell(row * cols + col);
      return;
    }
    if (event.repeat) return;
    if (dialog.open) {
      if (dialogKind === "paused" && event.key.toLowerCase() === "p") {
        event.preventDefault();
        controls.pause();
      }
      return;
    }
    const shortcut = DEFENDER_KEYS.indexOf(event.key);
    if (shortcut >= 0) {
      const type = Object.keys(run.types)[shortcut];
      if (type) {
        event.preventDefault();
        select(type, true);
      }
    } else if (event.key === "Escape") cancelSelection();
    else if (
      event.key.toLowerCase() === "p" &&
      run.waves.getPhase() === "combat"
    )
      controls.pause();
    else if (
      event.code === "Space" &&
      event.target === document.body &&
      !startButton.disabled
    ) {
      event.preventDefault();
      controls.start();
    }
  }

  function refresh(message) {
    announce(message, "good");
    controls.sound.play("claim");
    update();
  }

  function renderPanel(phase) {
    const identity = JSON.stringify([
      panel,
      phase,
      run.shopping,
      run.levels,
      run.battlefield.curUnit,
      Object.keys(run.types).map((type) => [
        run.placementReady(type),
        energy.canAfford(run.types[type].cost),
      ]),
      panel === "upgrades" ? energy.getGold() : "",
      ...(panel === "gems"
        ? [
            inspected?.id,
            run.inventory.map((gem) => gem.id),
            run.battlefield.placedUnits.map((tower) => [
              tower.id,
              tower.gems.map((gem) => gem.id),
            ]),
          ]
        : []),
    ]);
    if (summaries.get("panel") === identity) return;
    summaries.set("panel", identity);
    get("#workbench-title").textContent = PANELS[panel];
    laneTools.hidden = panel !== "build";
    for (const selected of panelButtons)
      selected.setAttribute(
        "aria-pressed",
        String(selected.dataset.panel === panel),
      );
    const options = {
      build: () => defenderCards(run, energy, select),
      upgrades: () => upgradeCards(run, energy, refresh),
      gems: () => gemWorkshop(run, inspected, inspect, sell, refresh),
    };
    replaceKeepingFocus(workbench, options[panel]());
  }

  function renderCoverage() {
    const shooters = Array(rows).fill(0);
    for (const tower of run.battlefield.placedUnits) {
      const type = run.types[tower.type];
      for (let row = 0; row < rows; row++)
        if (canShootLane(type, tower.row, row)) shooters[row]++;
    }
    coverage.forEach(({ target, count }, row) => {
      const value = shooters[row];
      count.textContent = value || "–";
      target.disabled = !run.canBuild();
      target.dataset.defended = String(Boolean(value));
      target.setAttribute(
        "aria-label",
        "Focus lane " +
          (row + 1) +
          ", " +
          value +
          (value === 1 ? " shooter" : " shooters"),
      );
    });
  }

  function renderBosses() {
    const bosses = run.aliens.filter(
      (alien) => ALIEN_TYPES[alien.type].boss && !alien.defeated,
    );
    const identity = bosses
      .map((boss) => boss.id + ":" + Math.ceil(boss.health))
      .join("/");
    if (summaries.get("boss") === identity) return;
    summaries.set("boss", identity);
    get(".boss-stack").replaceChildren(
      ...bosses.map((boss) => {
        const indicator = element("div", "boss-meter");
        const title = boss.name + " · Lane " + (boss.lane + 1);
        const bar = element("progress");
        bar.max = boss.maxHealth;
        bar.value = boss.health;
        bar.setAttribute("aria-label", title + " health");
        indicator.title = ALIEN_TYPES[boss.type].trait;
        indicator.append(element("strong", "", title), bar);
        return indicator;
      }),
    );
  }

  function getDialogKind(phase) {
    if (overlay) return overlay;
    if (run.shopping) return "shop";
    if (["rewards", "paused", "victory", "defeat"].includes(phase))
      return phase;
    return "";
  }

  function closeOptionalDialog() {
    if (overlay === "settings" || overlay === "leave") {
      overlay = backsTo;
      backsTo = "";
    } else if (overlay) overlay = "";
    else if (run.shopping) run.closeShop();
    else if (run.waves.getPhase() === "paused") controls.pause();
    update();
  }

  function openMenu() {
    if (run.waves.getPhase() === "combat") {
      controls.pause();
      return;
    }
    overlay = "menu";
    update();
  }

  function openSubmenu(name) {
    backsTo = overlay;
    overlay = name;
    update();
  }

  function renderDialog(phase) {
    const kind = getDialogKind(phase);
    const stock =
      kind === "shop"
        ? JSON.stringify([
            run.stock.map((offer) => offer.key),
            energy.getGold(),
            energy.getBalance(),
          ])
        : "";
    const detail = kind === "scout" ? run.waves.getChallenge() : stock;
    const key = kind + ":" + detail;
    if (summaries.get("dialog") === key) return;
    summaries.set("dialog", key);
    if (!kind) {
      if (dialog.open) dialog.close();
      dialogKind = "";
      return;
    }
    const change = dialogKind !== kind;
    dialogKind = kind;
    dialog.dataset.screen = kind;
    const icon = {
      help: "brand",
      menu: "brand",
      settings: "upgrade",
      leave: "brand",
      scout: "upgrade",
      paused: "brand",
      shop: "gold",
      rewards: "gem",
      victory: "gold",
      defeat: "basic",
    }[kind];
    const title = {
      help: "How to play",
      menu: "Game Menu",
      settings: "Settings",
      leave: "Return to Main Menu?",
      scout: "Scout Report",
      paused: "Battle paused",
      shop: "Merchant",
      rewards: "Wave cleared!",
      victory: "Victory!",
      defeat: "Defeat",
    }[kind];
    const header = element("header", "dialog-heading");
    header.append(portrait(icon), element("h2", "", title));
    const content = [header];
    const close = (label) =>
      action(label, closeOptionalDialog, { className: "game-button primary" });

    if (kind === "help") {
      content.push(fieldGuide(), close("Dismiss instructions"));
    } else if (kind === "scout") {
      content.push(
        element("p", "dialog-copy", "Choose the formation for the next wave."),
        ...scoutReport(run.waves, rows, (challenge) => {
          if (run.chooseChallenge(challenge)) update();
        }),
        close("Back to Game"),
      );
    } else if (kind === "settings") {
      content.push(settingsControls(controls.settings), close("Back"));
    } else if (kind === "menu" || kind === "paused" || kind === "leave") {
      const notice = element("p", "menu-status");
      notice.setAttribute("role", "status");
      const menuActions = element("div", "session-actions");
      const save = (quit = false) => {
        const result = controls.save();
        if (quit && !result.error) controls.mainMenu();
        else notice.textContent = result.error ?? result.message;
      };
      if (kind === "leave") {
        content.push(
          element("p", "dialog-copy", "Save this run to continue it later."),
        );
        menuActions.append(
          action("Save & Return", () => save(true), {
            className: "game-button primary",
          }),
          action("Return Without Saving", controls.mainMenu),
          action("Back", closeOptionalDialog),
        );
      } else {
        menuActions.append(
          close(kind === "paused" ? "Resume" : "Back to Game"),
          action("Save Game", () => save()),
          action("Settings", () => openSubmenu("settings")),
          action("Main Menu", () => openSubmenu("leave")),
        );
      }
      content.push(menuActions, notice);
    } else if (kind === "rewards" || kind === "shop") {
      const shopping = kind === "shop";
      const exchange =
        shopping && run.stock.find(({ kind }) => kind === "exchange");
      const offers = shopping
        ? run.stock.filter(({ kind }) => kind !== "exchange")
        : run.rewards;
      const balance =
        energy.getBalance() + " Energy · " + energy.getGold() + " Gold";
      const bonus = run.waves.getChallengeBonus();
      content.push(
        element(
          "p",
          "dialog-copy",
          shopping ? balance : "Choose one reward for the next wave.",
        ),
      );
      if (!shopping && bonus)
        content.push(
          element(
            "p",
            "raid-earned",
            "+" + bonus + " Gold earned for clearing the raid",
          ),
        );
      const purchase = (offer) => {
        const success = shopping ? run.buy(offer) : run.chooseReward(offer);
        if (!success) return;
        if (shopping) {
          tradeFeedback =
            offer.kind === "exchange"
              ? `Traded ${offer.cost} Energy for ${offer.amount} Gold.`
              : "Purchased " + offer.name + ".";
        }
        refresh(shopping ? tradeFeedback : "Claimed " + offer.name + ".");
      };
      const deck = offerCards(offers, {
        shopping,
        canBuy: run.canBuy,
        purchase,
      });
      if (change) deck.dataset.entering = "";
      if (offers.length) content.push(deck);
      if (exchange) {
        const trade = element("div", "merchant-trade");
        const terms = element("div");
        terms.append(
          element("h3", "", "Resource Exchange"),
          element("p", "", `${exchange.cost} Energy → ${exchange.amount} Gold`),
        );
        const tradeButton = action("Trade Energy", () => purchase(exchange), {
          disabled: !run.canBuy(exchange),
        });
        tradeButton.setAttribute(
          "aria-label",
          `Trade ${exchange.cost} Energy for ${exchange.amount} Gold`,
        );
        trade.append(terms, tradeButton);
        content.push(trade);
      }
      if (shopping) {
        const notice = element("p", "menu-status", tradeFeedback);
        notice.setAttribute("role", "status");
        content.push(notice);
      }
      const menu = element("div", "dialog-actions");
      if (shopping) menu.append(close("Leave shop"));
      menu.append(action("Game Menu", openMenu));
      content.push(menu);
    } else {
      content.push(
        element(
          "p",
          "dialog-copy",
          phase === "victory"
            ? "The colony is safe."
            : "An alien breached the colony.",
        ),
      );
      const stats = element("div", "result-stats");
      for (const [label, number] of [
        ["Waves survived", run.stats.wavesSurvived],
        ["Enemies defeated", run.stats.enemiesDefeated],
        ["Tower types acquired", run.stats.towersAcquired],
      ]) {
        const tile = element("div");
        tile.append(element("strong", "", number), element("span", "", label));
        stats.append(tile);
      }
      content.push(stats);
      const menu = element("div", "dialog-actions");
      menu.append(
        action("New Run", controls.restart, {
          className: "game-button primary",
        }),
        action("Main Menu", controls.mainMenu),
      );
      content.push(menu);
    }
    const hadFocus = dialog.contains(document.activeElement);
    replaceKeepingFocus(dialog, content);
    if (!dialog.open) dialog.showModal();
    if (change || (hadFocus && !dialog.contains(document.activeElement)))
      dialog
        .querySelector("button:not(:disabled)")
        ?.focus({ preventScroll: true });
  }

  function renderWave(phase) {
    const waveNumber = run.waves.getWaveNumber();
    const wave = run.waves.getWave();
    const stage = run.waves.getStage();
    const stateLabel = run.shopping
      ? "Shopping"
      : {
          preparation: "Preparation",
          combat: "In combat",
          paused: "Paused",
          rewards: "Choose a reward",
          victory: "Run complete!",
          defeat: "Defeat. An alien breached the base.",
        }[phase];
    if (lastWave !== waveNumber) {
      lastWave = waveNumber;
      incoming.open = false;
      get(".stage-count").textContent = "Stage " + stage + " / " + STAGE_COUNT;
      get(".wave-count").textContent = "Wave " + wave + " / " + WAVES_PER_STAGE;
      [...root.querySelectorAll(".wave-markers li")].forEach((mark, index) => {
        mark.dataset.stage =
          index + 1 < wave
            ? "cleared"
            : index + 1 === wave
              ? "current"
              : "future";
        mark.setAttribute(
          "aria-label",
          "Wave " +
            (index + 1) +
            (index === WAVES_PER_STAGE - 1 ? ", boss" : ""),
        );
      });
    }
    const formationKey = waveNumber + ":" + run.waves.getChallenge();
    if (summaries.get("formation") !== formationKey) {
      summaries.set("formation", formationKey);
      const formation = run.waves.getFormation();
      const description = describeWave(formation);
      get(".encounter-line").textContent =
        description.length === 1
          ? description[0]
          : formation.length +
            " aliens · " +
            description.length +
            " enemy types";
      incoming
        .querySelector("ul")
        .replaceChildren(...description.map((text) => element("li", "", text)));
    }
    const combined =
      "Stage " +
      stage +
      "/" +
      STAGE_COUNT +
      " · Wave " +
      wave +
      "/" +
      WAVES_PER_STAGE +
      " · " +
      stateLabel;
    if (status.textContent !== combined) status.textContent = combined;
    const phaseTag = get(".phase-tag");
    const phaseText =
      phase === "defeat"
        ? "Defeat"
        : phase === "victory"
          ? "Victory"
          : stateLabel;
    if (phaseTag.textContent !== phaseText) phaseTag.textContent = phaseText;
    root.dataset.phase = phase;
    const preparing = phase === "preparation" && !run.shopping;
    startButton.disabled = !preparing;
    startButton.hidden = !preparing;
    pauseButton.hidden = phase !== "combat";
    shopButton.hidden = !preparing || wave !== WAVES_PER_STAGE;
    scoutButton.hidden = !preparing;
    waveClock.hidden = !preparing || !controls.settings.values.timedWaves;
    if (!waveClock.hidden) {
      const seconds = Math.ceil(run.preparationMs / 1000);
      const text = "Wave starts in 0:" + String(seconds).padStart(2, "0");
      if (waveClock.textContent !== text) {
        waveClock.textContent = text;
        waveClock.dataset.urgent = String(seconds <= 5);
      }
    }
    incoming.hidden = !preparing;
    combat.hidden = preparing;
    if (!preparing) {
      const alive = run.aliens.length + run.waves.getPendingCount();
      const title = phase === "combat" ? "Wave in progress" : phaseText;
      const summary =
        phase === "combat" || phase === "paused"
          ? alive + " aliens remaining"
          : "";
      if (combat.firstElementChild.textContent !== title)
        combat.firstElementChild.textContent = title;
      if (combat.lastElementChild.textContent !== summary)
        combat.lastElementChild.textContent = summary;
    }
  }

  function update() {
    if (!visible) return;
    const phase = run.waves.getPhase();
    if (phase !== previousPhase) {
      previousPhase = phase;
      if (!run.canBuild()) {
        run.battlefield.curUnit = null;
        sellMode = false;
      }
    }
    if (inspected && !run.battlefield.placedUnits.includes(inspected))
      inspected = undefined;
    const balance = energy.getBalance();
    const reducedMotion = controls.settings.reducedMotion();
    updateBalance(energyOutput, balance, reducedMotion);
    updateBalance(goldOutput, energy.getGold(), reducedMotion);
    soundLabel();
    const count = Object.keys(run.types).length + " available";
    if (get(".workbench-count").textContent !== count)
      get(".workbench-count").textContent = count;
    const gemCount = run.inventory.length ? String(run.inventory.length) : "";
    if (get(".gem-count").textContent !== gemCount)
      get(".gem-count").textContent = gemCount;
    sellTool.disabled = !run.canBuild();
    sellTool.setAttribute("aria-pressed", String(sellMode));
    const sellLabel = sellMode ? "Cancel sell" : "Sell";
    if (sellTool.textContent !== sellLabel) sellTool.textContent = sellLabel;
    renderWave(phase);
    renderBosses();
    const gridKey = JSON.stringify([
      run.canBuild(),
      inspected?.id,
      run.battlefield.curUnit,
      run.battlefield.placedUnits.map((tower) => tower.id),
      run.placementReady(run.battlefield.curUnit),
      balance,
    ]);
    if (summaries.get("grid") !== gridKey) {
      summaries.set("grid", gridKey);
      renderGrid();
      renderCoverage();
    }
    renderPanel(phase);
    renderDialog(phase);
  }

  function setRun(nextRun) {
    run = nextRun;
    panel = "build";
    inspected = undefined;
    hovering = undefined;
    focused = undefined;
    overlay = "";
    backsTo = "";
    sellMode = false;
    lastWave = 0;
    tradeFeedback = "";
    previousPhase = "";
    summaries.clear();
    for (const cell of cells) cell.button.tabIndex = cell.index === 0 ? 0 : -1;
    announce(idleHint());
    update();
    if (!dialog.open) startButton.focus({ preventScroll: true });
  }

  startButton.addEventListener("click", controls.start);
  pauseButton.addEventListener("click", controls.pause);
  scoutButton.addEventListener("click", () => {
    overlay = "scout";
    update();
  });
  shopButton.addEventListener("click", () => {
    if (run.openShop()) {
      tradeFeedback = "";
      controls.sound.play("open");
    }
    update();
  });
  get(".help").addEventListener("click", () => {
    overlay = "help";
    if (run.waves.getPhase() === "combat") controls.pause();
    update();
  });
  get(".session-menu").addEventListener("click", openMenu);
  function soundLabel() {
    const soundOn = controls.sound.enabled;
    if (soundButton.getAttribute("aria-pressed") === String(soundOn)) return;
    const label = soundOn ? "Mute sound" : "Enable sound";
    soundButton.setAttribute("aria-label", label);
    soundButton.setAttribute("aria-pressed", String(soundOn));
    soundButton.title = label;
  }
  soundLabel();
  soundButton.addEventListener("click", () => {
    controls.settings.change("sound", !controls.sound.enabled);
    soundLabel();
  });
  sellTool.addEventListener("click", () => {
    if (sellMode) {
      cancelSelection();
      return;
    }
    run.battlefield.curUnit = null;
    sellMode = true;
    announce("Choose a defender to preview its refund.");
    highlight();
    update();
  });
  for (const tab of panelButtons)
    tab.addEventListener("click", () => choosePanel(tab.dataset.panel));
  grid.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    cancelSelection();
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeOptionalDialog();
  });
  window.addEventListener("keydown", keyboard);

  return {
    surface,
    update,
    setRun,
    setVisible(value) {
      visible = value;
      root.hidden = !value;
      if (!value && dialog.open) dialog.close();
      if (!value) dialogKind = "";
    },
    get suspended() {
      return Boolean(overlay);
    },
    get buildingPreview() {
      const cell = currentTile();
      const type = run.battlefield.curUnit;
      return cell && type && run.canPlace(type, cell.row, cell.col)
        ? { row: cell.row, col: cell.col, type }
        : undefined;
    },
    destroy() {
      window.removeEventListener("keydown", keyboard);
      root.remove();
      document.body.classList.remove("game-mode");
    },
  };
}
