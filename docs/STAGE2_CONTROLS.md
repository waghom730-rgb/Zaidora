# Stage 2: controls

**Date:** 2026-12-28 · **Branch:** `feature/controls`, from `main` at `ac4ea5f` ·
**Scope:** section 3 of [the production bible](COMBAT_VISUAL_PRODUCTION_BIBLE.md). No styles, throws, ultimate or Kai.

**Status:** built and tested on this Mac. The gate also needs the owner to play Kaen vs Yoru on it.

## 1. What was built

| Part | Result |
|---|---|
| New layout | J / U light punch and kick, K / I heavy and heavy kick, L special, Space guard, Shift dash, S crouch |
| Crouch | 112 px hurtbox. Ducks the jab, the straight and Shadow Slash. Every other attack hits |
| Low kick (S + U) | 6 / 3 / 12, 5 damage, +1 on hit, −4 on block. Cancels into the heavy or the special |
| Heavy kick (I) | The existing roundhouse, now also usable without a combo. It ends the same combos the light kick did |
| Remapping | Every key and button, in the main menu under CONTROLS. Refuses keys in use, by name. Kept on this device |
| Input buffer | 6 to 16 frames, normally 10 |
| Double-tap | A or D twice within 12 frames dashes or evades. Can be switched off |
| Controller | Fights, menus and pause. The sign-in form still needs a keyboard and mouse |
| Notice | The new keys are shown once, before the first real fight |

Training reset moved from R to T, and its move list has two new trials: the low kick, and the low kick into the heavy.

## 2. What did not change

- Frame data, damage and hitboxes of every existing move. A test compares each one with its value before this stage.
- Hard Kaen vs Hard Yoru: 117 to 83 over 200 seeded rounds, before and after. That is 58–42, outside the 55–45 the
  bible asks for in stage 4.
- The save format. The server accepts one new move id, `lowKick`, in match reports.

## 3. How it is put together

- `bindings.ts` holds the player's choices, `gamepad.ts` reads a controller, and `InputManager.ts` turns both into one
  `FighterInput`. The first two contain no Phaser code.
- `padKeys.ts` lets a controller work the menus by pressing the keys they already use.
- Kaen and Yoru take their light attacks and heavy kick from a `Moveset` in `fighterDefs.ts`. Styles build on this.
- The CPU answers a crouching player with kicks, after its normal reaction time. It does not crouch itself yet.

## 4. Decisions made along the way

- **Dash on a controller** is double-tap, with a stick press (L3) as a second way. The bible gives LT to styles.
- **Two-button inputs** (throw, ultimate) move to the stages that add those moves. The bible is updated.
- **Fixed keys:** M, Q, T, 1, 2, Esc, Enter and Tab can't be assigned, because the game or menus use them.

## 5. Bug found and fixed

The sign-in form moved the cursor to the username box shortly after opening. On a busy computer that came late, and a
password being typed went into the username box. This was the unexplained login timeout in
[PHASE1_BASELINE.md](PHASE1_BASELINE.md).

## 6. Known limits

- A script that walks in and presses jab ten times a second beats Hard in most rounds (the CPU wins 13%). That was
  already so before this stage. The same script with the low kick does worse, and the CPU wins 35%.
- On Windows, five taps of Shift open Sticky Keys. Double-tap and remapping are the ways around it.

## 7. Tests

On the final code: type check and build pass. Unit and server tests: 228 passed, 1 skipped. Chrome: 179 of 179 checks
in ten suites, including a new `controls` suite (34). New unit tests are in `tests/controls.test.ts`.

## 8. Not tested

- A physical controller. The browser tests use a simulated one.
- Firefox and Safari with the new controls.
- The Ryzen 3 / 8 GB laptop, still open from stage 1.
- How it feels. That is the owner's half of the gate.
