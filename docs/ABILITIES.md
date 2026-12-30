# Hero abilities

Kai, Mira and Ren each have four energy abilities and their own ultimate. Everything about an ability is in one line of
`src/combat/abilities.ts`; its picture is in `src/render/abilityAnims.ts` (the body) and `src/effects/AbilityView.ts` (the light).
The older specials, fusions, Inferno Dragon and Flow Blossom are unchanged. Kaen, Yoru and the masters have no abilities
and keep every older rule, the energy rules included.

All times are logic steps of 1/60 s. "Startup / active / recovery" is the frame data used everywhere else.

| Hero | Key | Ability | Energy | Wait | Frames | What it does |
| --- | --- | --- | --- | --- | --- | --- |
| Kai | Z | Rising Pulse | 15 | 3 s | 7 / 5 / 27 | 9 damage, launches, reaches jumpers |
| | X | Iron Resolve | 20 | 8 s | 14 / 2 / 14 | 4 s: 35% less damage, half guard loss, one light hit shrugged off |
| | C | Warrior's Recovery | 30 | 20 s | 24 / 30 / 14 | 15 health in five parts |
| | V | Crimson Dragon Wave | 35 | 10 s | 26 / 3 / 31 | Projectile, 20 damage, knocks down, beats smaller projectiles |
| Mira | Z | Crescent Pulse | 15 | 3 s | 11 / 2 / 19 | Curved projectile, 9 damage |
| | X | Flowing Guard | 20 | 8 s | 3 / 20 / 20 | Slips one strike and answers for 13; projectiles pass; throws beat it |
| | C | Harmony Restore | 30 | 20 s | 26 / 40 / 12 | 20 health in five parts |
| | V | Lotus Tempest | 35 | 10 s | 13 / 36 / 27 | Six hits, the last knocks down |
| Ren | Z | Afterimage Strike | 15 | 4 s | 15 / 3 / 17 | Runs through to the far side, 8 damage |
| | X | Wind Disc | 15 | 4 s | 11 / 2 / 18 | Returning projectile, 6 damage each way |
| | C | Stillness Recovery | 30 | 20 s | 22 / 24 / 10 | 11 health and 12 energy in four parts |
| | V | Wayfinder's Trace | 35 | 10 s | 12 / 45 / 28 | Five hits from both sides, the last knocks down |
| Each | R | Inferno Dragon / Flow Blossom / True North | 100 | none | 10 / 4 / 40 | 32 damage, with its cinematic |

## Rules
- An ability is paid for, and its wait begins, on its first frame. Interrupted, it is lost.
- One at a time, on the ground, never while stunned. Attacking ones also follow a normal attack that connected.
- **Energy** (0 to 100, `EnergyManager.ts`): attacks, guarding and parrying as before. New, only for a fighter with an open
  ability: 0.35 for each point of damage taken, and after two seconds without a hit either way, 2.4 a second up to 20.
  Hitting an opponent who has pressed nothing for ten seconds gives none (practice excepted).
- **Healing**: refused at full health and after two in a round, for free. Any hit stops it and counts as a counter hit. What has
  already come stays. No protection while healing.
- **Projectiles**: gone after hitting, leaving the stage, or five seconds. Where two meet, the weaker is gone and equals both
  are. A parried one flies back once, for whoever parried it.
- A new round clears waits, Iron Resolve and the count of heals. Energy carries over, as it always did.

## When they open
Level 3; level 5 and Apprentice; level 9 and Adept; level 15 and Expert, the rank being the best in any one martial art
(`ABILITY_UNLOCKS` in `shared/progression.js`). Nothing is stored: it is worked out from the level and mastery the save already
has, which the server checks for accounts, so older saves need no change and a save can't claim an ability. Ultimates open in the
story: Kai after two commanders, Mira after her Echo, Ren after the Archive. In the Style Lab they are always there.

## Controls
| | Abilities 1 to 4 | Ultimate |
| --- | --- | --- |
| Keyboard | Z X C V | R |
| Controller | right stick up, right, down, left | RT + RB |
| Touch | a row of four above the styles | ULT |

All can be changed under CONTROLS.

## The CPU
`src/systems/abilityAI.ts`, used by `EnemyAI` only for a fighter with abilities. Two foes have them: the Echo (Mira's first two)
and Kai at the end of Mira's story (all four and the Inferno Dragon). Over 120 simulated fights each, the player's own abilities
raise an average player's chances on the later road by about 0 to 15 points; no foe was retuned.

## Tests
`tests/abilities.test.ts`; `node tests/browser/run.mjs abilities abilities-touch abilities-cpu`.

## Decided (2026-12-29)
- **Wayfinder's Trace** is Ren's fourth ability, not his ultimate.
- **True North** is the name and look of Ren's ultimate.

## Notes
- Another brief calls Afterimage Strike "Afterimage Step". The game uses Afterimage Strike.
- No ability uses a beam, several shots at once, an explosion or a projectile thrown in the air, so none of those was built.
