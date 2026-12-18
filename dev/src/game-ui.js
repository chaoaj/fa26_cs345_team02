import { defenderArt } from "./defender-art.js";
import { describeTower } from "./field-guide.js";
import { pixelUrl } from "./pixel-art.js";

const UI_ART = {
  energy: "../images/hearthmark/emerald.png",
  gold: "../images/hearthmark/gold_coin.png",
  gem: "../images/hearthmark/amethyst.png",
  basic: "../images/forest-ruins/moss_slime_portrait.png",
};
export const DEFENDER_KEYS = [..."1234567890-="];

export function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

export function action(
  label,
  activate,
  { className = "game-button", disabled = false, key = label } = {},
) {
  const node = element("button", className, label);
  node.type = "button";
  node.disabled = disabled;
  node.dataset.focusKey = key;
  node.addEventListener("click", activate);
  return node;
}

export function portrait(type, className = "pixel-icon") {
  const image = element("img", className);
  image.alt = "";
  image.draggable = false;
  image.src = Object.hasOwn(UI_ART, type)
    ? new URL(UI_ART[type], import.meta.url).href
    : (defenderArt[type] ?? pixelUrl(type));
  return image;
}

export function updateBalance(output, total, reducedMotion) {
  const value = String(total);
  const previous = output.value;
  if (previous === value) return;
  output.value = value;
  if (!previous || reducedMotion) return;
  for (const motion of output.getAnimations()) motion.cancel();
  output.animate(
    [
      {
        transform: "translateY(-2px)",
        color: total > Number(previous) ? "#fff5c1" : "#ffc19a",
      },
      { transform: "none" },
    ],
    { duration: 230, easing: "ease-out" },
  );
}

export function settingsControls(settings) {
  const options = element("div", "settings-options");
  const status = element("p", "menu-status");
  status.setAttribute("role", "status");
  for (const [key, name] of [
    ["sound", "Sound effects"],
    ["reduceMotion", "Reduce motion"],
    ["timedWaves", "Timed waves"],
  ]) {
    const label = element("label", "setting-row");
    const checkbox = element("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings.values[key];
    checkbox.addEventListener("change", () => {
      const saved = settings.change(key, checkbox.checked);
      status.textContent = saved ? "" : "Settings apply for this visit.";
    });
    label.append(element("span", "", name), checkbox);
    options.append(label);
  }
  options.append(status);
  return options;
}

export function fieldGuide() {
  const list = element("ol", "guide-steps");
  for (const [heading, detail] of [
    [
      "Build your line",
      "Choose a defender and an open tile. Energy pays for defenders, and Honey Hives gather Energy during combat.",
    ],
    [
      "Start combat",
      "Scout the incoming lanes or choose a tougher raid for bonus Gold. Press Start Wave when ready. A breach of the colony ends the run.",
    ],
    [
      "Get stronger",
      "Pick a reward after each wave. Before a boss wave, the merchant sells supplies and trades surplus Energy for Gold.",
    ],
    [
      "Manage defenders",
      "Select a placed defender to equip gems between waves or see its sell refund.",
    ],
    [
      "Pause and save",
      "Press P to pause or Esc to cancel a selection. Open the Game Menu to save your progress.",
    ],
  ]) {
    const item = element("li");
    item.append(element("strong", "", heading), element("p", "", detail));
    list.append(item);
  }
  return list;
}

function glyph(type) {
  const frame = element("span", "portrait");
  frame.append(portrait(type));
  return frame;
}

export function defenderCards(run, energy, select) {
  return Object.entries(run.types).map(([type, defender], index) => {
    const cooling = !run.placementReady(type);
    const affordable = energy.canAfford(defender.cost);
    const card = action(
      defender.name,
      (event) => select(type, event.detail === 0),
      {
        className: "defender-card",
        disabled: !run.canBuild(),
        key: type,
      },
    );
    card.dataset.role = defender.role;
    card.dataset.availability = cooling
      ? "cooling"
      : affordable
        ? "ready"
        : "unaffordable";
    card.setAttribute("aria-pressed", String(run.battlefield.curUnit === type));
    card.setAttribute("aria-label", "Select " + defender.name);
    const title = element("span", "defender-name", defender.name);
    const role = element("span", "defender-role", defender.role);
    const status = cooling
      ? "Cooling down"
      : !affordable
        ? "Low Energy"
        : defender.description;
    const summary = element("span", "defender-copy");
    summary.append(
      title,
      role,
      element("span", "defender-description", status),
    );
    const corner = element("span", "defender-price");
    corner.append(portrait("energy"), element("span", "", defender.cost));
    corner.id = "defender-cost-" + type;
    corner.setAttribute("aria-label", defender.cost + " Energy");
    card.replaceChildren(glyph(type), summary, corner);
    const shortcut = DEFENDER_KEYS[index];
    if (shortcut) {
      card.setAttribute("aria-keyshortcuts", shortcut);
      card.append(element("kbd", "defender-key", shortcut));
    }
    summary.id = "defender-info-" + type;
    card.setAttribute("aria-describedby", summary.id + " " + corner.id);
    return card;
  });
}

export function upgradeCards(run, energy, refresh) {
  return Object.entries(run.types).map(([type, defender]) => {
    const card = element("article", "workshop-card");
    const offer = run.upgradeOffer(type);
    const heading = element("div", "workshop-heading");
    heading.append(
      glyph(type),
      element("strong", "", defender.name + " · Level " + run.levels[type]),
    );
    card.append(heading, element("p", "muted", describeTower(defender)));
    if (!offer) {
      card.append(element("p", "workshop-max", "Max level"));
      return card;
    }
    card.append(
      element("p", "upgrade-preview", "Next: " + describeTower(offer.stats)),
    );
    const buy = action(
      "Level " + offer.level + " · " + offer.cost + " Gold",
      (event) => {
        if (event.detail > 1) return;
        if (run.upgrade(type, offer.level))
          refresh(defender.name + " upgraded.");
      },
      {
        disabled:
          run.waves.getPhase() !== "preparation" ||
          run.shopping ||
          energy.getGold() < offer.cost,
        key: type,
      },
    );
    buy.setAttribute("aria-label", "Upgrade " + defender.name);
    card.append(buy);
    return card;
  });
}

export function gemWorkshop(run, selected, inspect, sell, refresh) {
  const ui = [];
  const preparing = run.waves.getPhase() === "preparation" && !run.shopping;
  const picker = element("select", "tower-picker");
  picker.dataset.focusKey = "tower-picker";
  picker.setAttribute("aria-label", "Tower to equip or sell");
  picker.add(new Option("Choose a placed defender", ""));
  for (const tower of run.battlefield.placedUnits) {
    picker.add(
      new Option(
        run.types[tower.type].name +
          " · Lane " +
          (tower.row + 1) +
          ", tile " +
          (tower.col + 1),
        tower.id,
      ),
    );
  }
  picker.value = selected?.id ?? "";
  picker.addEventListener("change", () =>
    inspect(
      run.battlefield.placedUnits.find((tower) => tower.id === picker.value),
    ),
  );
  ui.push(picker);

  if (selected) {
    const defender = run.types[selected.type];
    const card = element("article", "workshop-card");
    const heading = element("div", "workshop-heading");
    heading.append(glyph(selected.type), element("strong", "", defender.name));
    const sockets = element("div", "gem-sockets");
    sockets.setAttribute(
      "aria-label",
      selected.gems.length +
        " of " +
        run.levels[selected.type] +
        " sockets filled",
    );
    for (let index = 0; index < run.levels[selected.type]; index++) {
      const gem = selected.gems[index];
      if (gem) {
        const remove = action(
          "Remove " + gem.name,
          () => {
            if (run.unequip(selected, gem.id))
              refresh(gem.name + " returned to inventory.");
          },
          {
            className: "gem-socket filled",
            disabled: !preparing,
            key: "remove-" + gem.id,
          },
        );
        remove.replaceChildren(
          portrait("gem"),
          element("span", "sr-only", "Remove " + gem.name),
        );
        remove.title = gem.description;
        sockets.append(remove);
      } else {
        sockets.append(element("span", "gem-socket empty", "◇"));
      }
    }
    card.append(
      heading,
      element("p", "muted", describeTower(defender)),
      sockets,
    );
    card.append(
      action(
        "Sell for " + Math.floor(defender.cost / 2) + " Energy",
        () => sell(selected),
        {
          className: "game-button sell-confirm",
          disabled: !run.canBuild(),
          key: "sell-defender",
        },
      ),
    );
    ui.push(card);
  }

  ui.push(element("h3", "workshop-label", "Gem inventory"));
  if (!run.inventory.length)
    ui.push(
      element("p", "muted", "Find gems in wave rewards or at the merchant."),
    );
  for (const gem of run.inventory) {
    const defender = selected && run.types[selected.type];
    const compatible =
      gem.stat === "income"
        ? defender?.production
        : defender?.projectileFireRate;
    const equip = action(
      gem.name + " · " + gem.description,
      () => {
        if (run.equip(selected, gem.id)) refresh(gem.name + " equipped.");
      },
      {
        className: "gem-option",
        disabled:
          !preparing ||
          !compatible ||
          selected.gems.length >= run.levels[selected.type],
        key: "equip-" + gem.id,
      },
    );
    equip.prepend(portrait("gem"));
    ui.push(equip);
  }
  if (!preparing) ui.push(element("p", "muted", "Equip gems between waves."));
  return ui;
}

export function offerCards(offers, { shopping, purchase, canBuy }) {
  const deck = element("div", "choice-deck");
  for (const offer of offers) {
    const art =
      offer.kind === "tower"
        ? offer.key
        : offer.kind === "passive"
          ? "upgrade"
          : offer.kind;
    const card = action(offer.name, () => purchase(offer), {
      className: "choice-card",
      disabled: shopping && !canBuy(offer),
      key: offer.kind + "-" + offer.key,
    });
    card.dataset.rarity = offer.rarity.toLowerCase();
    card.setAttribute(
      "aria-label",
      offer.name + (shopping ? " · " + offer.cost + " Gold" : ""),
    );
    card.replaceChildren(
      element("span", "choice-rarity", offer.rarity),
      glyph(art),
      element("strong", "choice-name", offer.name),
      element("span", "choice-description", offer.description),
      element(
        "span",
        "choice-action",
        shopping ? offer.cost + " Gold" : "Pick reward",
      ),
    );
    const price = card.lastElementChild;
    if (shopping && offer.listPrice > offer.cost)
      price.prepend(element("del", "old-price", offer.listPrice + " Gold"));
    price.setAttribute("aria-hidden", "true");
    deck.append(card);
  }
  return deck;
}
