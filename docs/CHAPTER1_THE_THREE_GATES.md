# Chapter 1: The Three Gates

**Branch:** `feature/chapter1-complete` · **Date:** 2026-12-29. The structure (a prologue, then a chapter for each region)
is the owner's plan. **People, quests, names and every line are proposals.**

The First Duel is now called the prologue. Nothing in it changed except that name, and its last page leads straight into this chapter.

## What is in it

| | |
|---|---|
| On foot | The Sunset Dojo, the Moon Gate Courtyard, the Winter Hall, the Iron Pass |
| Main goal | Three seals (Arakawa, Lin Zhaoyu, Han Seo-yeon), then the Gatekeeper. Shown at the top while walking |
| People | Tomo the gardener, Little Bo, Ji-woo, Marta the carter. `!` has something new, `?` is waiting for you |
| Side quests | **The Winter Letter** (carry it to the Winter Hall) · **What It Feels Like** (two parries or counters in one fight) · **Eleven Days of Onions** (open the pass) |
| To find | The region's carved stone |
| End | The Order, only heard; Kai on the road; then a page that counts the chapter up and leads to Chapter 2, or lets you stay |

## Rewards

The chapter pays 150 XP, 100 coins and 2 shards once. The quests pay 60, 80 and 100 XP with 40, 50 and 80 coins, the last also
a shard. Fights raise styles and level as everywhere on the road.

## How the next chapters are made from it

- `src/road/people.ts`: who stands where, how they look, what they say.
- `QUESTS` in `shared/activities.js`: steps are a talk or a fight that passes a test. The game and the server check the same rules.
- `closing` on a region: the pictures and voices at its end. Without it the chapter goes straight to its last page.
- `CHAPTERS` in `shared/activities.js`: what finishing it pays.

## Saving

New field `quests` (steps finished, by quest). Old saves start with none, and someone who already beat the Gatekeeper is paid for
the chapter the next time they earn something. `POST /api/road/quest` is new, so **the save server must be redeployed**; until
then signed-in players keep their quests on the device.

## Not done

- Nobody has played it from start to end. Nobody from Japan, China or Korea has read it.
- The people borrow bodies the game already has.
- Chapters 4 to 10 have their fights, places, stones and words, but no people, quests or closing pictures yet.
