# Challenges: lessons, the shrine, tournaments, survival, boss rush

**Branch:** `feature/challenges`, from `feature/capoeira-fusion`. **Date:** 2026-12-29. Names and every line spoken are
proposals for the owner.

One system runs all of them: a challenge is a run of one or more fights. It covers Chapter 1's side activities and the
roadmap's tournament, survival and boss rush.

## 1. What there is

| Challenge | Fights | Opens | Health between fights |
|---|---|---|---|
| Devran's lessons: Change, Take Hold, Answer | 1 each | After Chapter 1, one after the other | – |
| The Hidden Shrine: The Echo, two phases, all three arts | 1 | After the third lesson | – |
| Fusion trials: Coiled Dragon, Monsoon Wheel (`feature/fusion-trials`) | 1 each | The fusion is discovered | – |
| Ten regional cups: the region's three masters | 3 | Its commander is beaten | 70% comes back |
| Survival: masters already beaten, a commander every fifth fight | Up to 30 | First commander | 30% comes back |
| Boss Rush: every commander already beaten, in order | 3 to 10 | Three commanders | 50% comes back |

In a fusion trial The Echo takes a quarter of the damage until that one fusion lands, and is then open for seven seconds. Energy
for it comes by itself, and running out of time is a loss. A stand-in that uses the fusion wins about 90%, one that doesn't
about 20%. The fusions are fictional game techniques. The two trials need no new save field and no new server route.

Energy starts from zero in each fight. The fights use the road's opponents, rules and difficulty setting, and count for
mastery, grades and missions as road fights do. Skipping all of this never blocks the story.

## 2. Rewards

The first time a run reaches a tier, it pays once. Survival has tiers at 3, 6, 10 and 15 in a row, Boss Rush at 3, 6 and 10.
A run is saved after each victory, so stopping or closing the game keeps what was won. A run itself can't be resumed.
Four new titles go with them.

## 3. Where it is

- `CHALLENGES` in `shared/activities.js`: when each opens, its length, healing and pay.
- `src/road/challenges.ts`: who is fought. `src/road/sideFoes.ts`: Devran and The Echo.
- `src/scenes/ChallengeScene.ts`: the screen between fights. The list is the second page of JOURNEY.

## 4. Saving

New field `challenges`: the best run of each. Old saves have none and lose nothing. `finishRun` runs in the game and on the
server through `POST /api/runs`, **so the save server must be redeployed**. Offline, it waits in the same queue as the rest.
The server checks that a challenge is open and that the run is not longer than it can be. Like every fight, whether it was
really won is the game's word.

## 5. Difficulty

Measured with a stand-in for an average player on Normal, 120 games each: Change 94%, Take Hold 98%, Answer 77%, The Echo
56%. The tests keep the lessons above 60% and The Echo between 30% and 85%.

In runs of several fights the opponents are softer than on the road (`soft` in `CHALLENGES`): in Survival 70% of their health
and 55% of their damage, plus 4% with each victory. At full strength the stand-in's middle Survival result was 1 or 2 wins.
Now, 13 runs each:

| | Beaten on the road | Middle result | Worst and best |
|---|---|---|---|
| Survival | 4 / 20 / 40 | 14 / 9 / 6 | 4–30 / 3–17 / 3–12 |
| Boss Rush | 12 / 40 | 3 of 3 / 7 of 10 | 1–3 / 2–9 |
| Cups 1, 5 and 10 | 4 / 20 / 40 | 3 of 3 each | 3 / 2–3 / 0–3 |

No person has played a whole run yet.
