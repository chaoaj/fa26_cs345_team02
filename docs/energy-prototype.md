# Energy and Gold

Start with **300 Energy and 0 Gold**. Choose a worm (attacker), cocoon (blocker),
or butterfly (economy) in the sidebar, then click an empty tile to spend 5 Energy.

- **During combat** you earn 2 Energy every 5 seconds. Each basic butterfly also earns
  10 Energy every 5 seconds it survives in combat. Pause freezes every timer.
- **Kills** award 5 Gold for a basic alien, 20 for an elite, and 100 for the final boss.
  Clear the entire wave, including any pending spawns or summons, for 10 more Gold.
- **Between waves** surviving towers heal. Open **Tower upgrades** to preview the
  next level for each type. Levels 2 and 3 cost 15 and 30 Gold. A purchase
  improves every copy you own and every copy you place later.
- **Selling** returns half the placement cost, rounded down. Aliens can damage
  any tower in their lane. A destroyed tower frees its tile and gives no refund.

Balance settings live in `src/config.js`, `src/towers.js`, and `src/aliens.js`.
Development has its own copies in `dev/src/`. Upgrades and future merchant
purchases use the wallet's `trySpendGold(cost)` operation.

## Original click-to-collect lab

Run `npm start` and open [the Energy lab](http://127.0.0.1:8080/index-dev.html?lab).
Place an economy tower, wait five seconds, then click **Collect 10 Energy**.
The lab uses its own balance. Open [the game](http://127.0.0.1:8080/index-dev.html)
to play with combat income.
