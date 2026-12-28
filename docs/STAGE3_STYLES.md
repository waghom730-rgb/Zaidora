# Stage 3: style switching

**Date:** 2026-12-28 · **Branch:** `feature/style-switch`, from `main` at `60315a8` ·
**Scope:** section 4 of [the production bible](COMBAT_VISUAL_PRODUCTION_BIBLE.md). No throws, launchers, ultimate or Kai.

**Status:** in `main` (`6d0db21`). The gate is five people playing for 15 minutes each (section 5).

## 1. What was built

**STYLE LAB**, in the main menu below TRAINING. One fighter with three martial arts, against the practice dummy.

| Part | Result |
|---|---|
| Styles | Karate, Capoeira, Kalaripayattu: 17 new moves, own walk and dash speeds, one trait each |
| Switching | 1, 2, 3 for a style, Q previous, E next. 10 frames from standing, 6 off a clean hit, two per combo |
| Closing step | A combo switch glides in to 72 px, so the next attack reaches |
| Combos | The 13 routes from the bible, listed on screen and ticked off as they are landed |
| Damage scaling | From the 4th hit on. The 14th hit of a combo always knocks down |
| Look | Each art has its own stance, walk, run, dash, guard and attacks, a trail shape and a colour |
| On screen | Three chips, a refill line until the next switch from standing, and two dots for switches left in a combo |
| Sound | Wood block, berimbau-like twang, low hand drum |
| Intro card | Explains switching once, on the first visit |

The lab borrows Kaen's body. It is a stand-in for Kai, not a change to Kaen.

## 2. What did not change

- Kaen and Yoru: moves, frame data, damage and looks. They have no styles and no scaling.
- Hard Kaen vs Hard Yoru gives the same result before and after, over the same 200 seeded rounds: 115 to 85.
- Saves and match reports. The lab sends nothing. Its finished combos are kept on the device.

## 3. How it is put together

- `styles.ts` holds the rules and traits, and `styleMoves.ts` the frame data. Change numbers there and in the bible.
- `Fighter` has one new state, `switch`. A fighter only has styles if its definition lists them.
- `styleRoutes.ts` lists the 13 combos once. The trials and the tests both read it.
- `styleAnims.ts` and `styleAttacks.ts` hold the poses. Tests check that every striking hand or foot is on its hitbox
  from the first active frame.

## 4. Decisions made along the way

- **Controller:** LT is next and D-pad up is previous. The bible had LT held with a direction. With three styles, next
  and previous already reach both others in one press.
- **Saved key layouts** from stage 2 are kept. If Q, E or those buttons are taken, the new actions get a free one.
- **A switch is drawn as a tiny hop**, so the feet can land in the new stance from any position.

## 5. The gate: is it fun?

Give each person the lab for 15 minutes and explain the switch once. Continue to stage 4 if at least four of five:

1. switch in the middle of a combo without a reminder in their last five minutes;
2. can say how the three styles differ;
3. want to keep playing when the time is up.

## 6. Known limits

- The poses are rough, and hands are always fists. Kalaripayattu should have open hands.
- Technique names and movements need checking by someone who knows each art.
- The dummy's FIGHTS BACK setting uses the normal CPU. It does not know the new moves and cannot switch.
- Combo 7 (J K, then U I) is the strictest. Its presses can come 5 frames early but only 2 frames late; the others
  allow 3 to 6 late.
- There is no throw yet, so holding guard is stronger than it will be from stage 4.

## 7. Tests

On the final code: type check and build pass. Unit and server tests: 342 passed, 1 skipped. Chrome: 198 of 198 checks
in eleven suites, including a new `lab` suite (19) that plays combos 1, 5 and 13 with real key presses.

`tests/styles.test.ts` lands every combo from 70 px, from 110 px and at the wall, with the exact hits and damage in the
bible. It also covers when a switch is refused, the cooldown, the traits and the scaling table.

Not checked: a real controller (only a simulated one, in the `controls` suite), Firefox and Safari, the Windows laptop,
and how the new sounds come across to a listener.
