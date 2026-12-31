# The Kingdom of Forgotten Echoes: investigation and plan

Written before any code, on the local branch `feature/chapter4` (from `main` 1780255). Nothing here is pushed or deployed.

## 1. What the game already has

| Need | Already there | Where |
|---|---|---|
| Opponents as data: looks, kit, temper, rules, habits, announced attacks, phases | yes | `src/road/types.ts`, `regions1.ts`, `regions2.ts`, `tales.ts` |
| Fight rules and commander phases | yes, deterministic, tested without a screen | `src/road/Trial.ts`, `SetPiece.ts` |
| Talking before and after a fight | yes | `src/scenes/EncounterScene.ts` |
| Walking through places, people, side quests | yes, but tied to the ten regions and to Kai | `src/scenes/WalkScene.ts`, `quests.ts`, `people.ts` |
| Quests that save, with talks and fights as steps | yes | `QUESTS` in `shared/activities.js`, `advanceQuest` |
| Saving offline, online, and after a lost connection | yes | `src/services/profile.ts`, `POST /api/road/clear`, `/api/road/quest` |
| Playing Mira or Ren in story fights | yes | `heroFor` in `src/road/index.ts` |

## 2. Two conflicts found

1. **A Chapter 4 exists.** Region 4 is live as "The Sea of Answers" (Noa Ben-Ami, Greece, Turkey, the Oathbreaker), and
   saves hold its fighters' ids. Replacing it would break saves. So Aethera is **added**: it opens after Chapter 3's
   commander, beside the road, and region 4 stays as it is. The game calls it by its name, with no number, until the
   owner decides.
2. **The Archivist.** The new design has the Archivist manipulating records. The approved line in
   `docs/STORY_DECISIONS.md` is that the Archivist only decides which truth is kept. Aethera never contradicts that:
   records were *divided and withheld*, and who gave the order stays unknown.

The roadmap also says Chapter 4 should wait until the release work is finished. That is why this stays on its own branch.

## 3. Architecture

```
shared/aethera.js          who is fought, what opens when, the main quest, eight side quests   (game and server)
      |
shared/progression.js      save.aethera, sanitizeSave, roadOpen, clearRoad, viewOf, settings.walker
      |
src/road/aethera.ts        the five fighters and the story lines
src/road/aetheraPeople.ts  the people and the things that can be examined
src/road/grounds.ts        a "ground" to walk on: a region of the road, or Aethera
      |
WalkScene -> EncounterScene -> FightScene -> EncounterScene -> WalkScene        (the existing scenes)
```

No new scene, no second chapter system, no new dependency. Progress is one new list in the save plus the existing
`quests`; an old save simply lacks them. The server needs no new route.

## 4. Changes, file by file

- `shared/aethera.js` (new), `shared/activities.js`, `shared/progression.js`, `.d.ts`: ids, gates, quests, title, sash, achievement, trial.
- `src/road/types.ts`, `Trial.ts`, `rules.ts`, `RoadFight.ts`: two new rules, `fall` (the floor gives way) and `echoes` (false copies).
- `src/road/aethera.ts`, `aetheraPeople.ts`, `grounds.ts` (new); `index.ts`, `places.ts`, `people.ts`, `quests.ts`, `memory.ts`.
- `src/scenes/WalkScene.ts` (any ground, any hero, companions, things to examine), `EncounterScene.ts`, `RoadScene.ts` (the way in).
- Tests: `tests/aethera.test.ts`, `tests/browser/aethera.mjs`, and `tests/roadSim.ts` learns the new fighters.

## 5. Pictures and sound needed

- Twelve backgrounds: painted in code first (as every road place was), then hand-painted through `tools/art`, waiting for approval.
- Portrait pictures of Soren, Elira, Tavi, Amara, Kiran, Suriya and Veyr. Until then they are drawn by the game's own figure system.
- Hand-drawn fight movement: none exists for anyone but Kai yet, and Aethera does not change that.
- Music of its own for each area, and voices: not made. The existing tracks play.

## 6. Risks

- `WalkScene` is shared with the live road. Its browser suite has to pass unchanged.
- Trial changes touch every road fight: the new rules must cost nothing when absent.
- Difficulty is measured by simulation, which is not the same as people playing.
- Ordering of the quests in a damaged save: `sanitizeSave` has to stop at the first step that could not have been reached.
