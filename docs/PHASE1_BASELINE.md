# Phase 1: stable baseline for Kaen vs Yoru

**Date:** 2026-12-28 · **Branch:** `feature/phase1-baseline` · **Code commit:** `0fad0ea` ·
**Scope:** audit, bug fixes and checks on the existing game. No new gameplay.

**Status: not complete.** The code is ready, but the Ryzen 3 / 8 GB laptop has not been measured.

| Task | Status |
|---|---|
| 1.1 Audit | Combat core, fight scene, input, energy, projectiles and player profile read in full |
| 1.2–1.4 Audio, smart CPU, special music, guard break | Together on this branch, in one straight line on top of `main` |
| 1.5 Bug fixes | Three found and fixed (below) |
| 1.6 Ryzen laptop | **Open.** Speed test ready to run |
| 1.7 Browsers | Chrome and WebKit (Safari's engine) pass. **Firefox not tested** |
| 1.8 Baseline commit | `0fad0ea` |

## 1. Audit: bugs found

| Bug | Effect |
|---|---|
| A jump attack parried early in the jump ended its stagger in mid-air as "standing" | The attacker could jump again without landing |
| Attacks and fireballs started just before TIME still landed afterwards | They could knock out the winner of the round |
| A slow server reply after logging out was applied to whoever played next | Account progress could end up in a guest save |
| README listed heavies as −10 and Shadow Dash as −8 when blocked | The real values are −12, and −8 to −18 depending on distance |

## 2. Files inspected

`Fighter.ts`, `CombatManager.ts`, `EnergyManager.ts`, `Projectile.ts`, `InputManager.ts`, `FightScene.ts`,
`profile.ts`, `api.ts`, `main.ts`, `BootScene.ts`, `config.ts`, `server/app.mjs`, and the browser tests.

## 3. Files modified

`Fighter.ts`, `FightScene.ts`, `profile.ts`, `main.ts`, `PerfTest.ts` (new), a comment in `moves.ts`, the README, and tests.

## 4. What changed

- **Mid-air recovery:** the attacker keeps falling until they land, with their air attack already used.
- **Round end:** hits resolve and fireballs appear only while the round is live.
- **Saves:** replies that belong to a player who has logged out are dropped.
- **Speed test:** open the game with `?perf` in the address. It records nothing.
- Frame data, damage, hitboxes, the CPU and the save format are unchanged.

## 5. Tests

Each bug has a test that failed before its fix. On `0fad0ea`: type check and build pass; unit and server tests
197 passed, 1 skipped; Chrome 144 of 144 checks in nine suites; WebKit 67 of 67 in flow, training, specials and
stability (accounts, audio and CPU suites were run in Chrome only).

Playwright's Firefox would not start on this Mac ("Could not find profile folder"), before the game loaded.

An earlier full run timed out once in the login test. It passed in every run since, and the cause was not
found. The test now reports what the login form was showing if it happens again.

## 6. Performance

Apple M4, 1280 × 720, both sides fighting on Hard: 60 FPS in every arena, 100% of frames on time, under 2 ms of
game code per frame. With the processor slowed six times, 95% of frames still needed under 4 ms. The laptop's
graphics chip is the open question, and this Mac can't answer it.

**On the laptop:** plug it in and close other programs. Run `npm install`, then `npm start`. Open
`http://localhost:8787/?perf` in Chrome and keep the window in front for about a minute. Press **Copy result**.
Do it once in a normal window and once in full screen (F11). PASS means at least 95% of frames were on time in every arena.

## 7. Remaining issues

- The laptop measurement, and a check in Firefox.
- Nobody has confirmed by ear how the special-move music sounds.
- The server's login limiter keeps every address it has seen until it restarts. Harmless now, worth fixing before release.

## 8. Next task

Run the speed test on the laptop. If it passes, Phase 1 is complete.
