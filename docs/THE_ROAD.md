# The Road of Thirty Seals

The campaign after Chapter 1: ten regions, thirty masters, ten commanders of the Order, three endings.

**Everything below that is a name, a look, a place, a line of dialogue or a story turn is a proposal** (written 2026-12-29)
and is meant to be read and changed by the project owner. The martial arts and countries are real. The people are invented,
and so are the places: none copies a particular building. Before release, someone who practises each art should read its master.

## Where it is

| What | File |
|---|---|
| Who, where, what they say | `src/road/regions1.ts` (regions 1–5), `src/road/regions2.ts` (6–10, endings) |
| How each one moves | `src/road/kits.ts` |
| Hats, beards, masks | `src/road/extras.ts` |
| The 37 painted places | `src/road/places.ts` (Japan, India and Brazil use the arenas the game already had) |
| The rules of a fight | `src/road/Trial.ts` (no graphics), shown by `src/road/RoadFight.ts`, explained by `src/road/rules.ts` |
| Skill and strength of each fighter | `LEVELS` in `src/road/index.ts` |
| Map and meetings | `src/scenes/RoadScene.ts`, `src/scenes/EncounterScene.ts` |
| Saving | `ROAD`, `clearRoad`, `chooseEnding` in `shared/progression.js`; `POST /api/road/clear`, `POST /api/road/ending` |

## How it plays

- STORY in the main menu opens the road once Chapter 1 is finished. Chapter 1 can be played again from there.
- A region's three masters can be met in any order. Its commander waits for all three, and the next region for the commander.
- One round, 99 seconds (commanders 150). If time runs out, the larger share of health wins.
- Losing costs nothing. It offers another try, and one on Easy.
- Kai has all three of his styles from the start. His ultimate wakes after the second commander. Each commander beaten adds
  4 health on the road. Dojo upgrades do not count here, so that the difficulty is the same for everyone.
- What Kai has opened by mastering a style works here too: the extra attacks, the advanced specials and Coiled Dragon
  ([STAGE7_MASTERY.md](STAGE7_MASTERY.md), [STAGE8_FUSION.md](STAGE8_FUSION.md)). Progress towards it is earned on the road
  too ([STAGE9_PROGRESSION.md](STAGE9_PROGRESSION.md)). Measured on 2026-12-29 with a stand-in using all of it, 100 games against each of the forty: 76% won with full
  mastery, 79% without, so the difficulty stands.
- A first victory pays coins and XP (master 40/60, commander 120/150, and 10 more of each per region). A rematch pays nothing.

## The rules

Each fight has at least one rule. It is named under the clock with what to do about it, and lights up when it matters.

| Rule | What it does | The answer |
|---|---|---|
| The Ward | Three hits in one martial art halve it | Switch |
| Already Seen | The same attack three times running does nothing | Mix |
| Immovable | Light attacks don't stagger | Heavies, throws |
| The Ground Strikes | It glows for a second, then hits | Jump (or guard) |
| Second Wind | Hits harder when hurt | Keep guard for the end |
| Recovery | Heals when left alone | Pressure |
| The Closed Gate | Blows do nothing | Throw |
| Iron Grip | Throws hurt more | Escape |
| One Minute | Out of time is a loss | Be quick |
| The Answer | Interrupted attacks hurt more | Guard first |
| Changing Style | Changes martial art | Watch the stance |
| Gathering Power | Energy fills fast | Guard the special |
| Stolen Breath | Hits cost you energy | Spend it |
| Turning Wind | Pushes one way, then the other | Attack with it |
| Sealed Style | Your most used art does a fifth | Switch |
| Fortress | A quarter of the damage until opened | Throw, parry, guard break |
| Fading | Hard to see from afar | Stay close |

Everyone also punishes rushing: after a few attacks without a breath the next is parried ("DON'T RUSH"). Region 1 allows six,
region 2 four, region 3 three, later ones two; Easy adds three.

## Difficulty, measured

Stand-ins play every fight without the screen (`tests/roadSim.ts`), 60 games each. Share of fights won:

| | Normal, first regions | Normal, last regions | Easy, last regions |
|---|---|---|---|
| Presses buttons blindly | 0–5% | 0% | 0–2% |
| Beginner | 40–75% | 3–32% | 57–77% |
| Average | 82–95% | 52–62% | 93–100% |
| Good | 92–100% | 78–92% | 98–100% |

`node tests/browser/run.mjs road-walk` also walks the whole road in the real game, from a new save to an ending.

These are stand-ins, not people. The numbers show the slope, not how it feels.

## Mira's and Ren's own stories

Five chapters each, described in [HERO_STORIES.md](HERO_STORIES.md). `T` on the map, or MIRA & REN by touch.

## Not done yet

- Nobody has played it: not on a computer from start to end, and not on a real phone.
- Music: commanders have their own track, "The Order Stands". Masters use the battle theme, and the map shares the select theme.
- The masters borrow the six bodies the game has. Faces, hair, clothes and builds differ; skeletons do not.
