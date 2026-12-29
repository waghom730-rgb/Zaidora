# The Second Road: New Game+ and the last challenge

**Branch:** `feature/second-road`, from `feature/exploration`. **Date:** 2026-12-29. The names, titles and greetings are
proposals for the owner.

## 1. What there is

- Once an ending is chosen, **R** on the road's map (SECOND ROAD by touch) turns to the Second Road, and back.
- The same forty in the same order. Each has **one rule more** than before, 8% more health, more skill and less patience.
  They greet Kai as someone they know.
- Kai keeps everything: health, ultimate, styles, fusions, level. The first road, its seals and the ending stay as they are.
- Each victory pays once more what it paid the first time. After the Sovereign, an ending can be chosen again.
- All forty give the title **Twice Around** and open **The Ten, Again** in Challenges: all ten commanders, as they are on the
  Second Road, in one run. Winning it gives **Last One Standing**.
- The Second Road can be walked too ([STAGE12_EXPLORATION.md](STAGE12_EXPLORATION.md)).

The plan's three endings (Balance Restored, New Sovereign, Eclipse) are not in the game. The road's own three are.

## 2. Difficulty

Measured with stand-ins over all forty, 60 games each:

| | Second Road |
|---|---|
| Beginner, Easy | 86% |
| Average, Normal | 52% |
| Good, Normal | 80% |

The hardest for the average player are the Marshal (25%), the Regent (28%) and the Judge (30%). The stand-ins don't use
mastery or fusions, and no person has played it.

The Ten, Again, 41 runs each: the average player's middle result is 2 victories (0 to 10), the good player's all 10.

## 3. Where it is

`src/road/second.ts` has the extra rules, the strength and the greetings. `src/road/travel.ts` says which road is being
travelled. `secondOpen` and `clearSecond` are in `shared/progression.js`.

## 4. Saving

New field `campaign.second`: who has been beaten again. Old saves have none and lose nothing. The server has
`POST /api/road/second`, **so the save server must be redeployed**. Offline, it waits in the same queue as the rest.

Found on the way: the server gave up on a save after three tries, so of five sent at the same moment one could be refused.
It now tries ten times, and a test sends eight at once.
