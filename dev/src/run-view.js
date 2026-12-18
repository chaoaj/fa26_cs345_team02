import { ALIEN_TYPES } from "./aliens.js";
import { describeTower, describeWave } from "./field-guide.js";
import { STAGE_COUNT, WAVES_PER_STAGE } from "./waves.js";

function button(label, onClick, disabled = false) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.disabled = disabled;
  element.addEventListener("click", onClick);
  return element;
}

function paragraph(text) {
  const element = document.createElement("p");
  element.textContent = text;
  return element;
}

export function createRunView(run, energy, { start, pause, restart, select }) {
  const root = document.createElement("section");
  root.className = "run-panel";
  root.setAttribute("aria-label", "Battle controls");
  root.innerHTML = `
    <div class="run-controls">
      <strong>Energy <output aria-label="Energy balance"></output></strong>
      <strong>Gold <output aria-label="Gold balance"></output></strong>
      <button type="button" class="start">Start Wave</button>
      <button type="button" class="pause">Pause</button>
      <button type="button" class="merchant" hidden>Visit merchant</button>
      <span role="status" aria-live="polite"></span>
    </div>
    <div class="boss-status" aria-label="Boss health"></div>
    <section class="run-decision" aria-label="Run decisions" hidden></section>
    <details class="guide" open><summary>How to play</summary>
      <p>Pick a defender, then click an empty tile to spend Energy. Start each wave when ready.
      Earn Gold in battle and spend it on upgrades or at the merchant. During preparation,
      select an existing tower or use Gem inventory to fit gems. Use the sell icon to preview
      a refund and click the tower to sell. Pause to take a break. If an alien crosses the
      colony's base line, the run ends.</p>
      <button type="button" class="dismiss-guide">Dismiss instructions</button>
    </details>
    <details class="incoming" open><summary>Incoming wave</summary><ul></ul></details>
    <details><summary>Tower pool</summary><div class="upgrades pool"></div></details>
    <details><summary>Tower upgrades</summary><div class="upgrades upgrade-cards"></div></details>
    <details><summary>Gem inventory</summary><div class="gems"></div></details>`;
  document.body.prepend(root);
  const [energyOutput, goldOutput] = root.querySelectorAll("output");
  const startButton = root.querySelector(".start");
  const pauseButton = root.querySelector(".pause");
  const shopButton = root.querySelector(".merchant");
  const status = root.querySelector('[role="status"]');
  const bossStatus = root.querySelector(".boss-status");
  const decisions = root.querySelector(".run-decision");
  const incoming = root.querySelector(".incoming");
  const pool = root.querySelector(".pool");
  const upgrades = root.querySelector(".upgrade-cards");
  const gems = root.querySelector(".gems");
  const guide = root.querySelector(".guide");
  const guideHidden = sessionStorage.getItem("bugs-guide-dismissed") === "yes";
  guide.open = !guideHidden;
  root.querySelector(".dismiss-guide").addEventListener("click", () => {
    guide.open = false;
    sessionStorage.setItem("bugs-guide-dismissed", "yes");
  });
  startButton.addEventListener("click", start);
  pauseButton.addEventListener("click", pause);
  shopButton.addEventListener("click", () => {
    run.openShop();
    update();
  });

  let selectedTower;
  let previousState = "";
  let previousBossStatus = "";

  function renderTowers(preparing, gold) {
    pool.replaceChildren();
    upgrades.replaceChildren();
    for (const [type, tower] of Object.entries(run.types)) {
      const card = document.createElement("article");
      card.append(
        button(
          tower.name + " · " + tower.cost + " Energy",
          () => select(type),
          !run.canBuild() || !energy.canAfford(tower.cost),
        ),
        paragraph(
          tower.role +
            " · " +
            describeTower(tower) +
            (run.placementReady(type) ? "" : " · Placement cooling down"),
        ),
        paragraph(tower.description),
      );
      pool.append(card);
      const upgrade = document.createElement("article");
      const offer = run.upgradeOffer(type);
      const title = document.createElement("strong");
      title.textContent = tower.name + " · Level " + run.levels[type];
      const buy = button(
        offer
          ? "Level " + offer.level + " · " + offer.cost + " Gold"
          : "Maximum level",
        () => {
          run.upgrade(type, offer.level);
          update();
        },
        !preparing || !offer || gold < offer.cost,
      );
      buy.setAttribute("aria-label", "Upgrade " + tower.name);
      upgrade.append(
        title,
        paragraph(
          describeTower(tower) +
            (offer ? " → " + describeTower(offer.stats) : ""),
        ),
        buy,
      );
      upgrades.append(upgrade);
    }
  }

  function renderGems(preparing) {
    gems.replaceChildren();
    const picker = document.createElement("select");
    picker.setAttribute("aria-label", "Tower to equip");
    picker.add(new Option("Choose a placed tower", ""));
    const towers = run.battlefield.placedUnits;
    for (const tower of towers) {
      picker.add(
        new Option(
          run.types[tower.type].name +
            " · lane " +
            (tower.row + 1) +
            ", tile " +
            (tower.col + 1),
          tower.id,
        ),
      );
    }
    picker.value = selectedTower?.id ?? "";
    picker.addEventListener("change", () =>
      inspect(towers.find((tower) => tower.id === picker.value)),
    );
    gems.append(picker);
    if (!preparing)
      gems.append(paragraph("Equip or remove gems during preparation."));
    if (selectedTower) {
      const tower = selectedTower;
      gems.append(
        paragraph(
          tower.gems.length + " / " + run.levels[tower.type] + " sockets used",
        ),
      );
      for (const gem of tower.gems) {
        gems.append(
          button(
            "Remove " + gem.name,
            () => {
              run.unequip(tower, gem.id);
              update();
            },
            !preparing,
          ),
        );
      }
    }
    if (run.inventory.length === 0)
      gems.append(paragraph("No unequipped gems."));
    for (const gem of run.inventory) {
      const tower = selectedTower;
      const stats = tower && run.types[tower.type];
      const compatible =
        gem.stat === "income" ? stats?.production : stats?.projectileFireRate;
      gems.append(
        button(
          gem.name + " · " + gem.description,
          () => {
            run.equip(tower, gem.id);
            update();
          },
          !preparing ||
            !tower ||
            !compatible ||
            tower.gems.length >= run.levels[tower.type],
        ),
      );
    }
  }

  function renderDecisions(phase) {
    decisions.replaceChildren();
    decisions.hidden =
      !run.shopping && !["rewards", "victory", "defeat"].includes(phase);
    if (decisions.hidden) return;
    const heading = document.createElement("h2");
    heading.textContent = run.shopping
      ? "Merchant"
      : {
          rewards: "Choose one reward",
          victory: "Victory! The colony is safe.",
          defeat: "Defeat",
        }[phase];
    decisions.append(heading);
    if (phase === "defeat" || phase === "victory") {
      const { wavesSurvived, enemiesDefeated, towersAcquired } = run.stats;
      decisions.append(
        paragraph(
          `Waves survived: ${wavesSurvived} · Enemies defeated: ${enemiesDefeated} · Tower types acquired: ${towersAcquired}`,
        ),
        button("New Run", restart),
      );
      return;
    }
    const cards = document.createElement("div");
    cards.className = "upgrades";
    for (const offer of run.shopping ? run.stock : run.rewards) {
      const card = document.createElement("article");
      const shopping = run.shopping;
      card.append(
        button(
          offer.name + (shopping ? " · " + offer.cost + " Gold" : ""),
          () => {
            if (shopping) run.buy(offer);
            else run.chooseReward(offer);
            update();
          },
          shopping && !run.canBuy(offer),
        ),
        paragraph(offer.rarity + " · " + offer.description),
      );
      cards.append(card);
    }
    decisions.append(cards);
    if (run.shopping)
      decisions.append(
        button("Leave shop", () => {
          run.closeShop();
          update();
        }),
      );
  }

  function inspect(tower) {
    selectedTower = tower;
    if (tower) root.querySelector(".gems").parentElement.open = true;
    update();
  }

  function update() {
    const phase = run.waves.getPhase();
    const stage = run.waves.getStage();
    const wave = run.waves.getWave();
    const gold = energy.getGold();
    const balance = energy.getBalance();
    if (energyOutput.value !== String(balance))
      energyOutput.value = String(balance);
    if (goldOutput.value !== String(gold)) goldOutput.value = String(gold);
    const bosses = run.aliens.filter(
      (alien) => ALIEN_TYPES[alien.type].boss && !alien.defeated,
    );
    const bossText = bosses
      .map(
        (boss) =>
          `${boss.name} · Lane ${boss.lane + 1} · ${Math.ceil(boss.health)}/${boss.maxHealth} HP · ${ALIEN_TYPES[boss.type].trait}`,
      )
      .join(" | ");
    if (bossText !== previousBossStatus) {
      bossStatus.textContent = bossText;
      previousBossStatus = bossText;
    }
    if (!run.battlefield.placedUnits.includes(selectedTower))
      selectedTower = undefined;
    const state = JSON.stringify([
      phase,
      stage,
      wave,
      gold,
      balance,
      run.shopping,
      run.stock.map(({ key }) => key),
      run.rewards.map(({ key }) => key),
      run.levels,
      Object.keys(run.types).map(run.placementReady),
      selectedTower?.id,
      run.inventory.map(({ id }) => id),
      run.battlefield.placedUnits.map(({ id, gems }) => [
        id,
        gems.map((gem) => gem.id),
      ]),
    ]);
    if (state === previousState) return;
    previousState = state;
    const messages = {
      preparation: run.shopping ? "Shopping" : "Preparation",
      combat: "In combat",
      paused: "Paused",
      rewards: "Choose a reward",
      defeat: "Defeat. An alien breached the base.",
      victory: "Run complete!",
    };
    const message = `Stage ${stage}/${STAGE_COUNT} · Wave ${wave}/${WAVES_PER_STAGE} · ${messages[phase]}`;
    if (status.textContent !== message) status.textContent = message;
    const preparing = phase === "preparation" && !run.shopping;
    startButton.disabled = !preparing;
    shopButton.hidden = !preparing || wave !== WAVES_PER_STAGE;
    pauseButton.disabled = phase !== "combat" && phase !== "paused";
    pauseButton.textContent = phase === "paused" ? "Resume" : "Pause";
    if (
      preparing &&
      incoming.dataset.wave !== String(run.waves.getWaveNumber())
    ) {
      incoming.dataset.wave = String(run.waves.getWaveNumber());
      incoming.querySelector("ul").replaceChildren(
        ...describeWave(run.waves.getFormation()).map((description) => {
          const li = document.createElement("li");
          li.textContent = description;
          return li;
        }),
      );
    }
    incoming.hidden = !preparing;
    renderTowers(preparing, gold);
    renderGems(preparing);
    renderDecisions(phase);
  }

  return { update, inspect, destroy: () => root.remove() };
}
