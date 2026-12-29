# Dragon Tempest

**Branch:** `feature/dragon-tempest`, which joins `feature/chapter1-complete` and `feature/abilities`. **Date:** 2026-12-29.

A form, not a move: for ten seconds Karate and Kalaripayattu are one. This is a fictional game technique, not an authentic
combined tradition; neither art teaches it. The names, the look and the timeline follow the owner's concept sheets. The unlock
rule and all spoken lines are proposals.

## Opening it

1. Master in Karate and in Kalaripayattu.
2. Then win the trial **Tempest of the Seals** (Journey, Challenges). The trial lends the form: until it is used, the Echo takes a
   quarter of all damage. Running out of time is a loss.

The save keeps only the won trial and the number of hits. Whether the form is open is always worked out from the trial and both
ranks, so a report from the game cannot simply claim it.

## Using it

Kai, Mira and Ren can all use it (decided 2026-12-29).

Full energy: land the heavy attack, switch between Karate and Kalaripayattu (either way), then the ultimate button within 14
steps of the switch. It takes all 100 energy. The fight stands still for 60 steps the first time in a match, 24 after that.

| Button | Blow | Startup / active / recovery | What it is for |
|---|---|---|---|
| Punch | Dragon Step | 7 / 5 / 12 | Closes the gap |
| Light kick | Tempest Arc | 12 / 6 / 17 | Wide spinning kick |
| Heavy kick | Rising Fang | 9 / 5 / 16 | Launches |
| Heavy, or special | Storm Breaker | 15 / 4 / 23 | Breaks the guard (80), cracks the floor |
| Ultimate, 50 energy | Dragon Tempest | 30 still + 150 | The last blow: 36 damage, and the form ends |

- It lasts 600 steps. The bar where the styles were shows how long; it flickers for the last two seconds.
- No style can be chosen meanwhile. The CPU does not use it.
- One combo in the form still cannot pass 50 damage (searched over 3,000 random sequences in `tests/tempest.test.ts`).
- The finisher is 180 steps long in all, as on the first sheet; the second sheet says 192. Later in a match it is shorter.
- Reduced effects: no flash, no shake, fewer threads of wind.

## Ranks

Hits in the form: Awakened 0, Gale 15, Storm 45, Dragon 90, Tempest 160. They are for show and give no strength. The last one
gives the title "Tempest Dragon". The sheets also name an aura and a finisher cinematic as rewards: everyone who has the form
sees both already, so nothing is held back.

## Balance of the trial

Played by stand-ins with an average player's reactions, normal difficulty: the one who uses the form wins more than half of the
fights, the one who never does at least 20 points fewer (`tests/tempest.test.ts`). People have not tried it yet.

## Where it lives

`src/combat/tempest.ts` (rules), `styleMoves.ts` (frame data), `Fighter.ts` (entering and leaving), `ultimate.ts` (short versions),
`render/styleAttacks.ts` and `ultimateShow.ts` (poses), `effects/UltimateView.ts` (light), `road/sideFoes.ts` (the trial).
Browser suites: `tempest`, `tempest-touch`.

## Known limits

- On a phone in the Style Lab, the last line of the practice notes comes close to the stick.
- **The save server must know the trial and the hits**, or it won't keep them: it needs a deploy after the merge.
- Speed on a fast Mac: about 60 frames a second, with 4.5 ms of work per frame in a fight. The form adds nothing measurable to that;
  joining `feature/abilities` added about 1.1 ms (3.4 before). Look there first if a weak laptop struggles.
