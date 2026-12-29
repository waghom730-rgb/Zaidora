# Progression and rewards

**Branch:** `feature/progression`, from `main` at `f7eded1`. **Date:** 2026-12-29. Mission, title and currency names are
proposals for the owner.

## 1. What earns what

| Done | Mastery | XP and coins | Missions |
|---|---|---|---|
| Road and story fights | Yes, win or lose | By performance; a first victory also pays the road's own reward | Yes |
| Style Lab | Yes, as before | No | No |
| Arcade fights | No (Kaen and Yoru have no styles) | As before | Yes |
| Training | No | No | No |

The five ranks, their attacks and their conditions have not changed. The player's level (up to 100) is separate from them.

## 2. Performance

A road or story fight earns a point each for: winning, two different combos, two parries or counters, hitting with two
martial arts, switching inside a combo, and losing under 40% health. Points give the grade (6 = S, 4 = A, 2 = B) and 5 XP
each on top of 10 XP. The card after the fight names the next point to try for.

**Against farming**

- Fewer than 5 landed hits pay nothing, so standing still earns nothing.
- The same three-hit combo counts towards mastery three times in a fight.
- A rematch pays 40% of the first victory, once per opponent and day.
- Ten lost or drawn fights a day still pay XP.

## 3. Rewards

| | From | For |
|---|---|---|
| XP | Fights, missions | Level, skill points |
| Training Coins | Fights, missions | The Dojo's looks |
| Pulse Shards | Commanders (3), weekly and long missions | A clue about an undiscovered fusion (5) |
| Master Seals | One for each of the 30 masters | Titles, missions |
| Titles and emblems | Goals, 12 so far | Shown on the menu and the profile |

Nothing can be bought with real money, and a missed day costs nothing. A clue does not open a fusion; the styles still
have to be mastered.

## 4. Where it is

- `shared/activities.js`: every activity, mission, title and number. Adding one is a line there. Activities with
  `open: false` (only fusion trials now) are planned: the rules refuse them and players don't see them. The others are in
  [STAGE11_CHALLENGES.md](STAGE11_CHALLENGES.md).
- `shared/progression.js`: what changes in the save. The game and the server run the same rules.
- `src/systems/FightLog.ts` watches a fight; `src/scenes/JourneyScene.ts` is **JOURNEY** in the menu.

## 5. Saving

New fields: `shards`, `title`, `missions`, `receipts`, `styles.clues`, `styles.fusionHits`. An old save gets safe
defaults, and 3 shards for each commander already beaten. Its long missions are paid the next time something is earned.

What a signed-in player earns waits in one queue on the device, per account, until the server has it. It survives a closed
page. Every report has an id, and one that arrives twice counts once. A guest's progress is never mixed with an account's.

`POST /api/fights`, `PUT /api/title` and `POST /api/fusions/clue` are new: **the save server must be redeployed.** Until
then the game plays on and keeps what was earned on the device.

## 6. Levels 1 to 100

**Branch:** `feature/chapter1-complete`. The bands and their ranges are the owner's; sash names, colours and rewards are proposals.

| Levels | Band | Opens | Pays once |
|---|---|---|---|
| 1-10 | Beginner | | |
| 11-25 | Fighter | River Sash | 150 coins, 1 shard |
| 26-40 | Disciple | Bamboo Sash | 250 coins, 2 shards |
| 41-60 | Warrior | Ember Sash | 350 coins, 2 shards |
| 61-80 | Elite | Dusk Sash | 500 coins, 3 shards |
| 81-99 | Legend | Frost Sash | 700 coins, 4 shards |
| 100 | Master of Thirty | Dawn Sash | 1000 coins, 8 shards |

- **JOURNEY > LEVELS** shows them and is where Kai, Mira and Ren put on a sash. A sash is only a colour. No band makes
  anyone stronger, and none locks anything.
- The way there (`tests/levels.test.ts`): region 1 ends near level 5, the road near 25, everything in the game once near 61.
  Level 100 is about 40 more days of five good fights. 38,480 XP in all. The curve itself did not change.
- Saving: `settings.sash`, and `band:` entries in `missions.once`. Old saves start without a sash, and bands they are already
  past pay the next time something is earned. No new address on the server, but it needs the new rules to keep a sash.
