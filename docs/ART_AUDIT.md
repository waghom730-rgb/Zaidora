# Character art audit and plan

2026-12-29, branch `feature/art-pipeline`. This is the report asked for before any artwork is produced or replaced. No
game code, artwork, hitbox, character ID or save data has been changed.

Every picture and clip length below was exported from the running game with
`BROWSER_GPU=1 node tools/art/export.mjs <kai|mira|ren> <folder>`.
Overviews: [Kai](art/kai-today.jpg), [Mira](art/mira-today.jpg), [Ren](art/ren-today.jpg).

## 1. Existing art architecture

- There are no character image files. Code draws each body part as vector shapes when the game starts.
- Each fighter is a jointed cut-out: a torso, a head, and upper and lower pieces for each arm and leg. Hair and cloth
  are simulated and drawn live.
- The far arm and leg reuse the near ones, tinted darker.
- Combat runs at 60 steps a second and never reads the artwork. Hitboxes and timing are in `moves.ts` and
  `styleMoves.ts`. New art can therefore be added without changing combat, provided that stays true.

## 2. Asset locations

| What | Where |
|---|---|
| Body parts | `src/render/bodyArt.ts` |
| Heads and faces | `src/render/headArt.ts` |
| Texture creation | `src/render/CharacterArt.ts`, called from `src/scenes/BootScene.ts` |
| Drawing helpers, sashes, extra hats and beards | `src/render/artKit.ts`, `src/render/sashes.ts`, `src/road/extras.ts` |
| Hair and cloth | `src/render/ropeSpecs.ts`, `src/render/Rope.ts` |
| Colours | `src/entities/fighterDefs.ts` |
| Image files | Only the app icons, `public/icon-*.png` |

## 3. Animation implementation

| Step | File |
|---|---|
| Choose a clip from the fighter's state | `src/render/clipSelect.ts` |
| Shared keyframe clips | `src/render/animations.ts` |
| Style stances and attacks | `src/render/styleAnims.ts`, `src/render/styleAttacks.ts` |
| Abilities and ultimates | `src/render/abilityAnims.ts`, `src/render/ultimateShow.ts` |
| Blend poses | `src/render/PoseDriver.ts` |
| Place limbs and plant feet | `src/render/skeleton.ts` |
| Draw | `src/render/FighterRig.ts` |

The rig is created in `FightScene`, `WalkScene`, `showcase` and `UltimateView`.

## 4. Visual inconsistencies

Most serious first.

1. **Hands are barely visible.** A fist is drawn, but wraps cover all except the finger tips, so arms end like tubes.
   There is no open hand, although Kalaripayattu needs one and Capoeira puts hands on the floor.
2. **The body never turns.** One side view is used for every pose. Spinning kicks do not show the back or a hip turn.
3. **Limbs are rigid tubes.** Thighs and shins do not change shape, foreshorten or show weight.
4. **Heroes move alike.** Kai, Mira and Ren share all 30 non-attack clips with Kaen. Only the chosen martial art varies
   them. Victory, hits, knockdown and crouch have the same pose on all three.
5. **Faces barely act.** There are three expressions, and they are small at fight size.
6. **Mira's ponytail bunches into a block** in some exported poses, such as block impact, parry and straight leg kick.
   The exporter jumps straight into each pose, so check this in a live fight before fixing it.
7. **One-sided details swap sides** when a fighter turns round, because the picture is mirrored.
8. **Other characters are recolours.** Road opponents and masters use seven bodies: Kai, Kaen, Yoru, Mira, Ren,
   the Karate master and the stranger.

Worth keeping: outline weight, palettes, costume shapes and head design are consistent, and planted feet hold.

## 5. Missing animations

- Front, three-quarter and back views, and a real turn.
- Expressions: angry, determined, happy, surprised.
- A taunt, and a fall separate from the jump.
- A low kick for each style. All three use the same one.
- A hero's own introduction, victory, defeat, walk and run.
- Dialogue poses beyond the current three: easy, hands behind the back, arms folded.

## 6. Recommended sprite dimensions

These follow section 7.2 of the [production bible](COMBAT_VISUAL_PRODUCTION_BIBLE.md).

| Item | Size |
|---|---|
| Standing height | 372 px, twice the size used in fights |
| Working canvas | 620 × 560 px, floor line at y = 470 |
| Pivot | On the floor, midway between the feet, the same in every drawing |
| Packed sheet | At most 2048 × 2048, transparent PNG, trimmed |
| Master drawing | At least 1488 px standing (4×), then reduced. Never enlarge a small picture |
| Effects | Separate files, never painted on the fighter |

A few exported poses with long hair touch the canvas edge. Hair should be a separate layer or have a wider canvas.

## 7. Recommended frame rates

The game stays at 60 steps a second. Each drawing is **held** for a whole number of steps.

| Animation | Drawings per second |
|---|---|
| Idle | 6–8 |
| Walk | 15 |
| Run | 20 |
| Attacks | Set by holds that add up to the move's exact timing |
| Hits, knockdown | 12–20, with the first drawing on the impact step |

Pilot timing, in steps:

| Move | Startup | Active | Recovery | Drawings |
|---|---|---|---|---|
| Lead punch, 5 / 3 / 10 | 2, 3 | 3 | 2, 3, 2, 3 | 7 |
| Roundhouse, 12 / 4 / 23 | 4, 4, 4 | 4 | 6, 8, 9 | 7 |

## 8. Required new assets

For each hero, in this order:

1. **Model sheet:** front, side, back and three-quarter views; face close-up; neutral, angry, determined, hurt, happy
   and surprised faces; hands (fist, open palm, floor hand, relaxed); footwear; costume pieces; palette; stance;
   black silhouette.
2. **Pilot, Kai only:** Karate idle 6, walk 8, lead punch 7, roundhouse 7. Total 28 drawings.
3. **Full set:** about 273 drawings always loaded, plus about 40 for an ultimate. The bible estimates 125 MB of graphics
   memory for one fighter. The pilot must measure this.

Three heroes come to roughly 940 finished drawings. That is the real size of the job, and no tool found so far removes it.

## 9. Files that need changes

| File | Change |
|---|---|
| `src/render/FighterRig.ts` | Move behind a small shared "fighter view" interface |
| New sprite view in `src/render/` | Draws packed sheets, using the state and time the rig already receives |
| New `src/render/spriteManifest.ts` | Drawing names, holds and pivots |
| `src/scenes/BootScene.ts` | Load sheets, and fall back to the current rig if one is missing |
| `FightScene`, `WalkScene`, `showcase`, `UltimateView` | Ask for a view instead of creating the rig directly |
| `public/` | The packed sheets |
| `tests/` | Holds equal move timing, every drawing exists, pivots agree |

These must not change for artwork: `moves.ts`, `styleMoves.ts`, `Fighter.ts`, `ultimate.ts`, `shared/`, `server/`,
story chapters, character IDs and saves.

## 10. Safe implementation sequence

1. Generate Kai sheet options. **The user approves one.**
2. Correct it by hand: hands, costume pieces and matching views.
3. Add the fighter view interface with the current art behind it. All tests must pass with no visible change.
4. Rough the 28 pilot drawings and check their timing in the game.
5. Clean and colour them, then add them behind a setting that is off by default.
6. Compare old and new side by side. Measure memory and speed on a laptop and a phone. **The user decides.**
7. Finish Kai, then Mira, then Ren. Specials, healing and ultimates follow, then masters and other characters.
8. Remove old art only after its replacement is approved.

If 940 drawings proves too much, the fallback is to redraw the parts of the current rig from the approved sheet, with
several hand shapes and a turned torso. That improves every existing clip at once, but will not equal frame-by-frame
drawing. Step 6 is the time to choose.

## Asset manifest and animation checklist

"Rig" means it works today with the current art. "Drawn" counts finished sprite drawings. Lengths are steps at 60 per
second. Where the style changes the length, the order is Karate / Capoeira / Kalaripayattu.

| Animation | Steps | Loops | Rig | Drawn, Kai | Drawn, Mira | Drawn, Ren |
|---|---|---|---|---|---|---|
| Idle | 160 / 64 / 132 | yes | yes | 0 | 0 | 0 |
| Walk | 32, by distance | yes | yes | 0 | 0 | 0 |
| Run | 32, by distance | yes | yes | 0 | 0 | 0 |
| Turn | – | no | squash and flip only | 0 | 0 | 0 |
| Jump take-off | 4 | no | yes | 0 | 0 | 0 |
| Air: neutral / forward / back | 32 / 33 / 33 | no | yes | 0 | 0 | 0 |
| Fall | – | – | **missing** | 0 | 0 | 0 |
| Land | 8 | no | yes | 0 | 0 | 0 |
| Dash / backstep / skid | 16 / 24 / 12 | no | yes | 0 | 0 | 0 |
| Crouch | 90 | yes | yes | 0 | 0 | 0 |
| Guard / block impact | held / 7 | no | yes | 0 | 0 | 0 |
| Parry / being parried | 10 / 30 | no / yes | yes | 0 | 0 | 0 |
| Throw / hold / thrown | 31 / 34 / 18 | no | yes | 0 | 0 | 0 |
| Hit: high / body / heavy | 20 / 20 / 30 | no | yes | 0 | 0 | 0 |
| Launched / knockdown / down / get up | 36 / 14 / 5 / 18 | no | yes | 0 | 0 | 0 |
| Style switch | 10 | no | yes | 0 | 0 | 0 |
| Introduction | 86 | no | shared | 0 | 0 | 0 |
| Victory / defeat | 64 / 60 | yes | shared | 0 | 0 | 0 |
| Taunt | – | – | **missing** | 0 | 0 | 0 |
| Four specials, including healing | see `abilities.ts` | no | yes | 0 | 0 | 0 |
| Ultimate and fusion moves | see their own docs | no | yes | 0 | 0 | 0 |

Attack timing, as startup / active / recovery. Artwork must fit these numbers, never the reverse.

| Karate | | Capoeira | | Kalaripayattu | |
|---|---|---|---|---|---|
| Lead punch | 5/3/10 | Galopante | 5/3/11 | Reaching palm | 6/3/11 |
| Front kick | 8/4/15 | Meia lua de frente | 7/5/13 | Straight leg kick | 9/4/15 |
| Roundhouse | 12/4/23 | Meia lua de compasso | 15/5/20 | Leaping kick | 16/5/21 |
| Lunge punch | 14/4/23 | Armada | 12/5/20 | Low lunge strike | 13/5/22 |
| Dragon Fist | 14/4/28 | Whirlwind | 11/12/20 | Serpent Flow | 12/10/22 |
| Low kick | 6/3/12 | Low kick | 6/3/12 | Low kick | 6/3/12 |

## Open-source tool for the model sheet

**Choice: FLUX.2 [klein] 4B, run on this Mac with `mflux`.** Installed and tried on 2026-12-29. Result:
[Kai's model sheet](art/kai-model-sheet.jpg), approved by the user on 2026-12-29 and then corrected.

| | |
|---|---|
| Licence | Model Apache 2.0, `mflux` MIT. The larger 9B model is non-commercial, so it must not be used |
| Why | It accepts reference pictures, so it can start from the real Kai |
| Download | 4.6 GB for the 4-bit version, plus `mflux` and its libraries |
| Good for | Model sheet options, expressions, costume and hand studies |
| Not good for | Finished animation. Generated drawings change face and costume between frames |

Record the tool, prompt, seed and reference picture for every picture kept. Generated sheets are concept art until
corrected by hand and approved.

### Kai brief

Keep: spiky black hair with red streaks, brown eyes, a cheek scar, black sleeveless jacket with gold edging and a tall
collar, red front panel, red sash with a gold disc and beads, charcoal trousers with gold flame lines, black and red
shin wraps, dark shoes, black forearm guards, white hand wraps.

Ask for: hand-drawn 2D anime fighting game model sheet, clean ink outline, two-tone cel shading, flat light, plain
background, full body, matching height and costume in every view, clear hands with five fingers.

Reject: 3D or plastic shading, airbrush glow, effects on the body, different costume details between views, extra or
joined fingers, feet cut off.

### Acceptance check

- The three views line up at eyes, shoulders, belt, knees and floor.
- Every costume piece appears in each view where it should.
- Hands and feet are correct.
- Kai is recognisable from the black silhouette alone.
- It does not closely resemble an existing game or anime character.

### Draft 1: how it was made and what is left

Scripts: `tools/art/sheet.sh` (prompts), `tools/art/retouch-kai.mjs` and `tools/art/correct.mjs` (corrections), `tools/art/board.mjs`
(layout). Originals and rejected pictures are in `~/zaikora-art-tools/kai-originals`, outside the project. The prompts for
faces and the stance were improved between rounds. Each PNG holds its own prompt and seed, except the retouched
turnaround, which combines seeds 11 and 51.

| Kept | Seed | Reference |
|---|---|---|
| Turnaround | 11 and 51 | Game export, then drawing 11 with its side view mirrored |
| Faces: neutral, angry, determined, hurt, happy, surprised | 81–86 | Head from the turnaround |
| Stance | 32 | Front view from the turnaround |
| Fist, open palm | 71, 72 | Fist from an earlier stance |

Still to correct:

- Skin is paler than the game's `#e3ae85`.
- The collar is lower and less pointed than the current one, and the front has two buttons instead of one.
- The hurt face has a small second scar, and both eyes are almost closed.
- Hand wraps look like gloves in the stance and fist.
- The sash hangs behind in the side view but is missing from the back view. The back badge is on one side only.
- In the stance the chest faces the viewer too much for a side-on fighting game.
- No usable knife hand or floor hand. Generated versions had missing fingers.

### Mira and Ren: approved by the user on 2026-12-29

Ren keeps the longer coat from the new sheet, although the game's coat is shorter today.

[Mira](art/mira-model-sheet.jpg): turnaround from seeds 111, 121 and 122, stance 131, faces 141–146.
[Ren](art/ren-model-sheet.jpg): turnaround 212, stance 231, faces 241–246.

To correct:

- Mira: the white elbow sleeves blend into the skin. Two gold medallions instead of one. Most of the gold trouser swirls
  are missing. The blossom hairpin is missing from the stance. Hurt has both eyes shut.
- Ren: there is a pouch on each side. The side view faces left. The stance
  has crossed arms and three scarf tails, and the front hand is unclear.

## Owner's rules for the art (30 December 2026)

- Backgrounds are approved one by one. A checked picture waits in `WAITING_PLACES` and only shows with `?newart=1`; everyone else keeps the code-painted one until it is approved (`tools/art/places.sh wait|approve`).
- Review order: dojo and training places, the masters' arenas, villains and commanders, special places and the last boss.
- Kai's Karate moves are the benchmark. No other fighter gets fight drawings before the owner approves them.
- The single character pictures are for menus, portraits and story scenes. They are not fight animations.
- Clothing follows practitioner sources. Corrected so far: Mongolia (bare legs), Georgia (sleeveless jacket, bare feet), Cambodia (red and blue silk cords, krama at the waist), Uzbekistan (dark green jacket). Still unconfirmed: Ethiopia's Donga fighter, and the covered chest of Nigeria's Dambe boxer.
- Still to be drawn for Kai: guard, jump, crouch, hit reactions, dash.
- Still to be measured: speed on a weak laptop with all backgrounds in; full browser tests after the backgrounds are in.

Kaen and Yoru: two new costume options each in `docs/art/kaen-yoru-new-designs.jpg`. The owner chose B for both on 30 December 2026. The jointed fighters wear them now (`look.rival`); hand-drawn moves wait until Kai's are approved.

## Kai's Karate moves with the short hair, first batch (30 December 2026, approved by the owner as the standard for his other Karate moves)

Guard, walk, lead punch and roundhouse redrawn from the approved short-hair sheet: `docs/art/kai-short-moves.gif` (put together from the
drawings at the game's own timing) and `kai-short-moves.jpg`. In the game only with `?newart=1`.
- `tools/art/kai-finish.py` puts one upper body on guard and walk, one head on the calm steps of the punch, and draws the red lock on the
  same tuft every time, so face and hair don't flicker. The game's own poses move the upper body by 3 pixels at most in the walk.
- Fit with the game's poses: 89 to 95 % overlap. The roundhouse at full stretch has 76 %: the drawn arm hangs 41 px further back
  (20 on screen). Hitboxes and timing are untouched.
- Known: at full stretch the jacket is closed at the neck and lacks the round emblem; the hair is 9 to 14 px (5 to 7 on screen) taller than the jointed figure's.
- Not drawn yet: seven more Karate moves, guard, jump, crouch, hit and dash. There the jointed figure still shows.

## The last 13 arenas (30 December 2026, approved by the owner the same day)

Five commanders, the enemies of Mira's and Ren's stories, their special places and the last boss: `docs/art/backgrounds-last-1.jpg` and
`-2.jpg`, each photographed in a fight against its own opponent. In the game only with `?newart=1`. No page errors.
- Iron Judge's court: second drawing (the first had trees and sky indoors). Burning school (Ren, Scout Nine): second drawing (the first had
  teardrop flames; the guide's flames are now blurred, original in world/before-blur). Archive: floor shaded. Drummer and Colossus: poles
  added to banners that hung in the air (`tools/art/retouch-places.py`).
- With these, all 51 backgrounds are drawn and approved. A run of the whole browser regression with them is still to do.

## Kai's seven other Karate moves (approved by the owner 2026-12-31)

Reverse punch, front kick, low kick, lunge punch, dragon punch, side kick, guard breaker: `docs/art/kai-seven-moves.gif`, `.jpg`, and
in a fight `kai-seven-moves-fight.jpg`. Shown only with `?newart=1`.

- Several blows are joined from good drawings because the model drew a third arm or stood up (`tools/art/kai-punches.py`, `kai-lowkick.py`).
- In a real fight (`tools/art/fight-photos.mjs`) every drawing of all nine moves was shown and every move hit. The dragon punch broke off
  once in the first run (not explained; the run did not record what the opponent did) and passed three out of three afterwards.
- Limits: the low kick keeps its arms low instead of in guard and shouts throughout; the guard breaker shares the dragon punch's drawings;
  the dragon wind-up stands taller than the jointed figure's. The sheet is 2029 x 3345 (27 MB in graphics memory); not tried on a real phone.

## Kai's guard, jumps, dashes and hits, and his Capoeira (1 January 2027, waiting for the owner)

104 Karate drawings (67 different) and 36 Capoeira drawings (35 different), filmed in a real fight: `docs/art/kai-karate-states.mp4`,
`docs/art/kai-capoeira-drawn.mp4` (each move at full speed, then three times slower), key moments in `kai-new-poses-fight.jpg`. Shown
only with `?newart=1`.

- Every filmed move showed its own drawings and never fell back to the jointed figure. Hitboxes and timing are untouched; the drawing of the
  blow is on show on the active steps and no others (tested).
- The game mirrors the drawing while his back is turned and turns the Whirlwind's wheel. The red lock is placed from the scar (`kai-locks.py`).
- Shared drawings: the second crouch is the low kick's; before a jump, first dash and end of the step back are the crouch; first step back is
  the landing; third jump and start of the somersault are the first jump; block stun is the block; the end of a heavy hit is that of a high
  one; compass 3 is compass 5.
- Repaired by hand: a stray arm or fist on compass 4 and 6 and the high hit; ground shadows on ginga 3, sweep 2 and the landing (also made 10 % smaller).
- Taller than the jointed figure: first compass, last sweep, first Whirlwind and first long turn (90 to 100 px in the drawing, half of that on
  screen). Second sweep: no collar or arm band. Boots are a little rounder in ginga 3 and 4.
- Not drawn: see the end of the next section.
- The Karate sheet is 2550 x 3322 and the Capoeira sheet 2479 x 2060: together 54 MB in graphics memory. Not tried on a real phone.

## Falling, getting up, staggered, winning and losing (1 January 2027, waiting for the owner)

Nine drawings that Karate, Capoeira and Kalari share (`public/art/kai-shared-pilot.png`, 2277 x 773, 7 MB in graphics memory), filmed in a
real fight: `docs/art/kai-falls-and-victory.mp4`. Shown only with `?newart=1`, never in a weapon duel.

- Capoeira now also uses the Karate drawings for being hit, jumping, ducking, landing, the parry and the step back: the game moves those
  alike in every art. Since its own drawings are in (below), Kalari does too.
- The game turns the two falls and the launch itself; lying is drawn level. Borrowed from Karate: start of the launch and end of the
  stagger (heavy hit), end of getting up (crouch).
- Repaired by hand: a third forearm on the launch and the stagger; lying turned level; sitting made smaller (`tools/art/kai-locks.py` has
  four places for the red lock set by eye).
- The sitting drawing was replaced the same day: the first one wore a plain vest without collar, emblem and gold edges.
- Limits: the head lies
  on the floor with both arms up instead of above it; falling bodies fill 29 to 44 % of the jointed pose, since arms and legs hang differently.
- Browser suites with the new art on: specials 15, controls 37, depth 19, training 17, mastery 30, stability 17, all passed. Specials and controls
  first failed 14 checks while the picture model was loading on the same Mac; repeated with it paused, both passed.
- Not drawn: see the end of the next section.

## Running, throwing, and Capoeira's own walk, guard and dash (1 January 2027, waiting for the owner)

14 more shared drawings (run 8, skid, reach, hold, heave, held, swept) and 12 for Capoeira (walk 8, guard, dash 3), filmed in a real fight:
`docs/art/kai-run-throw-capoeira.mp4`. Karate and Capoeira share the run. The shared sheet is now 2379 x 1458 (14 MB in graphics memory), the
Capoeira sheet 2542 x 2768 (28 MB); with Karate's 34 MB that is 76 MB. Not tried on a real phone. Only with `?newart=1`.

- Run and walk: eight drawn leg positions under two upper bodies, one per half stride (`tools/art/kai-steps.py`), so nothing flickers. In the
  walk the legs are stretched or shortened by up to 7 % to keep the hips level.
- Repaired by hand: a third arm on the last dash drawing and a fist left over beside the belt in four steps.
- Browser suites with the new art on: specials 15, controls 37, depth 19, training 17, mastery 30, stability 17, tempest 27, lab 30, all passed.
- Limits: in the run the rear foot kicks further back than the game's pose (up to 21 on screen), and at the longest stride both feet are about 20 off the
  floor; the heave leans less far forward; the skid is drawn and tested but not filmed.
- Not drawn: see the end of the next section.

## Kalari: stance, walk, guard, dash and all eight moves (1 January 2027, waiting for the owner)

31 drawings (`public/art/kai-kalari-pilot.png`, 2409 x 2347, 23 MB in graphics memory), filmed in a real fight: `docs/art/kai-kalari.mp4`.
With Karate, Capoeira and the shared sheet that is now 99 MB for Kai alone. Not tried on a real phone. Only with `?newart=1`.

- Every filmed move showed its own drawings and never fell back to the jointed figure. Hitboxes and timing are untouched; the drawing of the blow
  is on show on the active steps (tested). Serpent Flow: Strike uses the drawings of Serpent Flow. The low kick is Karate's in every art.
- The three palm strikes have an open hand. The first drawings had a fist and were redone.
- The stance breathes (made from one drawing). The walk is the stance's own upper body on eight drawn leg positions. All of it is put
  together by `tools/art/kai-kalari.py`, which also brings every drawing to one head size and sets it on the floor.
- Repaired by hand: a third leg on the leaping kick (and the kick turned level), a second fist and a coiled snake in Serpent Flow, a boxy
  sash end on the high kick, the hand of the rising palm.
- Limits: he stands a little higher than the jointed figure: 10 on screen in the stance, 20 to 30 in most moves, about 50 at the start of the
  dash and the end of Serpent Flow. His hurtbox has not changed, so there his head is above it. The dive of the dash is less flat than the game's pose. In the
  rising palm the forearm hides part of his face and the red lock sits further back.
- Unit tests 898 passed (28 skipped). Browser suites with the new art on: specials 15, controls 37, depth 19, training 17, mastery 30,
  stability 17, tempest 27, lab 30, all passed.
- Not drawn: his four abilities, changing art, the greeting before a fight, a broken throw, the fusion and Tempest moves, and weapons. There the
  jointed figure shows.

## Kai's drawings are on for everyone (approved by the owner 1 January 2027)

Everything above that says "waiting for the owner" or "only with `?newart=1`" about Kai is now approved and always shown; `?newart=0` brings the
jointed figure back for comparing. The sheets are WebP (4 MB to download instead of 21 MB; still 99 MB in graphics memory, not tried on a real
phone). Places waiting for approval keep using `?newart=1`.

## Kai's abilities, fusion moves, ultimate, greeting and changing art (approved by the owner 1 January 2027)

13 new drawings on the shared sheet (now 36 drawings, 2559 x 2085, 21 MB in graphics memory) and one large close-up
(`public/art/kai-closeup.webp`). Filmed in a real fight: `docs/art/kai-abilities.mp4`.

- Drawn: Rising Pulse, Iron Resolve, Warrior's Recovery, Crimson Dragon Wave, Coiled Dragon, Monsoon Wheel, Inferno Dragon, the greeting and
  changing art. Breaking a throw shows the guard of his art. None of the filmed moves fell back to the jointed figure. Timing and hitboxes are untouched.
- Most of these moves are one to three drawings held for a moment, with some borrowed from his other moves.
- Repaired by hand (`tools/art/kai-gestures.py`): the two open palms of the Dragon Wave come from a Kalari drawing.
- Limits: the wind-up of the Dragon Wave has closed fists (the open-handed tries were wrong). The third step of the greeting is a guard, not a punch. Not tried on a real phone.
- The close-up is the closer of two large drawings, chosen by the owner (`docs/art/kai-closeup-choices.jpg`, the middle one; the film still shows the first).
- Unit tests 949 passed (28 skipped). All 47 browser suites: 769 checks passed, none failed.
- Not drawn: Dragon Tempest, weapons, standing at ease in story and walking scenes, and the recoloured second Kai online.
