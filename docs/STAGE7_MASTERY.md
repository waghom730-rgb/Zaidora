# Style mastery

**Branch:** `feature/style-mastery`, from `feature/style-loadout` at `52d99cf`. **Date:** 2026-12-28. Combined with Chapter 1, the road and Flow Blossom on `feature/style-integration`, 2026-12-29.

All three styles, every usual move, switching and the 13 combos stay open from the start. Mastery only adds.

## 1. Ranks

Each style has its own rank. It grows in the Style Lab, by how you fight, not by time played.

| Rank | What it takes, in that style | What it opens |
|---|---|---|
| Initiate | Nothing | Every usual move and combo |
| Apprentice | 8 three-hit combos and 2 parries | An extra attack on `S + I` |
| Adept | 3 different listed combos and 3 counter hits | Light attacks flow into that attack |
| Expert | 5 different listed combos and 300 damage to a CPU that fights back | A stronger special on `S + L` |
| Master | All 7 listed combos that use the style, and 60 damage in a row to that CPU without being hit | Ready for fusion, see [STAGE8_FUSION.md](STAGE8_FUSION.md) |

- "A CPU that fights back" is the lab's dummy set to fight, on Normal or Hard. Easy does not count.
- A combo through several styles counts for each of them. Combos ticked off in the lab before this change count too.
- Below the rank, `S + I` and `S + L` do what they always did.

## 2. New attacks

Frames are startup / active / recovery. No current attack was changed.

| Style | `S + I` | For | `S + L`, 75 energy | For |
|---|---|---|---|---|
| Karate | Side kick, 11 / 4 / 19, 9 damage | Pushing people away | Dragon Fist: Breaker, 18 / 4 / 28, 19 damage | Wearing down a guard |
| Capoeira | Rasteira, 10 / 4 / 20, 7 damage | A low sweep that knocks down | Whirlwind: Long Turn, 11 / 16 / 11, 16 damage | Hard to punish |
| Kalaripayattu | Rising palm, 8 / 5 / 21, 8 damage | Stopping people in the air | Serpent Flow: Strike, 8 / 10 / 24, 17 damage | Hardly any warning |

- The usual special costs 50. With less than 75 energy, `S + L` gives the usual one.
- From Adept, Side kick and Rising palm also cancel into a special. Rasteira knocks down, so nothing follows it.
- They reuse the arms, legs and special poses that are already there. The names need a check by someone who knows the arts.

## 3. On screen

- **Style Lab:** the goals of the style in use, on the left. A new rank is announced, and what it opened stays up for 6 seconds.
- **Profile:** `Tab` now goes from records to achievements to mastery.

## 4. Saving

`save.styles.routes` holds the listed combos landed, and `save.styles.mastery` the counts per style. Old saves start at zero.

The server adds gains through `POST /api/styles/mastery`. It limits each report, but it trusts the game about what was landed,
as it does for match results. Saves happen on a new rank, on pause, on leaving and about every 15 seconds of practice.
If a save fails, the lab says so and it is tried again. If only the reply was lost, those gains can count twice.
An unsaved gain is lost when the page is closed.

## 5. For the other branches

- `p1.ranks` on `Fighter` decides what is open. Empty means Initiate, so story fights work without it.
- `MasteryTracker` in `src/systems/Mastery.ts` turns hits into gains. Only the Style Lab uses it so far.
- Goals are in `shared/progression.js`, attacks per rank in `src/combat/techniques.ts`.
- The CPU does not use the new attacks.

## 6. Also in this branch, from the review of `52d99cf`

- Swapping slots on the pause screen says "Saving…" and no longer ignores presses while a save is slow.
- The style row behind the pause screen shows the new order at once.
- The touch tests now check the lab's pause buttons on every screen size.
