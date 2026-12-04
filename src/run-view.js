import { STAGE_COUNT, WAVES_PER_STAGE } from "./waves.js";

function describeStats(tower) {
  const stats = [tower.durability + " HP"];
  if (tower.projectileDamage) {
    stats.push(
      tower.projectileDamage + " damage",
      "one shot every " + tower.projectileFireRate.intervalMs / 1000 + "s",
    );
  }
  if (tower.production)
    stats.push(
      "+" +
        tower.production.amount +
        " Energy every " +
        tower.production.intervalMs / 1000 +
        "s",
    );
  return stats.join(" · ");
}

export function createRunView(run, energy, start, pause) {
  const root = document.createElement("section");
  root.className = "run-panel";
  root.setAttribute("aria-label", "Battle controls");
  root.innerHTML = `
    <div class="run-controls">
      <strong>Energy <output aria-label="Energy balance"></output></strong>
      <strong>Gold <output aria-label="Gold balance"></output></strong>
      <button type="button" class="start">Start Wave</button>
      <button type="button" class="pause">Pause</button>
      <span role="status" aria-live="polite"></span>
    </div>
    <details><summary>Tower upgrades</summary><div class="upgrades"></div></details>`;
  document.body.prepend(root);
  const [energyOutput, goldOutput] = root.querySelectorAll("output");
  const startButton = root.querySelector(".start");
  const pauseButton = root.querySelector(".pause");
  const status = root.querySelector('[role="status"]');
  const offers = root.querySelector(".upgrades");
  startButton.addEventListener("click", start);
  pauseButton.addEventListener("click", pause);

  const cards = [];
  for (const [type, tower] of Object.entries(run.types)) {
    const card = document.createElement("div");
    const title = document.createElement("strong");
    const preview = document.createElement("p");
    const buy = document.createElement("button");
    buy.type = "button";
    buy.setAttribute("aria-label", "Upgrade " + tower.name);
    buy.addEventListener("click", (event) => {
      if (event.detail > 1) return;
      run.upgrade(type, Number(buy.value));
      update();
    });
    card.append(title, preview, buy);
    offers.append(card);
    cards.push({ type, title, preview, buy });
  }

  let previousState = "";
  function update() {
    const phase = run.waves.getPhase();
    const stage = run.waves.getStage();
    const wave = run.waves.getWave();
    const gold = energy.getGold();
    if (energyOutput.value !== String(energy.getBalance()))
      energyOutput.value = String(energy.getBalance());
    if (goldOutput.value !== String(gold)) goldOutput.value = String(gold);
    const state = [phase, stage, wave, gold, ...Object.values(run.levels)].join(
      "/",
    );
    if (state === previousState) return;
    previousState = state;
    const messages = {
      preparation: "Preparation",
      combat: "In combat",
      paused: "Paused",
      defeat: "Defeat. An alien breached the base. Refresh to try again.",
      victory: "Run complete!",
    };
    status.textContent = `Stage ${stage}/${STAGE_COUNT} · Wave ${wave}/${WAVES_PER_STAGE} · ${messages[phase]}`;
    startButton.disabled = phase !== "preparation";
    pauseButton.disabled = phase !== "combat" && phase !== "paused";
    pauseButton.textContent = phase === "paused" ? "Resume" : "Pause";
    for (const { type, title, preview, buy } of cards) {
      const current = run.types[type];
      const offer = run.upgradeOffer(type);
      title.textContent = current.name + " · Level " + run.levels[type];
      preview.textContent =
        describeStats(current) +
        (offer ? " → " + describeStats(offer.stats) : "");
      buy.textContent = offer
        ? "Level " + offer.level + " · " + offer.cost + " Gold"
        : "Maximum level";
      buy.value = offer ? String(offer.level) : "";
      buy.disabled = phase !== "preparation" || !offer || gold < offer.cost;
    }
  }
  const unsubscribe = energy.subscribe(update);
  return {
    update,
    destroy() {
      unsubscribe();
      root.remove();
    },
  };
}
