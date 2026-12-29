# Exploration: walking the road

**Branch:** `feature/exploration`, from `feature/challenges`. **Date:** 2026-12-29. The ten texts and the title "Reader of
Stones" are proposals for the owner.

## 1. What there is

- On the road's map, **E** (or WALK by touch) puts Kai in the chosen region, if its first master can be fought.
- A region is its four places side by side: three masters and the commander. Walking off one edge leads into the next place.
  Past the commander lies the next region, once he is beaten.
- Each master stands where he lives. **ENTER** beside him begins the same meeting and fight as on the map. Afterwards Kai is
  back in that place. The commander waits until the region's three seals are won.
- Each region has one **carved stone**. The ten together tell how the seals began. Reading one pays 40 XP, 25 coins and 1
  shard, once. All ten give the title Reader of Stones.
- By touch: tap the ground to walk, tap a master or a stone to go there and begin, tap an edge to go on.

The map still works as before. Nobody has to walk, and no stone blocks the story.

## 2. Where it is

- `src/scenes/WalkScene.ts`: the scene. Kai moves with the fighting game's own `Fighter`, so walking and running feel the same.
- `src/road/stones.ts`: where each stone stands and what it says.
- `STONES`, `STONE_REWARD` in `shared/activities.js`; `findStone` in `shared/progression.js`.
- `travel.walking` in `src/road/memory.ts`: whether a meeting or fight returns to the walk or to the map.

## 3. Saving

New field `stones`: the ones read. Old saves have none and lose nothing. The server has `POST /api/road/stone`, **so the save
server must be redeployed**. Offline, a stone waits in the same queue as the rest.

## 4. Not in it

People other than the masters, shops, side quests and free vertical movement. Mira and Ren don't walk yet.
