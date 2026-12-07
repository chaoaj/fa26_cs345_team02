# Sprint 4 Review and Retrospective

## Team and Sprint Information

| Field | Your answer |
| --- | --- |
| Team name | Team 2 · Bugs vs. Aliens |
| Team members | Madison Jones, Kevin Bermingham, Daniel Colman, Sean Nguyen |
| Sprint | Sprint 4 |
| Planned sprint dates | November 20 to December 4, 2026 |
| Scrum Master for this sprint | Sean Nguyen |
| Sprint Goal | Build a connected wave-and-upgrade loop across five stages of three waves. Players choose when to start combat, earn and spend Energy and Gold, keep surviving towers between waves, and buy tower-type upgrades during preparation. |

## Part 1: Sprint Review

### 1.1 Product Increment

| Field | Your answer |
| --- | --- |
| Commit ID of the demonstrated product | Sean demonstrated the `872fa9c` build in main. |
| Link to the commit on GitHub | [December 4 release on main](https://github.com/chaoaj/fa26_cs345_team02/commit/872fa9cca2126bc7f5b67bd814f4aff6d7ee7b2c) |
| Production URL | [Play Bugs vs. Aliens](https://chaoaj.github.io/fa26_cs345_team02/) |
| Team member giving the demo | Sean Nguyen |

A player can now place a defender, start a wave, earn Gold, and spend it on a stronger tower before starting the next wave. Surviving towers keep their positions and upgrades. The run ends when the player clears the final boss and its last summon in wave 15, or when an alien breaches the base.

### 1.2 "Ready for Review" Checklist

- [x] All six committed issues reached Done on the Sprint 4 board.
- [x] Formatting, linting, and all 24 automated tests passed on the same source tree as the release.
- [x] The Sprint 4 changes merged to `main` and deployed to GitHub Pages on December 4. [Release pull request](https://github.com/chaoaj/fa26_cs345_team02/pull/65) · [Pages deployment](https://github.com/chaoaj/fa26_cs345_team02/actions/runs/47352424574)
- [x] Sean confirmed that he presented the `main` build.

### 1.3 Sprint Backlog Results

| Sprint backlog item | Owner | Story points | What worked in the release | Final status |
| --- | --- | ---: | --- | --- |
| [#8 · Blocking, tower damage, and destruction](https://github.com/chaoaj/fa26_cs345_team02/issues/8) | Madison Jones | 4 | Aliens stop to attack blockers. A destroyed tower frees its tile and grants no refund. Survivors heal between waves. | Done |
| [#9 · Energy and Gold](https://github.com/chaoaj/fa26_cs345_team02/issues/9) | Sean Nguyen | 8 | Players start with 300 Energy. Placement spends Energy, kills and clears award Gold, and both balances carry over. Passive Energy accrues only during active combat. | Done |
| [#10 · Manual wave starts and the five-stage run](https://github.com/chaoaj/fa26_cs345_team02/issues/10) | Daniel Colman | 8 | Each wave waits for Start Wave. The stage and wave display advances through five stages of three waves, ending with the final boss. | Done |
| [#11 · Wave completion and persistent board state](https://github.com/chaoaj/fa26_cs345_team02/issues/11) | Madison Jones, with Kevin Bermingham on integration testing | 5 | The wave waits for pending spawns and living enemies, including summons. A clear awards Gold once and preserves surviving towers and upgrades. | Done |
| [#15 · Tower-type upgrades](https://github.com/chaoaj/fa26_cs345_team02/issues/15) | Kevin Bermingham | 5 | During preparation, players can preview the cost and stat change, then spend Gold to upgrade current and future towers of that type. | Done |
| [#27 · Pause and resume](https://github.com/chaoaj/fa26_cs345_team02/issues/27) | Daniel Colman and Kevin Bermingham | 3 | Pause freezes movement, attacks, spawns, and income. Resume continues from the same state without granting income for paused time. | Done |
| **Total** | | **33** | **6 of 6 committed items completed** | **Done** |

We planned 40 hours for the six issues and 4 for integration testing and Scrum Master work, for a total of 44 estimated hours. [Sprint 4 plan](Sprint4Plan.md)

#### Items Not Completed

All committed items finished. The incoming-wave preview remained an optional 3-point stretch item in the product backlog. Players still choose when to start a wave, but the preview of upcoming enemies remains future work. [Issue #26](https://github.com/chaoaj/fa26_cs345_team02/issues/26)

### 1.4 Sprint Scope

**Did the Sprint Backlog stay the same as it was at Sprint Planning?**

Yes. We delivered the six core issues in the plan, including blocking (#8), which carried over from Sprint 3. The incoming-wave preview stayed outside the 33-point commitment.

### 1.5 Sprint Goal

**Did we meet our Sprint Goal?**

Yes. In the browser test, the player cleared wave 1 with 35 Gold, spent 15 to upgrade attackers, and started wave 2 with the upgraded defense and 20 Gold. The same run reached the end of wave 15 and disabled the Start Wave button. [Sprint 4 gameplay tests](../tests/sprint4.spec.mjs)

### 1.6 Known Bugs

An earlier base-defeat test still expected enemies to spawn as soon as the page opened. We updated it to start the wave the way a player does. The final verification passed on the production and development pages and found no release-blocking failure. [Base-defeat regression test](../tests/base-defeat.spec.mjs)

## Part 2: Sprint Retrospective

### 2.1 Close Out the Sprint in GitHub Projects

- [x] Issues #8, #9, #10, #11, #15, and #27 closed on December 4 and were in Done at sprint closeout.
- [x] Issue #26 stayed open in Product Backlog Items as stretch work.
- [x] The six Done items account for all 33 committed points. The professor handles formal acceptance on the issue checklists. [Sprint 4 board](https://github.com/users/chaoaj/projects/6/views/1?filterQuery=sprint%3A%22Sprint+4%22)

### 2.2 Retrospective: More Of, Less Of, Same As

#### More Of

- Review the first two waves together as soon as the features connect. One person can play while another checks blocker health, the Gold payout, and the upgrade carried into wave 2.
- Open the production and development pages in the same staging review so a teammate can spot a missing file or a difference in controls early.

#### Less Of

- Leaving dependent branches apart until demo day. Waves merged into staging on December 3, and blocking followed on December 4. That left little time to review how blockers heal when a wave clears.
- Keeping old setup steps in tests after the controls change. Update the player action and its test together when a feature such as Start Wave changes how combat begins.

#### Same As

- Keep a full-run browser test alongside small checks for easy-to-miss cases, especially the last boss summon and a wave paying Gold twice.
- Keep stretch work visible and estimated separately. It let us finish and review the playable loop with a clear stopping point.

### 2.3 Team Summary

The biggest change for the player is that a decision in one wave now matters in the next. A blocker that survives can protect the same lane again, and Gold earned in one fight can strengthen every attacker before the next one. Finishing the blocking carryover made it possible to test that whole sequence.

For the next sprint, our proposed first milestone is a short shared playthrough on staging as soon as two teammates’ features depend on each other. For this sprint, starting wave 2 with a healed blocker and an upgraded attacker would have given us that checkpoint before the final merge.

### 2.4 Retrospective Meeting Record

| Field | Your answer |
| --- | --- |
| Date of retrospective meeting | December 4, 2026 |
| Team members present | Kevin Bermingham, Daniel Colman, Sean Nguyen |

## Part 3: Self-Check Before Submitting

| Grading question | Our answer |
| --- | --- |
| Is our sprint identical to what we started with? | Yes. All six planned issues stayed in scope, and #26 stayed stretch. |
| Did we complete our tasks? | We delivered the work covered by all six core issues. The 44 hours were estimates. |
| Did we complete our backlog items, as shown by their acceptance criteria? | The six items are Done. Section 1.3 records the behavior verified for each one. |
| Did we meet our Sprint Goal? | Yes. The playable run connects preparation, combat, income, upgrades, and the next wave across all five stages. |
| Is our code committed and pushed? | Yes. PR #65 merged the sprint build into `main` on December 4. |
| Is our code free of large show-stopper bugs? | All 24 automated tests passed, including a complete 15-wave run. |
| Did we write a reasonable retrospective (2–3 items in each category)? | Yes. Each category has two observations or proposed actions. |
| Did we write a thoughtful summary of our sprint? | Yes. We identified what changed for players and when to review dependent features next time. |
