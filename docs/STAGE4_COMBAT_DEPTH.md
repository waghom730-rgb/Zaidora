# Stage 4: throws, launchers and damage scaling

**Date:** 2026-12-28 · **Branch:** `feature/combat-depth`, from `main` at `6d0db21` ·
**Scope:** section 5 of [the production bible](COMBAT_VISUAL_PRODUCTION_BIBLE.md). No ultimate and no Kai.

**Status:** built and tested on this Mac, and merged into `main` at the owner's request.

## 1. What was built

| Part | Who | Result |
|---|---|---|
| Throw (`F`, or X + B on a controller) | Everyone | Grabs from 78 px in 5 frames, 12 damage and a knockdown. Beats guard; loses to a faster strike, a jump or an evade |
| Escape (`F` when grabbed) | Everyone | Within 8 frames of the grab. No damage, both pushed apart, nobody ahead. Two throws at once cancel out |
| Launchers (`S + K`) | Style Lab | Capoeira's Armada and Kalaripayattu's low lunge. Karate launches with a counter-hit roundhouse |
| Air combos | Everyone / Style Lab | Air punch cancels into air kick on a hit. After a launch: jump after them, or follow from the ground; 3 hits at most |
| Damage scaling | Everyone | From the 4th hit of a combo. One combo stops at 50 damage |
| CPU | Easy / Normal / Hard | Throws someone who keeps guarding (5 / 25 / 45%), escapes (5 / 20 / 35%), punishes a throw that misses |
| Training | – | THROWS dummy, throw and escape trials, two launcher trials in the Style Lab |
| Sound | – | Grab, slam, escape, launch. 42 effects in all |

## 2. What did not change

Kaen and Yoru's moves and frame data. They have no launcher. Saves, rewards and match reports are the same; a throw's
damage counts toward the match, but it isn't listed as a move.

What does change for them: throws exist, the fourth hit of `J J K L` does 80% (Kaen 10 → 8), and an air punch that hits
can go into an air kick.

## 3. Changes to the bible's rules

| Rule | Why |
|---|---|
| **New: one combo does at most 50**, before upgrades and counter-hit bonuses | The gate said nothing over 50. A search found 58 on the ground with stage 3's moves alone, by putting several heavies in the first three hits. The 13 listed combos keep their exact damage, and Kaen and Yoru never reach the limit (their best is about 40) |
| **A launcher that hits can also cancel into J, U or I** | The bible's tested ground follow-ups need it: Armada recovers too slowly on its own |
| **Kalaripayattu's ground follow-up is J U I, not J J I** | Its palm strikes are lower than the stand-in used for the first test |
| **CPU attack rates:** Kaen 1.1 → 1.0, Yoru 1.0 → 1.05 | Hard Kaen was winning about 60%. This changes how often they attack, not their moves |
| **X + B is the only controller throw by default** | A button of its own would have used the last free one and made remapping impossible. One can still be assigned |

## 4. Launcher follow-ups with the real moves

Each works from 70 px, 110 px and at the wall, with every press up to this late:

| After S + K | Capoeira | Kalaripayattu |
|---|---|---|
| W, J, U | 8 f | 8 f |
| W, U | 10 f | 10 f |
| I | 16 f | 15 f (1 f early misses at the wall) |
| Ground string | J J I, 7 f | J U I, 3 f |
| L | 20 f | Only 4 to 19 f late: Serpent Flow goes under them if pressed at once |

## 5. The gate

| Check | Result |
|---|---|
| No infinite | None in 12,000 searched sequences for each of the three bodies. The longest combo was 10 hits |
| Nothing over 50 damage | Holds. A counter-hit start can add its bonus on top (53 was the most found) |
| Hard Kaen vs Hard Yoru, 45–55% | Holds over the 200 seeded rounds in `tests/gate.test.ts`. While tuning: 51% over 500 rounds, 51% over 500 with sides swapped, 48% over 300 on Normal |

The search presses keys at random times, then varies its best finds. It is strong evidence, not a proof.

Still open from stage 3: the five-person play test of switching.

## 6. How it is put together

- `throwRules.ts` holds every throw and launch number.
- `Fighter` has four new states: `throw`, `thrown`, `throwBreak`, `launched`. `CombatManager.resolveThrows` runs after the
  attacks each step, so a strike landing on the same frame wins.
- Throws send their own events, not hits, so they can't become part of a combo.
- The CPU's escape is decided when the opponent comes close, before any throw exists. It is never a reaction.
- On a slow frame, S + K still counts if both keys are let go before the game looks. Found in the browser tests.

## 7. Known limits

- The poses are rough. A thrown body is dragged and tipped over, not carried over the shoulder.
- The CPU never launches (it doesn't use the styles) and doesn't jump specifically to dodge throws.
- Kaen and Yoru meet launchers only as the practice dummy.

## 8. Tests

On the final code: type check and build pass. Unit and server tests: 384 passed, 1 skipped. Chrome: 220 of 220 checks in
twelve suites, including a new `depth` suite (19) that plays throws, escapes and launchers with real key presses.

Not checked: a real controller (only a simulated one), Firefox and Safari, the Windows laptop, how the new sounds come
across to a listener, and whether throws feel fair to a person.
