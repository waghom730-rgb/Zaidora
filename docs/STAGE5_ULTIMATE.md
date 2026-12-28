# Stage 5, first half: the Inferno Dragon and reduced effects

**Date:** 2026-12-28 · **Branch:** `feature/ultimate`, from `main` at `15e71cc` ·
**Scope:** section 6 and the reduced-effects setting of [the production bible](COMBAT_VISUAL_PRODUCTION_BIBLE.md).

**Status:** built and tested on this Mac, waiting for the owner's look. **Kai's art, the other half of stage 5, has not
started:** it needs the decisions in section 7.

## 1. What was built

| Part | Result |
|---|---|
| Ultimate (`R`, or RT + RB on a controller) | Style Lab only, on Kaen's body. Costs all 100 energy. 32 damage and a knockdown |
| Cinematic | The seven shots of bible 6.1. Full the first time in a match (2.2 s), then a 1.2 s version without the close-up and the dragon |
| Energy bar | At 100 it glows gold and reads `INFERNO DRAGON · R` |
| Sound | Ready, start, five rising strikes, roar, last hit. 47 effects in all |
| Training | One more trial: `K › R` |
| Reduced effects | **FLASHES & SHAKE** in SETTINGS (the old SOUND menu item) and on the pause screen. It applies to the whole game, not just the ultimate |

Kaen and Yoru have no ultimate. For them `R` does nothing, and RT + RB still gives their own attacks.

## 2. How to answer it

Everything stops for 30 frames as it starts. After that there are 10 frames to respond:

| Answer | Result |
|---|---|
| Guard | No damage and no cinematic. Costs 60 of the guard meter; the attacker is then open for 30 frames |
| Parry | Staggers the attacker, like any parry |
| Jump | Clear if it starts in the first 6 frames |
| Evade | Clear from the 3rd frame on. Pressed at once it ends too early, as against any attack |
| Hit first | Any strike landing by the same frame stops it. The energy is gone |

## 3. Rules added to the bible's

| Rule | Why |
|---|---|
| **It misses anyone off the floor who isn't being comboed** | The bible says a jump beats it, but its hitbox is tall enough to catch someone rising |
| **The zoom is over before the 10 frames** | Zoomed in, the other fighter could be off the screen just when they have to respond |
| **An ultimate landing on the same frame as a strike loses** | Otherwise the cinematic would start on someone who had already hit back |
| **Its damage comes on top of the 50-damage combo limit** | The bible's limit is for combos without an ultimate |
| **A special begun by the first of the two buttons is undone and paid back** | RB alone is the special, so RB then RT would otherwise cost 50 and leave too little |

## 4. Flashes

One gold impact frame at the start and one white flash on the last hit, at least a second apart. A K.O. adds its usual
flash 12 frames later. That is under the limit of three in any second. With reduced effects there are none.

Until the player chooses, the setting follows the system's "reduce motion" option.

## 5. How it is put together

- `ultimate.ts` holds the numbers and which shot plays when. `CombatManager.stepCinematic` replaces the normal step while
  the fight stands still, so the clock, both guard meters and the training refill stop by themselves.
- `ultimateShow.ts` picks the poses, `UltimateView.ts` draws the shots. Both follow logic steps, never real time: a pause or a
  slow computer can't put them out of step.
- `screen.ts` is the only place that flashes or shakes the screen. A test fails if anything else does.

## 6. Known limits

- This is Kaen's body and his face in the close-up. Both are stand-ins for Kai.
- "Inferno Dragon!" is text only. A voice line needs a recording or a licensed voice.
- The five strikes reuse the styles' existing poses; only the opening blow and the uppercut are new.
- The CPU never uses it: only the Style Lab's player has one. Used
  at close range it catches the CPU 41% of the time on Easy, 24% on Normal, 12% on Hard (measured over 300 tries each).
- The bible's thin body outline at 100 energy isn't there. Only the bar glows.

## 7. Decisions needed before Kai

1. Who draws him? Recommendation: one artist for everything, starting with the 28-drawing pilot (bible 7.3).
2. His look. Proposal: short dark hair with one light streak, sleeveless cream jacket, charcoal trousers, gold wrist wraps.
3. The name "Inferno Dragon". Recommendation: keep it.

## 8. Tests

Type check and build pass. Unit and server tests: 414 passed, 1 skipped. Chrome: 241 checks in thirteen suites, all passing in
their latest run. The dragon's drawing was simplified after most of them; the `ultimate` and `stability` suites were run again
after that.

The `stability` suite timed out once while source files were being edited under it, and passed in both runs since.

Frame cost on this Mac's GPU: about 2.5 ms in every shot, the same as ordinary fighting. At most 100 particles.

Not checked: a real controller, Firefox and Safari, the Windows laptop, how the sounds come across to a listener.
