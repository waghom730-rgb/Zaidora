# Stage 2 — Smart CPU, and special-move music

**Date:** 2026-12-28 · **Branch:** `feature/smart-cpu` (from `feature/audio-system` at `d35a002`) ·
**Scope:** how the CPU decides, plus a short theme for each fighter's special. Frame data, damage,
hitboxes, controls, animation, accounts and saves are unchanged.

## 1. Audit (before any change)

| Finding | Effect |
|---|---|
| **Mashing jab beat Hard in about 90% of rounds.** After blocking, the CPU kept guarding and never hit back. | The simplest strategy in the game was the best one. |
| No memory of what the player does | Repeating one move forever was safe. |
| Punishes and anti-airs read the player's *current* state | No reaction delay there, which the design bible (14.2) forbids. |
| Corners, health and the clock were ignored | It backed itself into corners and didn't press a lead. |
| Strings always ran to the unsafe finisher, even when blocked | Free punishes for a patient player. |
| Kaen and Yoru played identically | The bible describes pressure against patience. |

## 2. Files inspected

`EnemyAI.ts`, `Fighter.ts`, `CombatManager.ts`, `EnergyManager.ts`, `moves.ts`, `FightScene.ts`,
`AudioManager.ts`, `audio/music.ts`, `audio/sfx.ts`, `audio/synth.ts`, and the unit and browser tests.

## 3. Files modified

- **CPU:** `src/systems/EnemyAI.ts`, `src/systems/PlayerReads.ts` (new), one line in `FightScene.ts` (round clock)
- **Music:** `src/systems/audio/music.ts`, `src/systems/AudioManager.ts`, one line in `FightScene.ts`
- **Tests:** `ai.test.ts`, `audio.test.ts`, `browser/cpu.mjs` (new), `browser/audio.mjs`, `browser/harness.mjs`, `browser/run.mjs`

## 4. What changed

### The CPU

| Ability | Easy | Normal | Hard |
|---|---|---|---|
| Hits back after blocking | rarely | often | usually |
| Learns habits: favourite opener, attacking on arrival or wake-up, jumping, fireballs, always blocking | no | a little | yes |
| Punishes slow attacks that miss or are blocked | rarely | sometimes | usually |
| Leaves out the unsafe finisher when blocked | no | sometimes | usually |
| Uses corners, health and the clock | no | partly | yes |
| Steps in and out to draw an attack | no | rarely | mostly against players who invite it |

- **It stays fair.** Habits and attack reads come from what was on screen a reaction time ago, never
  from key presses. A habit needs at least three repeats, fades when the player changes, and is only
  acted on some of the time, so guesses can be wrong. Everything is forgotten in a new match.
- **Fighter styles.** Kaen attacks and dashes in more and rarely backs off. Yoru evades, baits and
  punishes more.

### Special-move music

- **Burning Fist** (Kaen): brass stabs climbing over driving taiko.
- **Unseen Blade** (Yoru): one gong strike, a falling koto run and a lone flute.
- Each is two bars at the battle theme's tempo and in its key. A drum roll covers the wind-up and the
  big chord lands as the move fires. The battle music drops to 20% and swells back after about 2.5 s.
- It follows the **music** volume, plays for both fighters, and is cut when the fight ends.
- Generated in code like the rest of the soundtrack; no audio files.

## 5. Measured effect

Share of rounds the CPU wins against scripted players (180 rounds per cell, shown as Kaen CPU / Yoru CPU):

| Scripted player | Normal before | Normal now | Hard before | Hard now |
|---|---|---|---|---|
| Mashes jab | 3 / 5% | 16 / 17% | 12 / 6% | **63 / 58%** |
| Jumps in constantly | 88 / 93% | 99 / 90% | 100 / 99% | 100 / 99% |
| Only throws heavies | 66 / 52% | 58 / 46% | 98 / 98% | 96 / 100% |
| Varied play | 22 / 16% | 28 / 21% | 60 / 63% | 66 / 69% |
| Blocks everything, punishes | 0 / 0% | 0 / 0% | 0 / 0% | 0 / 1% |

Hard Kaen against Hard Yoru was 54–46 over 200 rounds here. Later rules moved it, and stage 4 re-tuned it; `tests/gate.test.ts` now
keeps it between 45 and 55%. The CPU's throws and escapes are in [STAGE4_COMBAT_DEPTH.md](STAGE4_COMBAT_DEPTH.md). Easy still loses every round to a jab masher.
These are scripted players, not people, so the feel still needs a human check.

## 6. Tests

| Check | Result |
|---|---|
| `tsc`, `vite build` | ✅ no errors |
| `vitest` (server tests on a throwaway local `mongod`) | ✅ 175 passed, 1 skipped (the opt-in animation audit writer) |
| Browser suites, eight at once with `BROWSER_GPU=1` | 124 of 125 passed, no page errors |

The one miss was the J, J, K energy check in `specials`: a simulated key press came too late to
chain. It passed in 4 of 4 repeats afterwards (three on the GPU, one in the default mode).

New checks: habits need repeats and fade; Hard's inputs are identical for its whole reaction time
whether or not the player attacked or jumped; jab mashing no longer beats Hard; Hard stops throwing
finishers into a constant guard; the CPU remembers in round 2 and forgets in a new match; the
themes fit the battle key and land on time, duck and restore the music, and don't clip.

Two test bugs were fixed on the way: the stand-in CPU wasn't attached in a page's second fight, and
the "every move" sound check wrapped its logger twice.

`BROWSER_GPU=1` (macOS) draws the browser tests on the GPU. It uses about a tenth of the CPU time, so
suites can run side by side. The default is unchanged.

## 7. Performance

The CPU's extra work per step is one small snapshot and a few counters. Each theme is rendered once
at start-up and then plays as a single buffer (about 1.5 MB each). Not measured on the
Ryzen 3 / 8 GB laptop.

## 8. Remaining issues

- ~~**Blocking everything has no counter.**~~ Fixed on `feature/guard-break` by a guard meter: every
  blocked hit drains it, it refills only while not blocking, and at zero the blocker is stunned for 50
  frames. The always-blocking player above now loses 51 / 33% of rounds to Hard (Kaen / Yoru CPU), and
  the other results moved by 3 points or less.
- **Easy Yoru is weaker against constant jump-ins** than before (20% of rounds, was 35%).
- **Nobody has listened to the new themes yet.** They were checked by measurement only.

## 9. Recommended next task

Done: the guard break. Next: Phase 2 content ([PHASE2_CONTENT.md](PHASE2_CONTENT.md)), and the laptop performance check.
