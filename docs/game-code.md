# 🧩 One game, many files

`sketch.js` starts the production game. `dev/sketch.js` starts the development
pages. Their game modules are separate to follow the class's development and
production workflow. Work in `dev/` first, then promote finished work separately.

```text
sketch.js                  ← production entry
  └─ src/game.js           ← production game
dev/sketch.js              ← development entry
  ├─ dev/src/game.js       ← game loop
  ├─ dev/src/run-view.js   ← HUD, board controls, and screens
  ├─ dev/src/battlefield-art.js ← p5 drawing for the battlefield
  └─ dev/src/run.js        ← gameplay rules
```

The examples below explain the production starter's imports. Use the same
pattern inside `dev/src/`; see [the Energy guide](energy-prototype.md) for its API.

## Export it, then import it

`src/config.js` shares a value using `export`:

```js
export const GAME_CONFIG = {
  width: 400,
  height: 400,
  backgroundColor: 220,
};
```

`src/game.js` uses it with `import`:

```js
import { GAME_CONFIG } from "./config.js";
```

`sketch.js` imports a function and calls it to start the game:

```js
import { createGame } from "./src/game.js";

export const game = createGame();
```

The browser loads imported files automatically. You only need the entry file in
HTML, with `type="module"`. Keep the `.js` extension and use paths relative to
the file doing the import: `./` means this folder; `../` means one folder up.
Launch with `npm start` so the browser can load the modules through the server.

## Add your next file

For example, create `src/enemy.js`:

```js
export function drawEnemy(p) {
  p.circle(100, 100, 30);
}
```

Then in `src/game.js`, import it at the top:

```js
import { drawEnemy } from "./enemy.js";
```

Call it **inside** `p.draw`, after the background:

```js
p.draw = () => {
  p.background(GAME_CONFIG.backgroundColor);
  drawEnemy(p);
};
```

We use p5's **instance mode**: `p` is your drawing toolkit, so write
`p.circle(...)`, `p.createCanvas(...)`, and `p.mouseX`. Pass `p` to another file
when it needs to draw. No type annotations are required; use ordinary JavaScript.

As features grow, add files such as `board.js`, `tower.js`, and `enemy.js` under
`src/`. Imports work like ordinary JavaScript imports in React; this setup runs
them directly in the browser, without a build step.

References: [JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
and [p5 instance mode](https://p5js.org/reference/p5/p5/).

## Pixel-art interface

The game uses wood frames, buttons, tabs, slots, and currency icons from
Cole Foster’s [Hearthmark](https://colefoster.itch.io/hearthmark-rpg-ui) v1.2.
Use the existing button classes to get the normal, hover, pressed, and
disabled art. The CSS uses the pack’s 9-slice margins so corners stay crisp
as buttons and panels resize.

The forest creatures and small scenery props come from Cole Foster’s
[Voxel Forest Ruins](https://colefoster.itch.io/voxel-forest-ruins-pack) v1.1.
Both packs are CC0. The game ships the sprites it uses under `images/` and
`dev/images/`. Each creature sheet contains the left-facing frames with a
shared ground anchor. `forest-sprites.js` maps the sheets and the pack’s
frame timings to game enemy types. `battlefield-art.js` reads movement, hits,
and attack cooldowns from the running game to choose the pose.

Animation and button feedback take inspiration from Pixel Frog’s
[Tiny Swords](https://pixelfrog-assets.itch.io/tiny-swords).

The six sprites in `images/defenders/` and `dev/images/defenders/` were
created for this project with the built-in image tool. The Seed Spitter
winds up and recoils, the Bark Beetle braces, and the Honey Hive shows
workers bringing in honey as Energy. The three new specialists can appear
in rewards and at the merchant. The first wave offers one specialist so
players can try a new tactic early.

`towers.js` defines the roster and stats, `projectiles.js` handles lane
targeting and piercing shots, and `defender-art.js` draws the sprites and
projectile effects. Separate production and combat roles take inspiration
from [The King Is Watching](https://store.steampowered.com/app/2753900/The_King_is_Watching/).
The bundled Pixelify Sans and DM Sans fonts include their licenses under
`fonts/` and `dev/fonts/`.

## The title menu and saves

`title-menu.js` shows New Game, Continue, and Settings. `game-storage.js`
keeps one versioned save per build in the current browser. The two dev
pages share a save, and the production page has its own.

`run.js` records the wallet, board, upgrades, inventory, wave schedule, and
open rewards or merchant offers. `run-checkpoint.js` validates the save and
recreates live enemies and shots. Loading a fight restores it paused.

## Wave scouting and the merchant

`waves.js` holds the base formations. `wave-challenges.js` adds flanking
Scouts or a column of Shellbacks to the formation the player previews.
Clear the whole raid to earn its bonus Gold. Timed waves give 30 seconds to
prepare. The clock holds in game menus, at the merchant, and in a hidden tab.

The merchant rolls new stock before each boss wave. One item is discounted,
and each visit lets the player trade 30 Energy for 6 Gold once. Opening the
same shop again preserves purchases and trade availability.

These mechanics adapt the risk and reward of wave planning and the separate
roles of buying supplies and trading surplus resources in The King Is
Watching. [Wave prophecy](https://thekingiswatching.wiki.gg/wiki/Prophecy),
[Trader](https://thekingiswatching.wiki.gg/wiki/Trader), and
[Market](https://thekingiswatching.wiki.gg/wiki/Market).

The new backdrop lives at `images/background/colony-glade.webp` and
`dev/images/background/colony-glade.webp`. It was generated with the built-in
image tool and encoded locally as WebP.

> Use case: stylized-concept. Asset type: a wide pixel-art battlefield background for the original Bugs vs. Aliens tower-defense game, viewed overhead at a shallow 3/4 angle. Single full-bleed image. At the far left edge a hollow mossy tree stump with a tiny amber-lit insect burrow entrance, at the far right edge a small broken violet alien portal embedded in dark roots. Ferns, tiny honey-colored mushrooms, wildflowers and roots frame the outer edges. Between them, the central 78% of the width is an absolutely open, long, flat rectangular mossy forest clearing with subdued olive and deep forest-green values. It occupies the middle 76% of the height and will have an exact 10-column by 5-row game grid composited over it later. Give the clearing a quiet, medium-dark green surface, soft subtle foliage texture, and no obstacles. Tree silhouettes and forest details arranged along the top and bottom borders. Deep forest emeralds, warm honey-gold lights on the left, cool muted violet-blue light on the right. Crisp handcrafted 32-bit pixel art, rich pixel clustering and readable shapes, retro arcade scale, original environment. Compose for an extra-wide 2:1 centered crop, so essential landmarks and the clearing remain intact when the outer top and bottom are cropped. No UI, no grid lines, no signs or labels, no lettering, no frame, no characters, no watermark.
