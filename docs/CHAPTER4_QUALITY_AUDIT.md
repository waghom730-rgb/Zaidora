# Aethera: quality audit and plan

**Date:** 2026-12-31 · Branch `feature/chapter4-premium` (local), on top of `feature/chapter4` 2a6ab93. For the owner's review.
**Update, 2027-01-01:** the owner approved Echo Vision and the plan, and stages A to F are built (section 11). Nothing is committed.
Sections 1 to 10 are the audit as it was written before that.

## In short

- **Aethera is further along than the upgrade list assumes.** Twelve places, eight people, one main quest, eight side quests, three
  masters with their own fighting habits and a four-phase guardian can already be played to the end.
- **The biggest gap is that nothing changes.** People say something new when the story ends, but the places look the same from the
  first visit to the last, and no choice exists.
- **The quest system knows two kinds of step: talk, and fight.** That is why the quests feel alike. New kinds of step matter more than new quests.
- **Recommendation:** Echo Vision, a world that visibly changes, and three choices first. Leave stealth, chases, escorts and daily
  routines out of this chapter (section 6).
- **Five decisions are needed from you** (section 10).

## 1. Audit against the upgrade list

| Area | Now | Verdict |
|---|---|---|
| Living world | 8 named people with their own lines, and all of them say something new after the story or their quest | Partly there. No routines, and nothing in the scenery changes |
| Mission variety | Steps are "talk to" or "fight like this"; some need an earlier victory | The weakest area |
| Multi-stage quests | All eight side quests have 2 to 4 steps, most across several places. *The Missing Brother* has 3 | There. It could go deeper |
| Echo Vision | Prototype in one place | To be judged by playing |
| Three masters | Own distance, rhythm, combos and two announced attacks each; own special rule each | There as a first version |
| AI that adapts | Reads visible habits only, late, and sometimes wrongly. Off on Easy, light on Normal, stronger on Hard | There, and fair. No cheating found |
| Combat grade | C, B, A, S from six goals, shown after each fight. Best grade is not kept | Needs a breakdown and a memory |
| Veyr | Four phases: shut guard, false copies, breaking floor, last blow | Rules are there. Staging is not |
| Choices | None in Aethera | Missing |
| Cutscenes | Figures stand, talk, and have 3 faces and 3 resting postures | Needs direction |
| Collection screen | Missions, challenges, titles, levels. Nothing for Aethera | Missing |
| Replay | *Three Echoes* (the masters in a row), Survival and Boss Rush | Mostly there |
| Sound | 6 music tracks, no ambience, no footsteps while walking | Missing. **Veyr has the ordinary fight music**, not even the commanders' |
| Accessibility | Reduced effects removes flashes and shake; keys can be changed; controller and touch work | Good |

## 2. What can be reused

| Need | Already there |
|---|---|
| Echo figures | `FighterRig` with a tint and transparency; any fighter can act out any move |
| Changing dialogue | `says['quest:step']`, with versions for each hero (`@mira`), in `aetheraPeople.ts` |
| Changing places | Every place is painted from data (`places.ts`), so a second state is a second set of data. Hand-painted backgrounds would need a second picture |
| Choice menu | `EncounterScene` already shows one for the three endings |
| Phase changes | `Trial` already stops the fight for a moment between phases, which is where a transition fits |
| Footsteps by ground | Every place already names its floor: stone, sand, snow, grass, boards, tiles |
| Rematches, tournament | `CHALLENGES` in `shared/activities.js` |

## 3. What is missing

1. A record of choices and of memories put back together, in the save and on the server.
2. A quest step of the kind "work out" (Echo Vision) and "choose".
3. A way for a place to have more than one state.
4. Staging: a figure that walks, turns, reacts or hands something over while others talk.
5. A page that lists what Aethera holds and what is left.
6. Ambience, footsteps, and music for the guardian that grows with the phases.

## 4. The plan, in order

Each stage is its own branch, tested and played by you before the next one starts.

| Stage | What you would see | Files |
|---|---|---|
| **A. Echo Vision** | 4 or 5 memories, each a different puzzle, saved, part of the quests | `echoVision.ts`, `EchoSight.ts`, `WalkScene.ts`, `shared/aethera.js`, `shared/progression.js` + `.d.ts`, `server/app.mjs` |
| **B. A world that answers** | After each Echo Fragment something visible returns: a mural, lit windows in the empty district, a person back in the market | `places.ts`, `grounds.ts`, `aetheraPeople.ts`, `things.ts` |
| **C. Three choices** | Section 5 | `shared/aethera.js`, `shared/progression.js`, `server/app.mjs`, `WalkScene.ts`, `aetheraPeople.ts` |
| **D. Masters and Veyr** | Tuning by simulation; armour that breaks, light that changes, a stage that moves; *The Unbroken Record* as a rematch | `aethera.ts`, `Trial.ts`, `RoadFight.ts`, `activities.js` |
| **E. Grades and collection** | A breakdown after each fight, best grade kept, an Aethera page | `activities.js`, `progression.js`, `rewardText.ts`, `JourneyScene.ts` |
| **F. Staging and sound** | The scene where the three fragments join, played by the figures; ambience, footsteps, guardian music | `EncounterScene.ts`, `postures.ts`, `headArt.ts`, and the sound files on the sound branch |

A comes first because B and C both use what it saves. D can run beside them. F's sound must wait for `feature/sound-overhaul`.

## 5. Three choices that fit the story (proposals)

| Choice | Now | Later |
|---|---|---|
| **Bram's battle.** An echo shows that he retreated at the south wall, and that this saved forty people. Tell everyone, tell only him, or keep it | The market treats him differently; his quest ends in one of three ways | He appears, or does not, in the last scene |
| **Captain Elira.** Show her what was found in the archive, or keep it from her | If shown, she opens a second way into the archive. If not, her guards are at the door | Who holds the palace afterwards |
| **The fourth record.** Read it out to the kingdom, or keep it among the three | Aethera's closing words | One saved mark for later chapters |

All three come together again before Veyr, so the main story stays one story. None of them reveals who gave the order before the
Sovereign, or what lies under the seals, and none contradicts the approved line about the Archivist.

## 6. What I would leave out, and why

- **Stealth, escorts, rooftop chases.** Each needs movement, enemies or scrolling that the game does not have: walking is one screen wide
  and flat. One of them done well costs about as much as stages A and B together, and serves one quest.
- **Daily routines.** The game has no clock. People who move after story events give most of the effect for far less.
- **D to S+ grades.** Six goals give four honest grades. Two more letters would need two more goals, or they would mean nothing. A
  breakdown says more than a new letter.
- **Rewards that make fighters stronger.** You ruled these out, and the game's titles and sashes already work without them.

## 7. Pictures and sound needed

- **Pictures:** a second state for three places (market, fallen district, palace); two or three more faces (worried, glad, thoughtful) and
  a few gestures (offer, point, kneel) in the game's own figure style; Veyr with broken armour.
- **The twelve hand-painted backgrounds** are being drawn in the other session. Second states should wait until you approve those.
- **Sound, for the sound branch:** an echo tone (on, off, right, wrong, whole), ambience for six areas, footsteps for six floors, guardian
  music in layers. Voices are not planned.

## 8. Risks

| Risk | What keeps it safe |
|---|---|
| Old saves | New fields are only ever added, checked by `sanitizeSave`, and ordered by `mendAethera` |
| A new game with an old server | The server has to know the new fields first. A push to `main` updates both, but not at the same moment |
| `WalkScene` is shared with Chapters 1 to 3 | The `walk` suite has to pass unchanged at every stage |
| Puzzles that are too hard or too easy | Tests cannot tell. It needs people who have not seen the answer |
| Other branches change the same files | Sound, art and online play are all unmerged. Each stage should be small and merged in turn |
| Phone memory | Places are already forgotten on leaving; second states must be too |

## 9. The Echo Vision prototype

**Where:** the Courtyard of Repeating Steps, Amara's place. **Try it:** `try-echo.html` on a local server. **How:** `V`, a controller's Back button, or ECHO on a phone.

The room darkens and Amara appears three times, each repeating one movement. Three rows of footprints cross the floor. The faintest is
the oldest, and the toes show the way she walked. Work out the order, then do the movements in that order beside each echo. A wrong one starts it over
and gives a clearer hint, never the answer. At the end the player learns why she chalks the same lesson every day.

It shows a clue that has to be read, rather than lighting up what can be clicked. The answer is a martial-arts form, done by the hero.

**Not in it on purpose:** it is not saved, gives no reward, and opens nothing. The words are proposals. The sounds are borrowed.

**Checked:** 911 unit tests; browser suites `echo` 11, `aethera` 17, `aethera-fights` 3, `walk` 19, `chapter1` 21, `chapter2` 19, `chapter3` 17
and `touch` 48 checks, no failures. The controller was tested only through the key its button sends, and no real phone was used. The
other browser suites were not run.
Files: `src/road/echoVision.ts`, `src/road/EchoSight.ts`, small additions to `src/scenes/WalkScene.ts`, and tests.

## 10. Decisions needed

1. **Does Echo Vision feel right?** If so, stage A begins with four or five more memories.
2. **The order** A to F, or combat first?
3. **The three choices** in section 5: yes, no, or other ones?
4. **Leaving out** stealth, escorts, chases and routines: agreed?
5. **Chapter 4 or a story beside the road?** Region 4, *The Sea of Answers*, is already live and is in players' saves, so Aethera has no number yet.

## 11. What was built (2027-01-01)

| Stage | Built | Main files |
|---|---|---|
| **A. Echo Vision** | Five memories of four kinds (in what order, when, which one, where), saved and part of two quests | `echoVision.ts`, `EchoSight.ts`, `shared/aethera.js` |
| **B. A world that answers** | Five changes in the scenery, people who appear or move on, a stair behind a shelf | `world.ts`, `aetheraPeople.ts`, `grounds.ts` |
| **C. Three choices** | Bram, Elira, the last record. None closes a part of the story or pays more than another | `choices.ts`, `ChoicePanel.ts` |
| **D. Masters and Veyr** | Armour that breaks in four states, a light for each phase, a floor that turns under both fighters, *The Unbroken Record* | `plateArt.ts`, `Trial.ts`, `RoadFight.ts`, `aethera.ts` |
| **E. Grades and collection** | The six things a grade is made of beside the result, the best grade kept, an Aethera page in the Journey, two titles | `ledger.ts`, `EncounterScene.ts`, `JourneyScene.ts` |
| **F. Staging** | The fragments join at the waystone, played by the three heroes; three faces, three gestures | `Joining.ts`, `headArt.ts`, `postures.ts` |
| **Announcer** | Rounds, fight, K.O., win, lose and the rest | `announcer.ts`, `docs/ANNOUNCER.md` |

**Different from the plan**

- The choices follow what Echo Vision shows, so Bram's is about the boy he left in the rain, not about a retreat that saved forty people.
- No new sound for places, footsteps or the guardian: that is on the sound branch and has to be merged first.
- The scenery changes are painted by the game, on top of the present places. They have to be checked against the hand-painted backgrounds.
- The aim of rising difficulty is only partly met: Kiran and Veyr are about equally hard.

**Difficulty**, measured with a stand-in player over 200 fights each, as share won (Normal, as Kai / Hard / only mashing buttons):

| Opponent | Normal | Hard | Mashing |
|---|---|---|---|
| The Ash Rider | 84% | 61% | 28% |
| Amara | 72% | 57% | 0% |
| Kiran | 69% | 37% | 0% |
| Suriya | 74% | 59% | 15% |
| Veyr | 76% | 36% | 0% |
| The Unbroken Record | 56% | 23% | 0% |

A stand-in is not a person. These numbers compare the fights with each other; how hard they feel only playing can tell.

**Still open:** whether Aethera is officially Chapter 4; all words are proposals; nobody who does not know the answers has tried the
puzzles; no real phone or controller was used.
