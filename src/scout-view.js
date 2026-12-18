import { ALIEN_TYPES } from "./aliens.js";
import { describeWave } from "./field-guide.js";
import { action, element } from "./game-ui.js";
import { waveChallenges } from "./wave-challenges.js";

export function scoutReport(waves, rows, choose) {
  const choices = element("div", "scout-choices");
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", "Wave formation");
  for (const [key, option] of Object.entries(
    waveChallenges(waves.getStage(), rows),
  )) {
    const button = action(option.name, () => choose(key), {
      className: "scout-option",
      key: "scout-" + key,
    });
    button.setAttribute("aria-pressed", String(key === waves.getChallenge()));
    button.setAttribute("aria-label", option.name);
    const detail = option.reinforcements
      ? `${option.reinforcements} extra ${ALIEN_TYPES[option.type].name}s in ${option.lanes.length > 1 ? "lanes" : "lane"} ${option.lanes.map((lane) => lane + 1).join(" and ")}`
      : "Base formation";
    button.append(
      element("span", "scout-detail", detail),
      element(
        "span",
        "scout-bonus",
        option.bonusGold
          ? "+" + option.bonusGold + " Gold on clear"
          : "Regular payout",
      ),
    );
    choices.append(button);
  }

  const formation = waves.getFormation();
  const forecast = Array.from({ length: rows }, () => ({
    count: 0,
    boss: false,
  }));
  for (const { lane, type } of formation) {
    forecast[lane].count++;
    if (ALIEN_TYPES[type].boss) forecast[lane].boss = true;
  }
  const lanes = element("ul", "scout-lanes");
  lanes.setAttribute("aria-label", "Incoming enemies by lane");
  for (const [index, { count, boss }] of forecast.entries()) {
    const item = element("li");
    item.append(
      element("span", "", "Lane " + (index + 1)),
      element("strong", "", count),
    );
    if (boss) item.append(element("em", "", "Boss"));
    lanes.append(item);
  }
  const roster = element("ul", "scout-roster");
  for (const summary of describeWave(formation))
    roster.append(element("li", "", summary));
  return [choices, lanes, roster];
}
