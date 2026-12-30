# Ravi Varma's weapon duel

**Date:** 2026-12-30 · Built on `release/chapter3-candidate`, not pushed or merged. The first of the nine masters of Chapters 1 to 3 to fight in a way of their own.

> **What is traditional and what is not.** Sword and shield (*vaalum parichayum*) belong to *angathari*, the metal-weapon stage of Kalaripayattu
> ([Kerala Tourism: Angathari](https://www.keralatourism.org/kalaripayattu/disciplines/angathari), [Vaalpayattu](https://www.keralatourism.org/kalaripayattu/angathari/vaalpayattu)).
> **The names of the attacks, Agni Vyuha among them, the movements and the shape of the blade are the game's own.** No source was found for them.
> A practitioner has to see the movements, the clothing and the lines before any of it is called authentic.

## How it goes

1. **Meeting.** Ravi hands Kai a second sword and shield: "no longer, and no sharper".
2. **Lesson**, at the first meeting only: three cuts, two blocks, one parry, one step back. Nobody is hurt. A part ends by itself after eight tries, and Enter or a tap skips it all.
3. **The duel**, in three phases:

| Phase | From | What changes |
|---|---|---|
| The Space Between | the start | Keeps the point between the two of you; one or two cuts, then waits |
| Shield and Blade | 66% health | Parries more, bashes with the shield. Announced: *The Turning Step*, *The Lion Leaps* |
| Agni Vyuha | 33% health | The final test, announced by name and answer |

4. **Afterwards** the swords go back on the wall. The seal, Mira and the quests follow as before.

## The attacks

Steps of 1/60 s. Both sides have the same moves, reach and damage; only the colours differ.

| Attack | Button | Startup | Active | Recovery | Damage |
|---|---|---|---|---|---|
| Crescent Cut (then Returning Cut) | punch | 8 (9) | 3 | 14 (16) | 6 (7) |
| Rising Fang | kick | 11 | 4 | 19 | 9 |
| Falling Edge | heavy | 20 | 4 | 26 | 15 |
| Turning Blade | heavy kick | 17 | 5 | 27 | 12, knocks down |
| Shield Breaker | throw | 9 | 3 | 19 | 4, wears a guard down fastest |
| Serpent Combination | special, 50 energy | 17 | 27 (three cuts) | 27 | 5 + 5 + 9 |
| Agni Cut, the last of Agni Vyuha | down + heavy | 30 | 4 | 38 | 18, knocks down |
| Leaping Cut | in the air | 8 | 6 | 12 | 9 |

**Twin Guard** is the raised shield and the answer after it. **Agni Vyuha** is a sequence of five attacks and steps: 66 steps of warning, then 80 steps open. Warnings are longer on Easy and shorter on Hard, as for the commanders.

## The rules

- **The blade hits where it is drawn.** The hitbox follows the sword step by step, and a test holds the two together.
- **The shield is a place of its own**, in front of the body, not the ordinary guard. 15% of a blocked cut comes through, but never ends the fight.
- **Clash:** both blades meet, both are thrown back, nobody is hurt. It has its own movement, sound and sparks.
- **Disarm:** only a shield bash that answers a parry. The sword is gone for 2.5 seconds.
- **The weapon belongs to one fight.** Nothing is saved, and every other fight is empty-handed as before.
- **Progress:** an armed fight counts towards Kalaripayattu mastery like any other in that style. There is no extra reward, because that would need the save server.

## Difficulty

Share of seeded, simulated fights won by a stand-in player: 500 against Ravi, 300 against each other master. Health is unchanged (105).
In the duel only the CPU's skill changes with the difficulty, so that both swords stay equal.

| | Easy, beginner | Normal, beginner | Normal, average | Hard, average |
|---|---|---|---|---|
| **Ravi** | 88 | 62 | 86 | 70 |
| The other eight, lowest to highest | 89–98 | 60–82 | 81–94 | 42–70 |

- Ravi is at the hard end on Easy and at the easy end on Hard. A player who only mashes buttons never wins. A fight lasts 23 to 28 seconds, like the others.
- The warning of Agni Vyuha appears about once per fight, and its last cut is reached in about 40% of fights. A blow during the shielded warning does not simply cancel it.
- 46 other opponents, 12 fights each, gave exactly the same results before and after.
- A simulated player is not a person, and does not read the warnings. **Whether it feels fair is for you to say.**

## Still open

- A person has to play it; a controller and real phones have not been tried.
- "Rising Fang" is also the name of a Dragon Tempest blow. One of the two should change.
- The drawings are made by a program, not by an artist.

Code: `src/combat/weapons.ts` (moves and rules), `src/combat/habits.ts`, `src/render/blade.ts`, `src/road/WeaponLesson.ts`, `RAVI_DUEL` in `src/road/regions1.ts`.
Tests: `tests/duel.test.ts`, `tests/browser/duel.mjs`.
