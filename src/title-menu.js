import {
  action,
  element,
  fieldGuide,
  portrait,
  settingsControls,
} from "./game-ui.js";
import { WAVES_PER_STAGE } from "./waves.js";

function savedProgress({ wave, shopping }) {
  const stage = Math.ceil(wave.waveNumber / WAVES_PER_STAGE);
  const number = ((wave.waveNumber - 1) % WAVES_PER_STAGE) + 1;
  const phase = shopping
    ? "Merchant"
    : {
        preparation: "Preparing",
        combat: "Battle",
        paused: "Battle",
        rewards: "Reward ready",
      }[wave.phase];
  return `Stage ${stage} · Wave ${number} · ${phase}`;
}

export function createTitleMenu(settings, { newGame, continueGame }) {
  const root = element("main", "game-shell title-shell");
  const scene = element("div", "title-scene");
  const intro = element("header", "title-intro");
  const name = element("h1", "title-name");
  const bugs = element("span", "", "Bugs ");
  bugs.append(element("small", "", "vs."));
  name.append(bugs, element("em", "", "Aliens"));
  intro.append(name, element("p", "title-subtitle", "Defend Colony Glade"));
  const defenders = element("div", "title-defenders");
  defenders.setAttribute("aria-hidden", "true");
  defenders.append(portrait("butterfly"), portrait("worm"), portrait("cocoon"));
  intro.append(defenders);

  const panel = element("section", "title-panel framed-panel");
  const nav = element("nav", "title-actions");
  nav.setAttribute("aria-label", "Main menu");
  const start = action("New Game", newGame, {
    className: "game-button primary",
  });
  const resume = action("Continue", continueGame, { disabled: true });
  const saveLine = element("p", "title-save");
  saveLine.id = "title-save";
  resume.setAttribute("aria-describedby", saveLine.id);
  const status = element("p", "menu-status");
  status.setAttribute("role", "status");

  const dialog = element("dialog", "game-dialog title-dialog");
  dialog.setAttribute("aria-labelledby", "title-dialog-heading");

  function openPanel(label, icon, content) {
    const heading = element("header", "dialog-heading");
    const text = element("h2", "", label);
    text.id = "title-dialog-heading";
    heading.append(portrait(icon), text);
    const back = action("Back", () => dialog.close());
    dialog.replaceChildren(heading, content, back);
    dialog.showModal();
  }

  const preferences = action("Settings", () =>
    openPanel("Settings", "upgrade", settingsControls(settings)),
  );
  const guide = action("How to Play", () =>
    openPanel("How to Play", "brand", fieldGuide()),
  );
  const secondary = element("div", "title-secondary");
  secondary.append(preferences, guide);
  panel.append(nav, status);
  scene.append(intro, panel);
  root.append(scene, dialog);
  document.body.prepend(root);

  return {
    show({ saved, error }) {
      const hasSave = Boolean(saved);
      root.hidden = false;
      start.classList.toggle("primary", !hasSave);
      resume.classList.toggle("primary", hasSave);
      resume.disabled = !hasSave;
      saveLine.textContent = hasSave
        ? savedProgress(saved.run)
        : "No saved game";
      status.textContent = error ?? "";
      nav.replaceChildren(
        ...(hasSave ? [resume, saveLine, start] : [start, resume, saveLine]),
        secondary,
      );
      (hasSave ? resume : start).focus({ preventScroll: true });
    },
    hide() {
      if (dialog.open) dialog.close();
      root.hidden = true;
    },
    destroy() {
      root.remove();
    },
  };
}
