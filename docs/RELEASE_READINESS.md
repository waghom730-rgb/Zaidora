# Chapters 1 to 3: ready to be played, not ready to be released

**Branch:** `release/chapter3-candidate` · **Date:** 2026-12-30 · Not pushed, merged or deployed. `main` is untouched and Chapter 4 has not been started.
This page was first written for the review of that morning, when the game was as at `9d2655b`. **Since then** the owner's answers were built: the story mended
([STORY_DECISIONS](STORY_DECISIONS.md)), three masters renamed and redrawn ([MASTER_BATCH_1](MASTER_BATCH_1.md)), and Ravi Varma's sword-and-shield duel ([WEAPON_DUEL](WEAPON_DUEL.md)).

## What stops a release

| Blocker | Who |
|---|---|
| Nobody has played Chapters 1 to 3 from start to end | Owner |
| No real iPhone, Android phone, weak laptop, controller or Safari has run it | Owner, with the devices |
| The live save server does not know the new quests, stones and abilities | Owner approves the update |
| Nobody who practises the arts has read their masters | Outside readers |

Not blockers, but wanted: masters who fight differently ([MASTER_VARIETY](MASTER_VARIETY.md)), and artwork by an artist.
**No open game bug is known.**

## The browser test that failed

"A road fight after it carries nothing over" starts a fight and checks that the player is unhurt.

**Cause: the test, not the game.** The line that started the fight also handed the game's scene object back to the test program. Copying it out took
4 to 10 seconds, instead of about a millisecond. A fight goes live after 4.2 seconds, so on a busy machine the opponent had already
hit the player before the check looked.

| Twelve tries each, on a busy machine | Fight already live | Player already hurt |
|---|---|---|
| Old way of starting | 8 | 2 |
| New way | 0 | 0 |

The same mistake was in 36 places. All now use one helper, `startScene`, which also waits for the *new* scene: some tests had been relying on the
accidental delay. No time limit was raised, and no check was removed or weakened. A full run is also more than twice as fast.

## Test results

**With the weapon duel (`195f530`):** browser checks, every suite: **683 passed, 0 failed**, one full run. Unit tests with a local test database:
804 passed, 1 skipped. Type check and build: no errors. The full run before it had 10 failures. Two were real and are mended (a line too long for a phone,
and a master's drawings left in memory). The other eight were checks that press a button for 35 to 50 ms, on a computer that was freezing for up to
a third of a second; they passed without any change to them.

**The morning's review, before the duel:**

| | |
|---|---|
| Browser checks, every suite, five groups side by side | **653 passed, 0 failed, three full runs in a row** (before: 652 and 1) |
| Unit tests, with a local test database | 779 passed, 1 skipped (an optional audit that is run by hand) |
| Type check, production build | No errors |
| Among them | Old and damaged saves, accounts, chapter progress, abilities, the CPU |

## Chapters 1 to 3, read as a player would meet them

| | Finding |
|---|---|
| Progression | Every chapter opens, ends and hands over to the next; every quest can be finished and pays once. Covered by tests |
| Saves | Old, damaged and offline saves are covered, and accounts against a real local database |
| Story | The six contradictions are mended |
| **Repetition** | **The main weakness.** All twelve meetings have the same shape: words, a fight, words. Five of the nine masters fight much alike; Ravi Varma and the three of Chapter 1 no longer do. No master asks for anything but a fight, although the design bible (§2.3) wants some to refuse at first |
| Commanders | Different from each other, on paper and in simulation. Whether they feel fair is for a person to say |
| Hard | Settled by the new habits: Lin Zhaoyu and Han Seo-yeon used to win more often than the Gatekeeper who follows them |
| Side quests | Ten: four ask for something in a fight, three wait for the commander, three are only talk. Rewards rise from 60 to 130 XP |
| Kai, Mira, Ren | Kai has the prologue. Ren joins in Chapter 2 and Mira in Chapter 3. They talk in scenes, but do not walk beside Kai or help in a fight |

No defect was confirmed here, so nothing was changed.

## The world

| Region | People | Quests | Carved stone | Shrine | Training place | Secret path | Own sound |
|---|---|---|---|---|---|---|---|
| 1 The Three Gates | 4 | 3 | yes | – | – | – | – |
| 2 The River of Blades | 5 | 3 | yes | – | – | – | – |
| 3 The Long Measure | 6 | 4 | yes | – | – | – | – |
| 4 to 10 | – | – | yes | – | – | – | – |

- **Travel:** every open region can be reached at once from the road's map, and on foot from its neighbours.
- **The shrine and Devran's lessons exist**, but only on the challenge page.
- **The setting tells little by itself.** Each place has a painted view of its own, but the stone is the only thing in it to look at.
- **Suggested first step, regions 1 to 3 only:** a sound for each region; one training post per region that opens an existing lesson; one side path per region with something to read.
- Regions 4 to 10 were left empty: filling them is Chapter 4 work.

## The energy effects

Looked at in pictures from the game and measured. They are **drawn by a program, not by hand**.

| | |
|---|---|
| Readable | Yes. Kai's dragon, Mira's moon, Ren's disc and Kaen's fireball differ in shape as well as colour. Judged against the evening dojo, not all arenas |
| Impact, guard, clash | On the opponent; a blue wall with no burst; a gold seam where the shots meet |
| **Less variety than "18 sheets" suggests** | They are **11 different drawings**. All four fighters share one charge and one launch in other colours, and Kai and Kaen share one explosion |
| Ultimates | The last hit covers both fighters for up to half a second. Powerful, but the fall is hidden |
| Dragon Tempest | Its flames are older and flatter than the new effects. The finish turns the whole screen pale for a moment; the reduced-effects setting removes it |
| Speed | On a phone-sized page with the processor slowed six times, a step took 3 to 5 ms with or without shots, out of the 16.7 available. A stand-in, not a phone |
| Left behind | Nothing visible |

**For an artist, in this order:** a charge and launch for each fighter, Kaen's own explosion, then Dragon Tempest.

## Decisions needed

1. Does Ravi's duel feel right and fair? The other eight masters follow the same standard, one at a time.
2. May regions 1 to 3 get sounds, training posts and side paths?
3. After you have played it and tried it on real devices: the release itself.

## The order of a release

The planned order (update the server, then push, then merge) **cannot work as it stands**. Render builds the save server from `main`
(`render.yaml`), so a Manual Deploy before the merge puts the *old* server up again. And by [DEPLOY](DEPLOY.md), a push to `main` deploys the game and
the server together, with nothing to make sure that the server is first. A working order, each step only with your approval:

1. Back up the live database, and check that the backup can be restored.
2. **Push `release/chapter3-candidate`** (not `main`). Vercel may build a preview of it, and a preview uses the **live** save server: don't sign in there yet.
3. In Render, set the service's branch to `release/chapter3-candidate` and deploy.
4. `/api/health` says `"db":true`. With a throwaway account: sign in, win a road fight, read a stone, finish a quest, reload. Open an old account too.
5. Merge into `main`. Vercel puts the game up.
6. Set Render's branch back to `main`, and check account saves again.
7. **Never go back to the older server afterwards.** It erases progress that it does not know. To go back, restore the backup.

This was read from the repository's files. The settings in the two dashboards were not looked at, so compare them first.
More: [CAMPAIGN_AUDIT](CAMPAIGN_AUDIT.md) §8.
