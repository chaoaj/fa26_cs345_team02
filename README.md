# 🐛 Bugs vs. Aliens 👾

[Chao] - Dev url: https://chaoaj.github.io/fa26_cs345_team02/index-dev.html
Production url should be: https://chaoaj.github.io/fa26_cs345_team02/
This game should be using p5.js only and be deployed above
-----

Our team's p5.js game! New to coding websites? Start here. 💚

## 🤝 Meet Team 2

- Madison Jones
- Kevin Bermingham
- Daniel Colman
- Sean Nguyen
- Nathaniel Amazigo

## 🌱 1. Install the basics — just once

- **[Node.js 24 LTS](https://nodejs.org/en/download):** choose version **24**, your
  operating system, and the installer (**.msi** on Windows, **.pkg** on Mac).
  Run it with the default options. **npm comes with it** — no separate download
  or npm account needed. npm downloads our tools and runs our shortcuts.
- **[GitHub Desktop](https://desktop.github.com/):** install it and sign in to GitHub.
- **[VS Code](https://code.visualstudio.com/):** our recommended code editor.

Already installed these? Skip ahead!

## 🏡 2. Get the project ready — once per computer

1. In GitHub Desktop, choose **File → Clone repository → GitHub.com**.
   Select **fa26_cs345_team02** and click **Clone**. Clone it instead of downloading
   a ZIP so you can share changes with the team.
2. Open VS Code → **File → Open Folder** → choose the cloned project folder.
3. Choose **Terminal → New Terminal**. This is where you type commands.
4. Run each line below separately. Wait for one to finish before running the next:

```sh
node --version
npm --version
npm ci
npm run setup:browsers
```

The first two commands should print version numbers; Node should start with `v24.`.
The last two download the project tools and a test browser. They may take a minute.
You only need them again when dependencies change.

## 🎮 3. Launch the game

In that same terminal, run:

```sh
npm start
```

Open **[the development game](http://127.0.0.1:8080/index-dev.html)** in your browser.
Keep the terminal open while playing. Press **Ctrl+C** in it to stop the server
(on Mac too).

| Want to…                     | Use this                                                 |
| ---------------------------- | -------------------------------------------------------- |
| Work on the game             | Edit files in `dev/src/`, save, then refresh the browser |
| See the production sketch    | Open <http://127.0.0.1:8080/>; its code is `sketch.js`   |
| Open the standalone dev page | Open <http://127.0.0.1:8080/dev/>                        |

Development uses `dev/src/game.js`; production keeps `src/game.js` separately.
Pick **New Game** from the title screen or **Continue** to load your save.
Pick a defender in **Build**, then choose an empty tile. Open **Scout Wave** to
see where enemies will enter. A **Flank Raid** or **Armored Column** adds a
tougher formation and pays bonus Gold if you win. Press **Start Wave** when
ready, or turn on **Timed waves** in Settings for 30 seconds to prepare.

Honey Hives make Energy while you fight. The **Merchant** visits before
each boss wave with a discounted item and a one-time trade of 30 Energy
for 6 Gold.

Select a placed defender to equip gems during preparation or see its sell
refund. Use the shortcut on a defender card to pick it, **P** to pause, or
**Esc** to cancel placement. The **?** opens the field guide, and **♫** turns
on arcade sounds.

Open **Game Menu** and choose **Save Game** to save during a wave or between
waves. The game keeps one save in that browser. When you continue a saved
battle, it starts paused so you can look at the board before resuming.

The original click-to-collect demo is still available in the [Energy lab](docs/energy-prototype.md).

Want to split your code into more files? See [the tiny import guide](docs/game-code.md).

## 🚀 4. Share your changes

1. In GitHub Desktop, **Fetch origin**, then **Pull origin** if offered.
2. Choose **Current branch → New branch**, with a name like `yourname/game-board`.
3. Make your edits and try the game with `npm start`.
4. Open another terminal with **Terminal → New Terminal**, then run:

   ```sh
   npm run verify
   ```

5. If it passes, go to GitHub Desktop. Review your changed files, write a short
   summary like “Add the game board,” then click **Commit**.
6. Click **Publish branch** or **Push origin**, then **Create Pull Request**.
   A pull request asks the team to review your changes before merging them.

**Your little safety net 🛟:** committing automatically formats your staged files
and checks JavaScript with ESLint. Pushing also runs browser tests. GitHub repeats the checks
on your pull request. If something fails, fix it and try again.

## 🧰 Quick fixes

| What happened?                       | Try this                                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| `node` or `npm` isn't recognized     | Close and reopen VS Code after installing Node.js.                                      |
| PowerShell says `npm.ps1` cannot run | In the terminal dropdown, choose **Command Prompt** and open a new terminal.            |
| npm can't find `package.json`        | Open the cloned project folder in VS Code, then create a new terminal.                  |
| Formatting check failed              | Run `npm run format`, review the changes, and retry.                                    |
| Lint check failed                    | Read the filename and line number in the error. Fix that line; ask a teammate if stuck. |
| Browser executable is missing        | Run `npm run setup:browsers` again.                                                     |
| Port 8080 is already in use          | Stop the other `npm start` terminal with Ctrl+C, then retry.                            |
| Tools changed after pulling          | Run `npm ci` and `npm run setup:browsers` again.                                        |

Need the technical details? See [our checks guide](docs/quality-checks.md).
