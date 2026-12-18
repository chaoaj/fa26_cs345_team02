import { UNLOCKABLE_TOWERS } from "./towers.js";

export const GEMS = {
  ruby: {
    name: "Ruby",
    description: "+2 shot damage",
    stat: "damage",
    amount: 2,
  },
  amber: {
    name: "Amber",
    description: "15% shorter firing interval",
    stat: "haste",
    amount: 0.15,
  },
  frost: {
    name: "Frost gem",
    description: "Shots slow for 2 extra seconds",
    stat: "slowMs",
    amount: 2000,
  },
  jade: {
    name: "Jade",
    description: "+3 Energy per production cycle",
    stat: "income",
    amount: 3,
  },
};

const RARITY_WEIGHT = {
  Common: 50,
  Uncommon: 30,
  Rare: 15,
  Epic: 8,
  Legendary: 3,
};
export const PASSIVES = [
  {
    key: "shot",
    name: "Sharp instincts",
    description: "+1 damage to all shots",
    rarity: "Uncommon",
  },
  {
    key: "income",
    name: "Tap the roots",
    description: "+2 Energy per fixed combat payout",
    rarity: "Uncommon",
  },
  {
    key: "bounty",
    name: "Colony bounty",
    description: "+2 Gold per alien defeated",
    rarity: "Rare",
  },
];

function draw(pool, random) {
  if (!pool.length) return undefined;
  const total = pool.reduce((sum, item) => sum + RARITY_WEIGHT[item.rarity], 0);
  let roll = random() * total;
  const index = pool.findIndex(
    (item) => (roll -= RARITY_WEIGHT[item.rarity]) < 0,
  );
  return pool.splice(index, 1)[0];
}

export function createOffers({
  types,
  upgradeOffer,
  passives,
  wave,
  random,
  gold,
  shop = false,
}) {
  const unlocks = Object.entries(UNLOCKABLE_TOWERS)
    .filter(([key]) => !Object.hasOwn(types, key))
    .map(([key, tower]) => ({
      kind: "tower",
      key,
      name: tower.name,
      description: tower.description,
      rarity: tower.rarity,
      cost: 22,
    }));
  // Preserve one new high-rarity option for each remaining non-final boss.
  const guaranteesRemaining = 4 - Math.floor((wave - 1) / 3);
  const milestoneReward = !shop && wave % 3 === 0 && wave < 15;
  const gems = Object.entries(GEMS).map(([key, gem]) => ({
    kind: "gem",
    key,
    name: gem.name,
    description: gem.description,
    rarity: "Uncommon",
    cost: 12,
  }));
  const upgrades = Object.entries(types).flatMap(([key, tower]) => {
    const offer = upgradeOffer(key);
    return offer
      ? [
          {
            kind: "upgrade",
            key,
            level: offer.level,
            name: tower.name + " level " + offer.level,
            description:
              "Upgrade every current and future copy and open another gem socket.",
            rarity: "Uncommon",
            cost: offer.cost,
          },
        ]
      : [];
  });
  const supplies = [
    {
      kind: "energy",
      key: "energy",
      name: "Energy cache",
      description: "+20 Energy",
      amount: 20,
      rarity: "Common",
      cost: 7,
    },
    {
      kind: "energy",
      key: "large-energy",
      name: "Energy bundle",
      description: "+45 Energy",
      amount: 45,
      rarity: "Common",
      cost: 15,
    },
    {
      kind: "gold",
      key: "gold",
      name: "Gold cache",
      description: "+18 Gold",
      amount: 18,
      rarity: "Common",
    },
  ];
  const pool = [
    ...gems,
    ...upgrades,
    ...(unlocks.length > guaranteesRemaining ? unlocks : []),
    ...supplies.filter((item) => !shop || item.kind === "energy"),
    ...(!shop
      ? PASSIVES.filter(({ key }) => !passives.has(key)).map((item) => ({
          ...item,
          kind: "passive",
        }))
      : []),
  ];
  const offers = [];
  const openingReward =
    !shop && wave === 1 && unlocks.length > guaranteesRemaining;
  if (milestoneReward || openingReward) {
    const candidates = milestoneReward
      ? unlocks
      : unlocks.filter(({ key }) => UNLOCKABLE_TOWERS[key].openingReward);
    const guaranteed = draw(candidates, random);
    if (guaranteed) {
      offers.push(guaranteed);
      const index = pool.indexOf(guaranteed);
      if (index >= 0) pool.splice(index, 1);
    }
  }
  if (shop) {
    // Scale a small supply offer down to what the player can pay on entry.
    const starter = pool.findIndex(({ key }) => key === "energy");
    const supply = pool.splice(starter, 1)[0];
    offers.push({ ...supply, cost: Math.min(supply.cost, gold) });
  }
  while (offers.length < 3) offers.push(draw(pool, random));
  if (shop) {
    const featured = offers[1];
    offers[1] = {
      ...featured,
      listPrice: featured.cost,
      cost: Math.ceil(featured.cost * 0.75),
    };
    offers.push({
      kind: "exchange",
      key: "sell-energy",
      name: "Trade Energy",
      description: "Sell surplus Energy for Gold.",
      rarity: "Common",
      cost: 30,
      amount: 6,
    });
  }
  return offers;
}
