# Campaign audit, Chapters 1 to 3

**Branch:** `release/chapter3-candidate` · **Date:** 2026-12-30 · Read from the game's own data, all ten regions and both hero
stories. **Every line, name and new quest is still a proposal for the owner.** Nobody has played the chapters from start to end.

## 1. Story

### Mended
| What was wrong | What was done |
|---|---|
| The masked stranger starts the whole story, then is not mentioned by anyone on the road until Chapter 4. The first region opens with "somebody walking ahead of Kai, opening doors" and never says who | The Gatekeeper and Pak Surya have each met "a face of bone". An optional quest in Chapter 3, *A Face of Bone*, finds a cut-out page in the Order's staff ledger. It hints that the stranger belonged there. It does not say who they are; Chapter 6 still does that |
| Coming back to a master Kai had beaten replayed the first meeting ("I came about the seal") | All twelve opponents of Chapters 1 to 3 have a line for a rematch |
| Commanders changed phase without a word | One line each, in their own voice |

### Decided on 2026-12-30, and mended
All six were settled by the owner and are in the game: [STORY_DECISIONS](STORY_DECISIONS.md). The table shows what was wrong.

| Question | Where |
|---|---|
| **Who made the seals?** The carved stones say thirty teachers did, and that a thirty-first person, "the messenger", was shut *outside*. The Regent and the Sovereign say the First Guardian made them, and was locked *inside*. Both can be true only if somebody says so | `stones.ts`, regions 6 and 10 |
| **Is the Sovereign asleep?** The Sovereign gives orders after the prologue and after each of Chapters 1 to 3. The Regent says "while our Sovereign sleeps", and Devran says the one inside "will wake" | `chapter1.ts`, regions 1–3, 6, 10 |
| **One name.** "Eclipse Sovereign" in the design bible, "Sovereign of Shadows" in the game, who sits in the "Eclipse Sanctum" | bible §3, region 10 |
| **Two messengers.** The Order's "Shadow Messenger" and the messenger of the carved stones are different people with one word between them | `types.ts`, `stones.ts` |
| **The stranger's pronoun.** "He" in the prologue, "they" from Chapter 4 on | `chapter1.ts`, `regions1.ts` |
| The Judge is "they" to Colette and "he" to everyone else | region 3 |

### Holds together
Seal counts (3, 6, 9, 21, 24, 27) are right everywhere. Ren's teacher is followed step by step from Ren's story through the river
to the Marshal. Devika, the numbered clerks and the lighthouse agree between the road and the hero stories.
Each region has its own question, and no two commanders want the same thing. No mission was found to be filler, but the shape
"meet, fight, talk" never varies; see section 4.

## 2. Villains

The roles asked for are already filled, so **no villain was added**: a second set would say the same things twice.

| Role | Who fills it | Suggested name |
|---|---|---|
| Central antagonist | The Sovereign of Shadows. Heard after the prologue and Chapters 1 to 3, seen only in region 10; the identity comes out in region 6 | Eclipse Sovereign: same person. Decided: Sovereign of Shadows |
| Historical manipulator | The Iron Judge, who strikes arts out of the record | The Archivist **already exists**, in Ren's story, takes no side, and decides what is kept |
| Deceptive operative | The Masked Regent, who cut the First Guardian's face off the wall | Veiled Hand |
| Powerful enforcer | The Gatekeeper early, the Colossus and the Chain Master late | Iron Warden |
| Fallen disciple, recurring | The stranger with the bone mask, who trained the Order's Enforcers and left | Fallen Disciple |

| Commander | Wants | Believes | Tie to a master or hero | Afterwards |
|---|---|---|---|---|
| Gatekeeper | That nobody is hurt by what they learn | A closed gate never hurt anyone | Was Han Seo-yeon's student | Opens the pass, carries Marta's sacks, returns in an ending |
| Twin Fang | To stop feeling a death | Two can live in one | Took Ren's teacher | Opens the water gate, tells where the teacher is |
| Iron Judge | One perfect style | Everything can be weighed | Closed Ravi Varma's kalari | Writes "inconclusive"; the ledger returns in an ending |
| Oathbreaker | Never to have to choose again | An oath weighs one child | Wrestled at Cemal's festival | Lights the lamp, points to the stranger |

Regions 5 to 10 have the same parts written. The one weak link is the Regent, who is not foreshadowed before region 6.

## 3. The thirty masters

All thirty are there, one tradition each, none twice and none added. Each has a name, a place, a named special, at least one fight
rule, words before and after, words when Kai loses, and a lesson.

| Region | Masters |
|---|---|
| 1 | Hideo Arakawa, Karate · Lin Zhaoyu, Sanda · Han Seo-yeon, Taekwondo |
| 2 | Kru Somchai, Muay Thai · Ligaya Santos, Arnis · Pak Surya, Pencak Silat |
| 3 | Ravi Varma, Kalaripayattu · Colette Marchand, Savate · Viktor Sokolov, Sambo |
| 4 | Noa Ben-Ami, Krav Maga · Theron Kallias, Pankration · Cemal Çelik, Yağlı Güreş |
| 5 | Baatar, Bökh · Moussa Diop, Laamb · Saya Ko Htet, Lethwei |
| 6 | Sovann, Bokator · Tran Minh Anh, Vovinam · Cikgu Rahman, Silat Melayu |
| 7 | Ueli Brunner, Schwingen · Sigrún Hallsdóttir, Glíma · El Cometa Azul, Lucha Libre |
| 8 | Dana Brooks, American Kickboxing · Arthur Pell, Catch Wrestling · Levan Beridze, Chidaoba |
| 9 | Rustam Yusupov, Kurash · Morshed Dariush, Varzesh-e Bastani · Joaquim Faria, Jogo do Pau |
| 10 | Tesfaye Lemma, Donga · Musa Dan Dambe, Dambe · Mestra Iara, Capoeira |

**Incomplete**
- **Movesets are shared.** Eight masters use the wrestling set and six the boxing set. Four pairs have the same set *and* the same
  kinds of rule, and differ mainly in look, pace and words: China and Senegal, Russia and the UK, Israel and Nigeria, Mongolia and Switzerland.
  Measured in fights, the closest are Mongolia and Switzerland, and the UK and Uzbekistan: see [MASTER_VARIETY](MASTER_VARIETY.md).
- **Bodies are shared.** Thirty masters are recolours of five bodies. No master has drawings of their own.
- **Wrestling is thin.** One throw serves Bökh, Schwingen, Glíma, Kurash and the rest.

**For somebody who practises or knows the art** (raised from general knowledge, not checked with anyone)
- The specials ("Dragon Fist", "Frost Lock") are inventions of the game, and should never be presented as traditional techniques.
- Donga is known from the Suri and Mursi of south-western Ethiopia. The game sets it on "the High Plateau", with a name from elsewhere in the country.
- Several "surnames" are titles or bywords: Kru, Cikgu, Morshed, Saya, Dan Dambe.
- Seated, standing and bowing customs in Yağlı Güreş, Varzesh-e Bastani and Kalaripayattu.
- Arnis and Jogo do Pau are stick arts fought here with empty hands. The words explain it; practitioners should say whether that is acceptable.

## 4. Quests and exploration

| Region | People | Side quests | Carved stone | Chapter's end |
|---|---|---|---|---|
| 1 The Three Gates | 4 | 3 | Moon Gate Courtyard | Two pictures |
| 2 The River of Blades | 5 | 3 | The Terraces | Two pictures |
| 3 The Long Measure | 6 | 4 (one new) | The Dawn Kalari | Two pictures |
| 4 to 10 | none | none | one each | None. These are Chapters 4 to 10, which wait for the owner |

- Every quest ends, pays once, is saved step by step and is checked by the server's rules. Of the ten, four ask for something in a
  fight, three wait for a commander, and three are carried by talking alone.
- All ten regions can be walked, and every one is reached from the map (fast travel). A commander's place can be entered before he can be fought.
- **Hidden shrine and training:** Devran's three lessons, the shrine and the trials exist, but only on the challenge page. They have no
  place in the walked world. Putting Devran in the Sunset Dojo is easy, but region 10 has Kai surprised that Devran left the village.
- Mira and Ren cannot walk the road.

## 5. Commanders in a fight

New: the three commanders of Chapters 1 to 3 have attacks nobody else has. Each is **announced by name with its answer**, can be
**stopped by a blow during the warning**, and leaves them **open when it misses**. They are made of ordinary blows, so guarding,
jumping and parrying work as always. Data in `regions1.ts`, rules in `SetPiece.ts`.

| Commander | Phase | Attack | Answer | Warning | Open afterwards |
|---|---|---|---|---|---|
| Gatekeeper | 1, 3 | The Bar Falls: two slow heavy blows | Guard, then strike back | 50 | 48 |
| | 2, 3 | Turned Away: a rush into a throw | Jump, or hit first | 46 | 50 |
| Twin Fang | 1, 2 | Two Bites: in, out, in again | Keep guarding | 38 | 44 |
| | 2 | The Jaw Closes: from above, then low | Guard | 36 | 46 |
| Iron Judge | 1, 3 | Exhibits One, Two, Three: three blows with waits between | Wait for the third | 44 | 46 |
| | 2 | A Leading Question: steps in and out to draw a swing | Don't swing | 40 | 52 |
| | 3 | The Last Word: two blows, then a throw | Guard two, jump the throw | 44 | 54 |

Pictures: [a warning](bosses/gatekeeper-tell.jpg), [another](bosses/twinfang-tell.jpg), [a change of phase](bosses/judge-phase.jpg).

Steps of 1/60 s, on Normal. Warnings are 35% longer on Easy and 15% shorter on Hard. The same commanders use them in Boss Rush
and on the Second Road. Health and damage were not changed.

**Measured by simulation, 120 fights each, before → after:**

| | Easy, beginner | Normal, average | Hard, average | Button mashing |
|---|---|---|---|---|
| Gatekeeper | 95 → 90% | 84 → 90% | 88 → 77% | 0 → 0% |
| Twin Fang | 81 → 80% | 74 → 85% | 63 → 64% | 0 → 0% |
| Iron Judge | 76 → 77% | 78 → 75% | 60 → 63% | 0 → 0% |

With 120 fights, a difference of about ten points can be chance. The stand-in player does not read the announcements.

**The CPU** already weighs distance, energy, health, the clock, corners, its own guard, projectiles, openings and the player's
habits, sees everything late by a human reaction time, and heals only as Mira or Kai would (twice a round). None of that was changed.
The seven later commanders have no attacks of their own yet.

## 6. Balance, Chapters 1 to 3

Share of 100 simulated fights won: a beginner on Easy, an average player on Normal and Hard.

| | Easy | Normal | Hard | Length |
|---|---|---|---|---|
| Japan | 97 | 92 | 72 | 19 s |
| China | 83 | 93 | 57 | 21 s |
| South Korea | 92 | 93 | 62 | 21 s |
| **Gatekeeper** | 94 | 83 | 67 | 35 s |
| Thailand | 84 | 83 | 40 | 24 s |
| Philippines | 81 | 92 | 51 | 19 s |
| Indonesia | 96 | 90 | 58 | 20 s |
| **Twin Fang** | 82 | 72 | 34 | 34 s |
| India (before the weapon duel; now see [WEAPON_DUEL](WEAPON_DUEL.md)) | 91 | 90 | 63 | 24 s |
| France | 96 | 79 | 44 | 21 s |
| Russia | 94 | 80 | 50 | 23 s |
| **Iron Judge** | 82 | 67 | 35 | 34 s |

It falls gently, and on Normal each commander is the hardest fight of the chapter. On Hard, China and South Korea are harder than the Gatekeeper. Nothing was retuned. Simulated players are not people.

## 7. Combat and progression

Checked against the code and its tests; no fault was found and no rule changed: four abilities per hero, ultimates, healing (twice a
round, stopped by any hit), shared energy, waits, projectile clash and return, guard and parry, air attacks, throws and escapes,
launchers, combo routes, the fusions, Dragon Tempest, mastery ranks, levels 1 to 100 and what they open. There is one XP and level system;
arcade upgrades are separate and do not reach the road.

## 8. Saves

**Mended**
- A guest's save that could not be read was replaced by an empty one. Now the last good copy is used and the damaged text is kept.
- With nobody signed in, some changes wrote an empty save over the guest's.

**Checked:** old saves without any of the new fields, damaged fields, accounts against a real local MongoDB, offline play sent later, and
the same report sent twice. The new quest needs no change to the save's shape.

**Known limit:** the game open in two tabs as a guest, the last tab to save wins.

### Before the save server is updated (not done; nothing was deployed)
1. Take a backup of the Atlas database and check that it can be restored.
2. Deploy the **server first**, then the game. Render builds from `main`, so follow the order in [RELEASE_READINESS](RELEASE_READINESS.md). An older server refuses the new quests, stones and runs. They wait on the player's
   device, but progress made inside a fight for a quest would have to be earned again.
3. `server/app.mjs`, `shared/progression.js` and `shared/activities.js` must come from the same commit.
4. Open `/api/health`: it should say `"db":true`.
5. With a throwaway account: win a road fight, read a stone, finish a quest, reload, and see that all three are still there.
6. **Do not go back to the older server afterwards.** It rewrites a save without the fields it doesn't know, and that loses them for good. To go back, restore the backup.

## 9. Sound

All sound is made by the game's own code. There are no recordings and nothing borrowed.
Missing: voices, a sound for each region while walking, a theme for each commander (all share one), and short themes for Kai, Mira and
Ren's ultimates (only Kaen and Yoru have one). A commander's warning uses the existing "ready" chime.

## 10. Art

The full audit is in `docs/ART_AUDIT.md` on `feature/art-pipeline`. In short: the fighters are jointed cut-outs drawn by code, seen
from one side only, sharing most of their movement. No concept picture was put into the game. The energy effects are in
[ENERGY_VFX.md](ENERGY_VFX.md).

| Still to be drawn | For |
|---|---|
| Model sheet: front, three-quarter, side, back; hands; faces | Kai, Mira, Ren |
| Sprite sheets: idle, walk, run, jump, guard, hit, fall, win, lose, and each attack | Kai, Mira, Ren |
| Hand-drawn versions of the energy effects, which a program draws now | all heroes |
| Bodies of their own | the thirty masters, then the commanders |
