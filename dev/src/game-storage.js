import { validCheckpoint } from "./run-checkpoint.js";

// Keep the production page and the dev build on separate save slots.
const prefix = "bugs-vs-aliens:" + new URL("../", import.meta.url).pathname;
const saveKey = prefix + "save";
const settingsKey = prefix + "settings";
const saveVersion = 1;
const unavailable = "Browser storage is unavailable.";

export function readSave() {
  let raw;
  try {
    raw = window.localStorage.getItem(saveKey);
  } catch {
    return { error: unavailable };
  }
  if (raw === null) return {};
  try {
    const saved = JSON.parse(raw);
    if (
      saved?.version === saveVersion &&
      Number.isFinite(saved.savedAt) &&
      validCheckpoint(saved.run)
    )
      return { saved };
  } catch {
    // A damaged save must leave New Game available.
  }
  return { error: "This save could not be loaded." };
}

export function writeSave(run) {
  if (!validCheckpoint(run))
    return { error: "Could not save this part of the run." };
  try {
    window.localStorage.setItem(
      saveKey,
      JSON.stringify({ version: saveVersion, savedAt: Date.now(), run }),
    );
    return { message: "Game saved in this browser." };
  } catch {
    return {
      error: "Could not save. Check that browser storage is available.",
    };
  }
}

export function readSettings() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(settingsKey));
    if (saved) {
      return {
        sound: saved.sound === true,
        reduceMotion: saved.reduceMotion === true,
        timedWaves: saved.timedWaves === true,
      };
    }
    return {
      sound: window.sessionStorage.getItem("bugs-sound") === "on",
      reduceMotion: false,
      timedWaves: false,
    };
  } catch {
    return { sound: false, reduceMotion: false, timedWaves: false };
  }
}

export function writeSettings(settings) {
  try {
    window.localStorage.setItem(settingsKey, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
