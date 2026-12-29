# Fusion foundation

**Branch:** `feature/style-fusion`, from `feature/style-mastery` at `c4dfd81`. **Date:** 2026-12-28. Combined with Chapter 1, the road and Flow Blossom on `feature/style-integration`, 2026-12-29.

A fusion joins two mastered styles into one new special. There are two: Coiled Dragon, whose name is approved, and
Monsoon Wheel (section 6), whose **name and design are proposals**. Both are made up for this game; no martial art teaches them.

## 1. Coiled Dragon

Karate + Kalaripayattu, from section 11.6 of the production bible: low and quick like the serpent, ending in the dragon's
straight fist.

| | |
|---|---|
| Input | A hit, a switch between the two styles (either way), then `L` within 14 steps of the switch |
| Cost | 65 energy |
| Startup / active / recovery | 13 / 6 / 30 |
| Damage | 18 before combo scaling, knocks down |
| On block | −20, easy to punish |

- **After a heavy hit** it combos, with 11 or 12 steps (about 0.18 s) to press `L`.
- **After Kalaripayattu's straight leg kick** it combos with 6 steps to press. After the jabs and Karate's front kick it
  can always be guarded.
- Out of `J J K` it adds up to 42 or less, under the usual 50 limit.
- With less than 65 energy, `L` gives the usual special. `S + L` still gives the advanced one.
- Once it is open, `L` straight after a Karate and Kalaripayattu switch no longer gives the usual special if there is energy
  for the fusion. None of the 13 combos do that.

## 2. Opening it

| State | When | What the player reads |
|---|---|---|
| Unknown | Master of neither style | Masters find what two styles can do together |
| Clue | Master of one | The two styles fit together |
| Challenge | Master of both | A 5-hit combo through both, on a CPU that fights back (not Easy) |
| Unlocked | Challenge done | How to do it |

It shows in the Style Lab for a Master, and above the cards on the profile's mastery page. The scroll and the story around
it (production bible, chapter part 8) belong to the story work.

## 3. Adding a recipe

1. `FUSIONS` in `shared/progression.js`: the two styles, the rank both need, and the hits in the challenge.
2. `RECIPES` in `src/combat/fusion.ts`: its name, one tag from each style, and its move.
3. The move in `styleMoves.ts`, its poses in `styleAttacks.ts`, and its limb in `strikeLimb.ts`.
4. Its numbers in the tests.

The tests refuse a recipe whose tags don't belong to its styles, whose styles share no tag, that repeats a pair, or that is
cheap, safe on block or far stronger than a usual special. The combo search in `gate.test.ts` uses every fusion.
Tags follow what each style does in this game. `GRAPPLE` and `ENERGY` are in the format but no style has them yet.

## 4. Saving

`save.styles.fusions` lists what is open. Old saves have none. It travels with mastery through `POST /api/styles/mastery`.
The server opens a fusion only for a Master of both styles, but trusts the game that the challenge was met.

## 5. For the other branches

- `p1.fusions` on `Fighter` decides what can be used. Empty means none, so story fights work without it.
- The CPU does not use fusions.

## 6. Monsoon Wheel

**Branch:** `feature/capoeira-fusion`, from `feature/progression`. **Date:** 2026-12-29.

Capoeira + Kalaripayattu: the turning body of one on the leap of the other. Coiled Dragon ends a combo; this one lifts the
opponent and leaves the rest to the player.

| | |
|---|---|
| Input | A hit, a switch between the two styles (either way), then `L` within 14 steps of the switch |
| Cost | 60 energy |
| Startup / active / recovery | 12 / 8 / 22 |
| Damage | 10 before combo scaling, launches |
| On block | −16 |
| Weakness | Passes over someone crouching |

- After a heavy hit it combos with `L` up to 10 steps after the switch key.
- Then `W`, `J`, `U` in the air, or `I` from the ground with about a quarter of a second to press it. At the wall, `I` on the
  very first step can miss, as after Capoeira's usual launcher.
- The usual limits hold: three hits after a launch, no switching while they are up, 50 damage in one combo. The combo search
  in `gate.test.ts` includes it.
- It opens like the first: Master of both styles, then a 5-hit combo through both on a CPU that fights back.
- Old saves have none of it and lose nothing. **The save server must know it too**, or it won't keep it.
