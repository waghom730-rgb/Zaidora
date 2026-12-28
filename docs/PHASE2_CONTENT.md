# Phase 2 — Arenas, training mode and achievements

**Date:** 2026-12-28 · **Branch:** `feature/phase2-content` (from `feature/guard-break`) ·
**Scope:** content around the fight. Frame data, damage, hitboxes, animation, the CPU, accounts and
the save format are unchanged. New fighters and the story are not in this stage.

## 1. Audit (before any change)

| Finding | Effect |
|---|---|
| One arena, painted at boot | Every match and ladder stage looked the same. |
| Combos were listed only in the README | No way to learn or practise them in the game. |
| The save already counts wins, parries, specials, combos and streaks | Achievements need no new storage. |

## 2. Files inspected

`Arena.ts`, all scenes, `HUD.ts`, `Fighter.ts`, `CombatManager.ts`, `EnergyManager.ts`,
`shared/progression.js`, and the unit and browser tests.

## 3. Files modified

- **Arenas:** `src/arena/arenas.ts` (new), `src/arena/Arena.ts`, `CharacterSelectScene.ts`, `VersusScene.ts`, `ResultScene.ts`
- **Training:** `src/systems/Training.ts` (new), `src/ui/TrainingPanel.ts` (new), `FightScene.ts`, `HUD.ts`, `MenuScene.ts`
- **Achievements:** `shared/progression.js` and `.d.ts`, `ProfileScene.ts`, `ResultScene.ts`
- **Tests:** `training.test.ts` (new), `browser/training.mjs` (new), `browser/run.mjs`, `browser/audio.mjs` (menu position)

## 4. What changed

- **Three arenas.** Sunset Dojo (Japan), Dawn Kalari (Kerala, India) and Harbour Roda (Bahia, Brazil),
  each with its own lights and drifting petals, motes or breeze. W / S picks one on character select;
  each ladder stage has a fixed arena, and a rematch keeps it.
- **Training.** Main menu → Training. No clock, countdown, knockouts, rewards or records. 11 trials per
  fighter tick off when the real combo lands. The readout shows damage, startup and who acts first. The
  dummy stands, blocks, jumps, attacks or fights back. Upgrades are off, so numbers match the frame data.
- **Achievements.** 14 goals worked out from the save's records, so past play already counts. New ones
  are announced on the results screen; Tab on the profile lists them all.

## 5. Saving

Achievements add nothing to the save. For logged-in players the server owns the records they come from.
Finished trials are kept in the browser per player name, so they don't follow a login to another device.

## 6. Tests

Type check and build pass. Unit and server tests: 190 passed, 1 skipped. Browser: all nine suites pass.
In the full run the progression suite timed out once, waiting for the "wrong password" message; it then
passed six out of six repeats, run side by side. The cause of that one timeout wasn't found.

## 7. Performance

An arena is painted the first time it is shown and then kept: about 8 MB of texture each. Not measured on
the Ryzen 3 / 8 GB laptop.

## 8. Remaining issues

- The kalari and roda were drawn from general knowledge. Someone who knows these places should check them.
- Trials are saved on one device only.

## 9. Recommended next task

Agree the designs for Kai, Mira, Ren and the first story encounter, then build one of them.
