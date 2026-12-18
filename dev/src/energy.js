function requireEnergy(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a nonnegative safe integer.`);
  }
}

// Shared prototype economy. The caller owns tile validation and placement IDs.
export function createEnergySystem({
  initialEnergy,
  initialGold = 0,
  now = () => performance.now(),
}) {
  requireEnergy(initialEnergy, "Initial Energy");
  requireEnergy(initialGold, "Initial Gold");
  let balance = initialEnergy;
  let gold = initialGold;

  const towers = new Map();

  const listeners = new Set();
  const notify = () => listeners.forEach((listener) => listener());

  function canAfford(cost) {
    requireEnergy(cost, "Cost");
    return balance >= cost;
  }

  // Shared spending operation; false means no balance change.
  function trySpend(cost) {
    if (!canAfford(cost)) return false;
    balance -= cost;
    notify();
    return true;
  }

  function addEnergy(amount) {
    requireEnergy(amount, "Collected Energy");
    requireEnergy(balance + amount, "Resulting balance");
    balance += amount;
    notify();
  }

  function addGold(amount) {
    requireEnergy(amount, "Gold reward");
    requireEnergy(gold + amount, "Resulting Gold");
    gold += amount;
    notify();
  }

  // Used by type upgrades and by future merchant purchases.
  function trySpendGold(cost) {
    requireEnergy(cost, "Gold cost");
    if (gold < cost) return false;
    gold -= cost;
    notify();
    return true;
  }

  // Call after validating the location. Reusing an ID never spends twice.
  function placeTower(id, definition) {
    if (!id.trim()) throw new Error("Placement needs a nonempty ID.");
    if (towers.has(id)) return false;
    const { name, cost, production } = definition;
    requireEnergy(cost, "Tower cost");
    if (production) {
      if (
        !Number.isFinite(production.intervalMs) ||
        production.intervalMs <= 0
      ) {
        throw new RangeError(
          "Collection interval must be positive and finite.",
        );
      }
      requireEnergy(production.amount, "Production amount");
    }
    if (!canAfford(cost)) return false;
    // Copy settings so later edits cannot change an already placed tower's cycle.
    const settings = {
      name,
      cost,
      ...(production && { production: { ...production } }),
    };
    towers.set(id, {
      id,
      definition: settings,
      readyAt: production ? now() + production.intervalMs : null,
    });
    return trySpend(cost);
  }

  function collect(id) {
    const tower = towers.get(id);
    const production = tower?.definition.production;
    if (!tower || !production || tower.readyAt === null) return false;
    const time = now();
    if (time < tower.readyAt) return false;
    requireEnergy(balance + production.amount, "Resulting balance");
    // Consume readiness before notifying anyone: even repeated clicks pay once.
    tower.readyAt = time + production.intervalMs;
    addEnergy(production.amount);
    return true;
  }

  function getTowers() {
    const time = now();
    return [...towers.values()].map(({ id, definition, readyAt }) => ({
      id,
      name: definition.name,
      energyAmount: definition.production?.amount ?? 0,
      remainingMs: readyAt === null ? null : Math.max(0, readyAt - time),
      ready: readyAt !== null && time >= readyAt,
    }));
  }

  // Subscribe to balance/placement changes; read time readiness via getTowers.
  function subscribe(listener) {
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }

  function removeTower(id) {
    if (!towers.has(id)) return false;

    towers.delete(id);
    notify();

    return true;
  }

  function reset() {
    balance = initialEnergy;
    gold = initialGold;
    towers.clear();
    notify();
  }

  function restoreRun({ energy, gold: savedGold }, placements) {
    requireEnergy(energy, "Saved Energy");
    requireEnergy(savedGold, "Saved Gold");
    const restored = placements.map(({ id, name, cost }) => {
      requireEnergy(cost, "Saved tower cost");
      return [id, { id, definition: { name, cost }, readyAt: null }];
    });
    balance = energy;
    gold = savedGold;
    towers.clear();
    for (const [id, tower] of restored) towers.set(id, tower);
    notify();
  }

  return {
    reset,
    restoreRun,
    getBalance: () => balance,
    getGold: () => gold,
    addGold,
    trySpendGold,
    canAfford,
    trySpend,
    addEnergy,
    placeTower,
    collect,
    getTowers,
    subscribe,
    removeTower,
  };
}
