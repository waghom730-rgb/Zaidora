# ZAIKORA: Combat & Visual Production Bible

**Covers:** the new controls, style switching, throws, launchers, damage scaling, the first ultimate, Kai's hand-drawn
art, and "The First Duel" (Japan exploration, the Karate master, The Gatekeeper).
**Status, 2026-12-28:** stage 1 is in `main` except the laptop speed test. Stage 2 is in `main`.
Stage 3 is in `main`; its five-person play test is still open. Stage 4 is in `main`. Stage 5's ultimate is built on
`feature/ultimate`; Kai's art waits for the owner's decisions. Everything after that is still a specification.
**Based on:** branch `feature/guard-break` at `21b7892`.
**Parent document:** [ZAIKORA_Game_Design_Bible.md](ZAIKORA_Game_Design_Bible.md) holds the story, the 30 masters
and the long-term plan. For the systems listed above, this document is the more specific one.

## 1. How to use this document

1. Build the stages in section 13 in order. Each has a gate, and the next stage waits for it.
2. Every number is a starting value. Change it in the data file, then update the table here in the same commit.
3. Kaen and Yoru keep their moves, frame data and art. Only the keys (section 3) and the shared rules (section 5) change.
4. Extend the existing files. Don't restructure the project to match a list of manager names.
5. A feature is done when it is in the code, passes its tests and has been checked in a real browser.

**Terms.** One frame (f) is 1/60 s. *Startup* is the time before a move can hit, *active* is when it can hit, and
*recovery* is when the attacker is open. *Advantage* is who can act first after contact: +3 means the attacker is
3 frames ahead, −12 means 12 frames behind. *KD* is a knockdown.

### What the numbers were checked against

The style moves, ground routes and launcher timings were run in a scratch copy of the real combat code, with a
quick prototype of switching and launching. Routes were tried from 70 px, from 110 px and against the wall.
Crouching, throws, the ultimate, the fusion, The Gatekeeper and everything about feel are untested designs.

## 2. Decisions

| Topic | Decision |
|---|---|
| Format | Hybrid: small side-scrolling exploration areas that lead into dedicated 1v1 fights. Not an open world |
| Artwork | Hand-drawn 2D anime sprites, starting with Kai. Kaen and Yoru keep their current jointed art |
| Difficulty | Easy to learn, hard to master, with Easy / Normal / Hard. Difficulty changes the opponent, not the rules |
| Platform | Browser and desktop first. Mobile later, but input stays abstract enough to add touch |
| Main mechanic | Three martial arts, switched in real time |
| Kaen and Yoru | Separate prototype fighters. Never renamed or merged into the story cast |
| First three styles | Karate, Capoeira, Kalaripayattu |
| Where switching is tested | A "Style Lab" inside training mode, using Kaen's body as a stand-in for Kai |

**Later, not in this scope:** wall and ground bounces, high/low blocking, weapons, mobile controls, more masters,
Boss Rush and Survival. **Not planned:** online play and an open world.

### Why switching is proven before Kai is drawn

Changing an attack's timing is a one-line edit on the jointed characters. After it has been hand-drawn, the same
change can mean redrawing it. So the moves are tuned with rough poses first and drawn once they are settled.

## 3. Controls

This layout replaces the current one for every fighter and mode.

| Key | Fight | Exploration | Today's key |
|---|---|---|---|
| A / D | Walk | Walk | Same |
| W | Jump | Jump | Same |
| S | Crouch | – | New action. S is block today |
| J | Light punch | – | J |
| K | Heavy punch, or the style's heavy | – | U |
| U | Light kick | – | K |
| I | Heavy kick | – | New |
| Space | Guard, or parry when tapped just before a hit | – | S |
| Shift | Dash forward / evade back | Run | Space |
| 1 / 2 / 3 | Style in that slot | – | Added 2026-12-28. Training's dummy and energy keys moved to 9 and 0 |
| Q / E | Previous / next style | – | New |
| L | Signature special | – | L |
| R | Ultimate | – | New |
| F | Throw | Talk, enter, pick up | New |
| Esc, M | Pause, mute | Pause, mute | Same |

**Conflicts to handle**

- **Shift:** tapping it five times opens Sticky Keys on Windows, and a web page can't prevent that. Double-tapping A or
  D must therefore also dash or evade, and Shift must be remappable.
- **R** resets the training dummy today. Move that to `T` before adding the ultimate.
- **Q** quits to the menu, but only while paused. Style switching must ignore input while paused.
- **Returning players** will press S to block. Show the new layout once, before their first fight.

**Crouch.** Hold S. The hurtbox drops from 186 to 112 px, so jabs, straights, the
Karate punches and Galopante pass over. Two high moves also miss: Shadow Slash and Armada. Everything else hits.
The fighter can't walk, and Space cancels it into guard. Guarding covers every height in this scope. One shared crouch
attack, untested so far:

| Input | Startup / active / recovery | Damage | Hit / Block | Hitbox |
|---|---|---|---|---|
| S + U, low kick | 6 / 3 / 12 | 5 | +1 / −4 | 50, −40, 66, 30 |

### Controller

| Button (Xbox / PlayStation) | Action |
|---|---|
| Left stick or D-pad | Move, down to crouch, double-tap to dash or evade |
| A / Cross | Jump |
| X / Square | Light punch |
| Y / Triangle | Heavy punch |
| B / Circle | Light kick |
| RT / R2 | Heavy kick |
| LB / L1 | Guard / parry |
| RB / R1 | Signature |
| L3 (press the left stick) | Dash or evade, for players who switch double-tap off |
| LT / L2 | Next style |
| D-pad up | Previous style. With three styles, next and previous reach either one in a single press |
| RT + RB | Ultimate |
| X + B together | Throw |
| Menu | Pause |

Two-button inputs accept presses up to 3 f apart. The first button's attack must be replaced if the second arrives in time.

**Input rules**

- The buffer stays at 10 f (167 ms), adjustable from 6 to 16 f. That is just above the 100–150 ms design target, but the
  current fights are tuned around it.
- Style switches get their own buffer slot, so Q then J both register.
- If several attacks arrive on one frame, priority is ultimate, throw, special, heavy kick, heavy, light punch, light kick.
- Remapping covers every action and refuses duplicate keys.

**Combo Assist** (a setting, stage 6)

| Mode | Behaviour |
|---|---|
| Manual | Default |
| Assisted | 16 f buffer, and tapping J repeatedly plays the style's beginner route. Switches, specials and defence stay manual |
| Training | Shows the next button of the chosen route on screen |

## 4. Style system

### 4.1 The three styles

| | Karate | Capoeira | Kalaripayattu |
|---|---|---|---|
| Role | Power in a straight line | Movement and angles | Reach and low entry |
| Feel | Still, then sudden | Always swaying | Low, coiled, long lunges |
| Walk forward / back (px per frame) | 4.2 / 3.2 | 4.8 / 3.8 | 4.4 / 3.4 |
| Dash speed | 10.5 | 11.5 | 11.5 |
| Trait | **Rooted:** blocked hits drain 20% less guard | **Ginga:** evade is invulnerable for 13 f instead of 10 | **Low entry:** on dash frames 3–12 the hurtbox is 112 px tall, so it ducks the same moves as a crouch |
| Weakness | Slowest to close distance | Lowest damage | Slowest starting moves |
| Trail (colours changed by the owner, 2026-12-28) | Red, straight | Green arcs | Gold, S-shaped |

Technique names must be checked by someone who knows each art before release. The Kalaripayattu names are plain
English for that reason. Signature effects are fiction and must not be presented as real practice.

### 4.2 Switching rules

| Situation | Rule |
|---|---|
| **Neutral** (idle, walk, block, run) | 10 f in a new `switch` state. Can be hit, cannot act. Then a 40 f cooldown |
| **Combo** (your move has just *hit*) | Cancels recovery into a 6 f switch, with no cooldown |
| **Closing step** | A combo switch glides up to 11 px per frame, stopping 72 px from the opponent |
| **On block or whiff** | Not allowed. The input stays buffered until the fighter can act |
| **Limit** | 2 combo switches per combo |
| **In the air, while hit, or during a special** | Not allowed |
| **Cost** | No energy. Damage scaling and the limit do the balancing |

**Start with a light attack.** Kick, switch, then an immediate heavy drops the combo: 6 f of switching plus 14 f
of startup is longer than the hitstun. The timing teaches this by itself, so don't pad it.

### 4.3 Move data

The hitbox is `x, y, width, height` from the feet, facing right. "Hit / Block" is frame advantage at first contact.

**Karate**

| Input | Id | Move | Startup / active / recovery | Damage | Hit / Block | Guard drain | Hitbox |
|---|---|---|---|---|---|---|---|
| J | `kaLead` | Lead punch | 5 / 3 / 10 | 5 | +5 / −2 | 9 | 50, −150, 54, 34 |
| J, J | `kaReverse` | Reverse punch | 7 / 3 / 14 | 7 | +3 / −4 | 13 | 55, −150, 60, 36 |
| U | `kaFront` | Front kick | 8 / 4 / 15 | 8 | +1 / −6 | 14 | 55, −118, 64, 40 |
| K | `kaLunge` | Lunge punch | 14 / 4 / 23 | 13 | 0 / −13 | 34 | 50, −156, 74, 44 |
| I | `kaRound` | Roundhouse | 12 / 4 / 23 | 13 | KD / −11 | 26 | 48, −160, 70, 50 |
| L | `kaDragon` | **Dragon Fist** | 14 / 4 / 28 | 15 | KD / −17 | 30 | 46, −160, 84, 60 |

**Capoeira**

| Input | Id | Move | Startup / active / recovery | Damage | Hit / Block | Guard drain | Hitbox |
|---|---|---|---|---|---|---|---|
| J | `caSlap` | Galopante (open hand) | 5 / 3 / 11 | 4 | +4 / −3 | 7 | 46, −156, 56, 36 |
| U, or J, J | `caCrescent` | Meia lua de frente | 7 / 5 / 13 | 6 | +2 / −5 | 11 | 46, −140, 72, 56 |
| K | `caArmada` | Armada (spin kick) | 12 / 5 / 20 | 10 | +1 / −11 | 24 | 40, −176, 80, 64 |
| I | `caCompass` | Meia lua de compasso | 15 / 5 / 20 | 12 | KD / −10 | 24 | 36, −170, 96, 66 |
| L | `caWhirl` | **Whirlwind** | 11 / 12 / 20 | 12 | KD / −17 | 24 | −10, −170, 90, 130 |

**Kalaripayattu**

| Input | Id | Move | Startup / active / recovery | Damage | Hit / Block | Guard drain | Hitbox |
|---|---|---|---|---|---|---|---|
| J | `klPalm` | Reaching palm | 6 / 3 / 11 | 4 | +5 / −2 | 8 | 50, −140, 64, 34 |
| J, J | `klDouble` | Turning palm | 7 / 3 / 13 | 6 | +4 / −3 | 11 | 50, −136, 66, 36 |
| U | `klHigh` | Straight leg kick | 9 / 4 / 15 | 7 | +2 / −6 | 14 | 56, −150, 80, 44 |
| K | `klLunge` | Low lunge strike | 13 / 5 / 22 | 11 | −1 / −13 | 28 | 50, −120, 82, 46 |
| I | `klLeap` | Leaping kick | 16 / 5 / 21 | 12 | KD / −10 | 24 | 44, −150, 84, 70 |
| L | `klSerpent` | **Serpent Flow** | 12 / 10 / 22 | 13 | KD / −18 | 26 | 0, −130, 84, 110 |

Mastery adds two attacks per style, on S + I and S + L: [STAGE7_MASTERY.md](STAGE7_MASTERY.md).

**Fields the tables leave out**

| Id | Hitstun | Blockstun | Knockback | Block push | Hitstop | Lunge |
|---|---|---|---|---|---|---|
| `kaLead` | 18 | 11 | 3 | 3.5 | 6 | 1.5 |
| `kaReverse` | 20 | 13 | 4 | 4.5 | 8 | 3 |
| `kaFront` | 20 | 13 | 4.5 | 5 | 8 | 2 |
| `kaLunge` | 27 | 14 | 6 | 5 | 12 | 4 |
| `kaRound` | KD | 16 | 8 | 7 | 12 | 2 |
| `kaDragon` | KD | 15 | 9 | 7 | 14 | 5 |
| `caSlap` | 18 | 11 | 3 | 3.5 | 6 | 2 |
| `caCrescent` | 20 | 13 | 3.5 | 4.5 | 7 | 3 |
| `caArmada` | 26 | 14 | 5 | 5 | 10 | 3.5 |
| `caCompass` | KD | 15 | 7 | 7 | 12 | 2 |
| `caWhirl` | KD | 15 | 7 | 8 | 10 | dash 11 |
| `klPalm` | 19 | 12 | 3 | 3.5 | 6 | 3 |
| `klDouble` | 20 | 13 | 3.5 | 4 | 7 | 3 |
| `klHigh` | 21 | 13 | 4 | 5 | 8 | 2.5 |
| `klLunge` | 26 | 14 | 5.5 | 5 | 11 | 6 |
| `klLeap` | KD | 16 | 7 | 7 | 12 | 5 |
| `klSerpent` | KD | 14 | 7 | 8 | 10 | dash 14 |

Energy gain: lights 4, second lights and kicks 6, heavies 9, signatures 0. All styles share today's air punch and air kick.

**Cancel rules.** Punches and kicks cancel into K, I or L when they connect. K cancels into L only. I and L don't
cancel. Punch chains follow the input column, and any J may chain into U.

`kaDragon` needs a new `kind: 'strike'` in `SpecialData`. The other two signatures reuse `kind: 'dash'`.

### 4.4 Combo routes

`>` is a style switch. Damage includes the scaling in section 5.1. All routes connected at both ranges and at the wall.

| # | Route | Hits | Damage | Level |
|---|---|---|---|---|
| 1 | Karate J J I | 3 | 25 | Beginner |
| 2 | Karate J J K L | 4 | 37 | Beginner |
| 3 | Capoeira J U I | 3 | 22 | Beginner |
| 4 | Kalari J J U I | 4 | 27 | Beginner |
| 5 | Karate U > Kalari J J K | 4 | 27 | First switch |
| 6 | Karate J J > Capoeira J U K | 5 | 28 | First switch |
| 7 | Karate J K > Kalari U I | 4 | 35 | First switch |
| 8 | Kalari J U > Capoeira J U K | 5 | 27 | First switch |
| 9 | Karate J J K > Capoeira J U I | 6 | 39 | Advanced |
| 10 | Capoeira J U K > Karate J J K L | 7 | 43 | Advanced |
| 11 | Karate J J K > Kalari J J K L | 7 | 44 | Advanced |
| 12 | Kalari J J K > Capoeira U K > Karate J J I | 8 | 44 | Three styles |
| 13 | Karate J J K > Capoeira J U K > Kalari J J K L | 10 | 50 | Three styles |

**Ceiling:** no route without the ultimate should pass 50 damage of the 100 HP bar.

## 5. New shared combat rules

These apply to every fighter, including Kaen and Yoru, from stage 4.

### 5.1 Damage scaling

| Hit number | 1–3 | 4 | 5 | 6 | 7 | 8 | 9 | 10+ |
|---|---|---|---|---|---|---|---|---|
| Damage | 100% | 80% | 65% | 55% | 45% | 40% | 35% | 30% |

- Round to the nearest whole number, minimum 1. Multiply with counter-hit and upgrade bonuses.
- An ultimate used in a combo never scales below 50%.
- The 14th hit always knocks down.
- **Limit:** one combo without an ultimate does at most 50, before counter-hit and upgrade bonuses. Added in stage 4: several
  heavies in the first three hits could reach 58.
- **Arcade effect:** the longest grounded chain today is jab, straight, heavy, special. Its fourth hit loses about 2 damage.
- Stage 3 needs scaling to judge switching, so build it then, active only in the Style Lab.

### 5.2 Throw (F)

| Value | |
|---|---|
| Startup / active / recovery | 5 / 2 / 24 on a miss |
| Range | 78 px between fighters, both on the ground |
| Damage | 12, then a knockdown |
| Energy | +6 |
| Beats | Blocking, and The Gatekeeper's Closed Gate |
| Loses to | Any strike that lands first, jumping, evading, distance |
| Can't grab | Anyone in hitstun or blockstun or within 5 f after it, getting up, airborne, or on the floor |
| Escape | Defender presses F within 8 f of the grab: both are pushed 60 px apart, no damage |

A throw can't be parried, and it never starts or extends a combo. Two throws at once cancel out.

### 5.3 Launchers and air combos

Hold **S while pressing K** for a launching version, raw or in a chain: `caArmada` in Capoeira and `klLunge` in Kalari,
with the same frame data. Plain K keeps its ground hitstun, so the routes in 4.4 still work. Karate launches with
`kaRound`, **on counter hit only**, and its S + K is a normal K. Kaen and Yoru get no launcher.

| Value | |
|---|---|
| New state | `launched`: airborne and can be hit. Today's `knockdown` is invulnerable, so it can't be reused |
| Launch | Upward speed 15, sideways 2. Reaches about 118 px |
| Follow-ups | A launcher that hits can cancel into a jump, or into J, U or I on the ground |
| Air chain | Air punch cancels into air kick on hit, once per jump |
| Limit | 3 hits after the launch. The third, or any knockdown move, ends it |
| Each air hit | Upward speed resets to 7, sideways to 2 |
| Landing | `down`, exactly as today |

| Follow-up tested | Works if the player is up to |
|---|---|
| Jump, air punch, air kick | 8 f late |
| Jump, air kick | 12 f late |
| Grounded heavy kick | 12 f late |
| Lead punch, lead punch, heavy kick | 8 f late on each press |

These were run with a stand-in launcher: 12 / 5 / 20, knockback 2.2. Results with the real moves are in
[STAGE4_COMBAT_DEPTH.md](STAGE4_COMBAT_DEPTH.md): Kalaripayattu's ground string is J U I instead of J J I. Style
switches are not allowed after a launch in this version.

### 5.4 Defence summary

| Tool | Beats | Loses to |
|---|---|---|
| Block | Strikes, briefly | Throws, guard break |
| Parry (6 f window) | Any strike or projectile | Throws, delayed attacks |
| Evade | Throws, single strikes | Long active moves, being chased |
| Jump | Throws, fireballs, slow attacks | Anti-air kicks |
| Throw | Blocking | Fast strikes, jumping |

Heavies are −12 on block.

### 5.5 Energy

Signatures cost 50 and the ultimate 100, on today's 100-point meter. The story mode idea of 35 / 65 / 100 is tested in
stage 6, once there is a 65-point move to use it (section 11.6). It must not change Arcade costs.

## 6. Ultimate: Inferno Dragon

One ultimate in this scope. It belongs to Kai and is prototyped on Kaen's body in the Style Lab only. Arcade Kaen and
Yoru don't get one. Its flame is **white-gold**, so it doesn't look like Kaen's orange-red fire.

| Value | |
|---|---|
| Cost | 100 energy, spent when it starts |
| Activation | 30 f with both fighters and the clock frozen |
| Startup / active / recovery | 10 / 4 / 40 after the freeze |
| Range | Hitbox 50, −170, 100, 110. Lunge 6 |
| On hit | Cinematic, 32 damage (at least 16 in a combo), knockdown |
| On block | No cinematic and no damage. 60 guard drain, −30 |
| Counters | Block, parry, evade or jump after the freeze. It is never invulnerable |
| Combo use | Cancels from any heavy (K) or light kick (U) that hits |

After the freeze, an opponent who isn't already in hitstun has 10 f to respond. A jump works if it starts in the first 6 of
them. The hitbox alone would catch someone rising, so the rule is explicit: it misses anyone off the floor who isn't
being comboed. Added in stage 5.

### 6.1 Shot list (150 f, 2.5 s)

| Frames | Shot | Sound |
|---|---|---|
| Activation 0–30 | Dim the arena. Zoom 1.2 to 1.5 on Kai. Eyes open, gold aura rises | Music ducks, rising drone |
| 0–12 | Impact frame: two-tone, black and gold, 3 f, then white streaks | Deep hit, 4 f of silence |
| 12–45 | Close-up of Kai's face and fist, speed lines behind | Kai: "Inferno Dragon!" |
| 45–95 | Five fast strikes. The opponent's body reacts to each | Five hits, rising in pitch |
| 95–120 | A flame dragon coils up from the final uppercut | Roar made from noise and brass |
| 120–132 | Freeze on the last hit. Ground cracks, shockwave | Heaviest hit, then room echo |
| 132–150 | Camera returns to the fight. Opponent lands in a knockdown | Music returns |

**Rules**

- All damage lands at frame 120, so a K.O. happens on the final hit.
- The first use in a match plays in full. Later uses skip frames 12–45 and 95–120.
- At most three bright flashes in any second. With reduced effects on, there are none, and no camera shake.
- The cinematic counts logic steps, not real time, so it behaves the same at every frame rate.
- The round clock and both guard meters stop until it ends.

## 7. Art and animation

### 7.1 Two kinds of character art

| | Used by | Purpose |
|---|---|---|
| Jointed characters (exists) | Kaen, Yoru, the Style Lab | Fast to change. Used to settle move timing |
| Hand-drawn sprites (new) | Kai first, then the master and The Gatekeeper | Final quality for the story |

Both sit behind one small interface, so combat code never knows which it is drawing. Frame data and hitboxes stay in
`moves.ts` and are never read from the artwork.

### 7.2 Sprite specification

| Item | Rule |
|---|---|
| Drawn height | 372 px standing, twice the 186 px size used in fights |
| Facing | Right. The game mirrors it, so avoid lettering and one-sided details |
| Pivot | Point on the floor midway between the feet, identical in every frame |
| Format | Transparent PNG, trimmed and packed into sheets up to 2048 × 2048 |
| Effects | Separate files. Never painted onto the character |
| Names | `kai_karate_lunge_03`: character, style or `shared`, move, drawing number |
| Timing | Each drawing has a hold length in frames. The holds for an attack must add up to its frame data |

**Memory sets the limit.** One trimmed drawing is about 300 × 380 px, or roughly 0.45 MB of graphics memory. At 280
drawings a fighter uses about 125 MB, which is a reasonable ceiling on an 8 GB laptop with shared graphics memory. These
are estimates, to be measured in the pilot.

| Kai | Drawings |
|---|---|
| Per style: idle 6, walk 8, guard 2, switch 3, about six attacks at 7 each | about 61 |
| Three styles | about 183 |
| Shared: run, jump, crouch, dash, hits, knockdown, throw, intro, victory, defeat | about 90 |
| **Always loaded** | **about 273** |
| Ultimate, loaded only when a fighter has one | about 40 |

Seven drawings per attack is below the earlier 8–18 guideline. Strong key poses held for several frames read better than
many in-betweens, and three styles don't fit in memory otherwise.

### 7.3 Production order for Kai

1. Approve one design, then a front, side and back turnaround.
2. **Pilot:** Karate idle, walk, lead punch and roundhouse only. Put them in the game.
3. Check memory, frame rate, pivots and look on the laptop. Fix the pipeline here, while only 28 drawings exist.
4. Karate and the shared set, then Capoeira, then Kalaripayattu.
5. The ultimate last.

Each move goes through rough key poses, an in-game timing check, clean line, colour, export and a hitbox check. Never
stretch one illustration across several poses. Keep a list of who made every asset and its licence.

### 7.4 How each style must read in silhouette alone

- **Karate:** upright spine, fists at chin and hip, square lines. No idle sway. Attacks stop dead for 2 f.
- **Capoeira:** constant side-to-side ginga, one arm across the face. Hips turn first and the leg follows. The body
  never fully stops between moves.
- **Kalaripayattu:** deep, wide stance with the body low and hands open. Attacks uncoil from the floor. Lunges cover
  a visible distance.

### 7.5 Checks for every attack

1. The attack can be named from its startup pose with effects off.
2. The striking limb is inside the hitbox on the first active frame.
3. Planted feet don't slide.
4. Moving between animations never changes the frame data.

The Style Lab may ship with rough poses, but checks 1 and 2 must already pass. Otherwise testers judge the wrong thing.

## 8. Effects

| Effect | When | Limit |
|---|---|---|
| Style trail | Every active frame | One shape and colour per style |
| Switch flash | Each switch | Ring at the feet and a 6 f outline in the style colour |
| Speed lines | Dash signatures and the ultimate only | Behind the fighters |
| Impact frame | Counter-hit heavies and the ultimate | 2–3 f, at most once per second |
| Ground crack | Gate Slam and the ultimate | One at a time, fades in 90 f |
| Aura | 100 energy | Thin outline, never over the face |

Effects must never hide a fighter's limbs or the opponent's startup. Reuse the emitters in `Effects.ts`: no new
emitter per hit. Keep live particles under 150 in normal play and 250 during the ultimate.

**Reduced-effects setting** (stage 5): turns off flashes, shake, speed lines and impact frames, and halves particles.

## 9. Sound events

All are generated in code through the existing `audio` object, with recipes in `sfx.ts`.

| Id | Sound | Stage |
|---|---|---|
| `switchKarate` / `switchCapoeira` / `switchKalari` | Single wood block / berimbau-like twang / low hand drum | 3 |
| `throwGrab`, `throwSlam`, `throwEscape` | Cloth snap / body thud / short slap | 4 |
| `launch` | Rising whoosh over a heavy hit | 4 |
| `ultReady` | Soft two-note chime, once on reaching 100 energy | 5 |
| `ultStart`, `ultFlurry`, `ultRoar`, `ultImpact` | See section 6.1 | 5 |
| `gateCreak`, `gateSlam`, `wardShift`, `pulseWarn` | Heavy wood and iron / slam / glassy tone / low pulse | 6 |

Signatures keep the current approach: a short music theme under the move, one per style. Voice lines need original
recordings or properly licensed synthetic voices, plus a separate voice volume and subtitles.

## 10. HUD

The layout is 1280 × 720. The health, guard and energy bars stay where they are.

| Element | Position | Behaviour |
|---|---|---|
| Style chips | Under the player's energy bar, from y 168. Three chips, 66 × 24, 6 px apart | Active chip filled with the style colour and slightly larger. Icon and name, never colour alone |
| Switch cooldown | A thin line draining across the active chip | Hidden during combos |
| Switches left | Two dots beside the chips | Shown only while a combo is running |
| Ultimate ready | Energy bar glows and shows `INFERNO DRAGON · R` | At 100 energy. Below that, the signature label stays |
| Boss phase | Three gate marks under the boss's health bar | One breaks at each phase |
| Ward icon | Above the boss's health bar | Shows the style it is resisting |

Single-style fighters, including Kaen and Yoru in Arcade, show no chips. The combo counter at y 230 must stay clear.
Shorten the controls line at the bottom to movement, attacks and "Esc: controls", and list everything on the pause screen.

## 11. The First Duel

One complete, saveable story chapter in Japan.

### 11.1 Kai

- **Personality and voice:** as in the design bible, section 4.1.
- **Look (confirmed by the owner, 2026-12-28):** black hair with thin red streaks, a scar, a black and gold high-collar
  vest, a red sash, charcoal trousers with gold flames, wraps and laced boots. Drawn in the jointed style for Chapter 1.
- **Stats:** 100 HP and the style data above. His personal ability, Rising Resolve, is out of this scope.

### 11.2 How Kai gets three styles

**Changed by the project owner on 2026-12-28.** Kai is the Chapter 1 protagonist and has all three styles from the start.
There is no permanent base style, no side quest to earn the second, and no master to beat for the third. Mastery still grows.

The new chapter is in [CHAPTER1_THE_FIRST_DUEL.md](CHAPTER1_THE_FIRST_DUEL.md), approved the same day.
Sections 11.3 to 11.5 are kept as material for later chapters.

### 11.3 Exploration: the road to the dojo

One connected area, three screens wide (3840 px): a mountain path, a small village and the dojo gate.

| Element | Specification |
|---|---|
| Movement | Walk 4.4, run 7.2, and the normal jump. No attacks or health |
| Interact | F within 90 px. A prompt appears over the nearest target |
| People | The Karate master, the travelling fighter, two villagers with a rumour about the Order |
| Secrets | One hidden training spot and two lore scrolls |
| Into a fight | Control stops, the camera closes in (30 f), a short wipe, then intros, HUD and countdown |
| After a fight | The player returns to the same spot, facing the opponent |
| Loading | Exploration art is released before the fight arena loads |

### 11.3a Chapter flow

| # | Scene | Content |
|---|---|---|
| 1 | Opening | Four still panels with subtitles: the seals, one cracking, the Order, Kai |
| 2 | Base style | Choose, confirm, then a 3-step trial |
| 3 | Explore | The path and village. Optional side quest for the second style |
| 4 | Arrival | The master at the dojo asks why Kai fights |
| 5 | **Master fight** | Best of three, Normal by default |
| 6 | Teaching | The master explains stillness before the strike. Karate unlocks |
| 7 | Training | Land route 2, land one route with a switch, throw a guarding dummy. This raises Karate to Apprentice |
| 8 | Fusion | A lore scroll and the training unlock the fusion in 11.6 |
| 9 | **The Gatekeeper** | One long round |
| 10 | Ending | The seal is safe for now, and the Order's plan is hinted at. Progress is saved |

Every scene can be skipped. Losing a fight restarts that fight, not the chapter. The game saves after 2, 3, 5, 7, 8 and 10.

### 11.4 The Karate master

- **Name:** to be decided by the project owner. Use the id `masterKarate`.
- **Look:** a plain, well-worn white gi and a faded black belt, grey at the temples, no glowing effects at rest.
- **Moves:** the Karate set in section 4.3, plus throws. Nothing the player won't later receive.
- **CPU:** the existing `EnemyAI` with a new temperament: low retreat, high punish, almost no jumping.
- **Lesson:** he waits. Careless attacks are punished, so the player learns to block, then answer.
- **Weakness:** slow to close distance, and he rarely escapes throws.
- **In defeat:** respectful. This was a test passed, not a humiliation.

### 11.5 The Gatekeeper

A huge fighter for the Order who believes only the worthy may pass. Dark iron-and-lacquer armour shaped like a
temple gate, with two heavy forearm plates that close into a door.

| | |
|---|---|
| Health | 160, one round, 120 s clock |
| Size | Drawn 1.25×. Hurtbox 78 × 215 |
| Phases | Change at 107 and 53 health. Damage stops at the threshold, so none can be skipped |
| Phase change | 90 f pause. Both fighters reset to neutral and the player recovers 15 health |
| Resistance | Can be launched only in phase 3, and only after a guard break |

| Move | Startup / active / recovery | Damage | On block | Answer |
|---|---|---|---|---|
| Gate Palm | 12 / 4 / 16 | 7 | −4 | Block |
| Twin Bolt (2 hits) | 14 / 4 / 18 | 8 each | −5 | Block both, then act |
| Iron Threshold (charge) | 20 / 10 / 26 | 14, KD | −20 | Jump or block, then punish |
| Gate Slam | 26 / 5 / 36 | 18, KD | −23 | Parry, or block and use a full combo |
| Held Slam (phases 2, 3) | 44 / 5 / 36 | 18, KD | −23 | Wait. Punishes an early parry |
| Closed Gate (stance) | Up to 90 f | – | – | **Throw it.** After 3 blocked hits he answers with Gate Palm |

| Phase | New behaviour | What it tests |
|---|---|---|
| **1. The Test** | Gate Palm, Iron Threshold, Gate Slam, Closed Gate. A clear pause after each | Punishing and throwing |
| **2. The Awakening** | Twin Bolt, Held Slam, fake Slams. Shorter pauses | Patience and guard meter |
| **3. Eclipse** | **Ward** and **seal pulses** | Switching styles |

- **Ward:** after three hits in a row from one style, that style does half damage until another style lands a hit.
  The boss glows in the resisted colour and the icon shows it. This is why the player needs two styles.
- **Seal pulse:** a floor section glows for 60 f with a warning sound, then hits for 8. Jump it or step away. Never
  during a combo, during a knockdown, or within 40 f of a Slam.

**Fairness:** he reacts only to what was visible on screen, with the existing delayed-snapshot system. He never reads
inputs. Attacks dealing 14 or more have at least 20 f of startup and a unique pose and sound.

### 11.6 The first fusion

Built in the Style Lab as proposed here: [STAGE8_FUSION.md](STAGE8_FUSION.md). The name still needs approval.

None of the design bible's recipes combine these three styles, so this slice needs a new one.

| | |
|---|---|
| Recipe | Karate + Kalaripayattu. Working name: **Coiled Dragon** (needs approval) |
| Type | Power Fusion, which also serves as the slice's one advanced technique |
| Input | L during a combo switch from Karate to Kalaripayattu, or the reverse |
| Cost | 65 energy |
| Startup / active / recovery | 13 / 6 / 30 |
| Damage | 18 before scaling, knockdown |
| On block | −20 |
| Trade-off | Only works mid-combo, and spends energy that could go toward the ultimate |

If the player skipped the style it needs, the scroll stays in the journal and the fusion unlocks later.

## 12. Code changes

| Area | Change |
|---|---|
| `src/combat/moves.ts` | New move ids, `kind: 'strike'`, optional `launch` |
| `src/combat/styles.ts` (new) | `StyleDef` data: moves per button, movement, trait, colours |
| `src/entities/Fighter.ts` | Replace the hard-coded `jab` / `frontKick` lookup with a moveset. Add `switch`, `throw`, `thrown`, `launched` |
| `src/entities/fighterDefs.ts` | Kaen and Yoru get movesets equal to today's moves. Add Kai, the master and the boss later |
| `src/combat/CombatManager.ts` | Damage scaling, throws, launch follow-ups |
| `src/combat/types.ts`, `InputManager.ts` | `down`, `heavyKick`, `throw`, `stylePrev`, `styleNext`, `ultimate`. Saved bindings and gamepad |
| `src/render/clipSelect.ts`, `animations.ts` | Clips by move id and style. Every new state needs a clip |
| `src/systems/EnemyAI.ts`, `PlayerReads.ts` | Throws, throw escapes, a `throw` habit |
| `src/systems/BossAI.ts` (new) | Phases and patterns on top of `EnemyAI` |
| `src/scenes/StoryScene.ts` (new) | Panels, dialogue and choices from data |
| `src/scenes/ExplorationScene.ts` (new) | Walking, people, prompts and fight transitions |
| `src/render/SpriteFighter.ts` (new) | Hand-drawn fighters, behind the same interface as `FighterRig` |
| `shared/progression.js` and `.d.ts` | New ids and story progress |

```ts
export type StyleId = 'karate' | 'capoeira' | 'kalaripayattu';

export interface Moveset {
  punch: MoveId;
  kick: MoveId;
  heavy: MoveId;
  heavyKick: MoveId;
  special: MoveId;
}

export interface StyleDef {
  id: StyleId;
  name: string;
  moves: Moveset;
  walkForward: number;
  walkBack: number;
  dashSpeed: number;
  guardDrainMult: number;     // Karate 0.8, others 1
  evadeInvulnFrames: number;  // Capoeira 13, others 10
  lowDash: boolean;           // Kalaripayattu only
  color: number;
}
```

**Things that will break if forgotten**

- The server checks match reports against `MOVE_IDS` and `FIGHTER_IDS` in `shared/progression.js`. New moves, fighters
  and modes must be added there, or results may be rejected.
- Style Lab fights must not send match reports or give rewards.
- Story progress raises `SAVE_VERSION` from 1 to 2. Old saves must load with nothing lost.
- Story progress is a new `story` block inside the existing save. Keep the current accounts, server rules and guest saves.
- For Arcade Kaen and Yoru, `I` uses today's roundhouse from standing, and crouching is new. Re-run the CPU balance table.
- The browser tests press real keys. They, the HUD line, the training panel and the README all name the old layout.

**CPU throw behaviour**

| | Easy | Normal | Hard |
|---|---|---|---|
| Throws a player who keeps blocking | 5% | 25% | 45% |
| Escapes a throw | 5% | 20% | 35% |

Hard sees attacks 9 or more frames late, and the escape window is 8 f. So escapes are a guess made in advance, raised by the player's
`throw` habit, and never a reaction.

## 13. Build stages and gates

Use one branch per stage, and merge after tests and the owner's review.

### Stage 1: finish what is open

- [x] Merge audio, smart CPU and guard break into `main`, in that order.
- [x] Finish training mode and the three arenas.
- [ ] Measure on the Ryzen 3 / 8 GB laptop at 720p and 1080p.

**Gate:** 60 FPS in a normal fight on that laptop, with 95% of frames under 16.7 ms. No new systems before this.

### Stage 2: controls (`feature/controls`)

- [x] The new key layout, heavy kick, and crouch with its low kick.
- [x] Remapping, controller support, adjustable buffer.
- [x] Kaen and Yoru run on movesets, with unchanged frame data.

What was built and checked: [STAGE2_CONTROLS.md](STAGE2_CONTROLS.md). Two-button controller inputs move to the
stages that add their moves: throw in stage 4, ultimate in stage 5.

**Gate:** every existing combat test passes on the new layout, and the owner is happy playing Kaen vs Yoru with it.

### Stage 3: style switching (`feature/style-switch`)

- [x] Three styles, the `switch` state, and scaling inside the Style Lab.
- [x] Rough poses, trails, chips and switch sounds.
- [x] Routes 1–13 as training trials and as automated tests.

What was built and checked: [STAGE3_STYLES.md](STAGE3_STYLES.md). The gate below is still open.

**Gate: is it fun?** Five people play for 15 minutes each, with the switch explained once. Continue if at least four:

1. switch mid-combo without a reminder in their last five minutes;
2. can say how the three styles differ;
3. want to keep playing when time is up.

If it fails, change switch speed, the closing step or the movesets, and test once more. If it fails again, stop and
rethink the mechanic before building anything on top of it.

### Stage 4: throws, launchers, scaling (`feature/combat-depth`)

- [x] Throws and escapes, for players and the CPU.
- [x] Launchers, the air chain and the hit limit.
- [x] Scaling for every fighter.

What was built and checked: [STAGE4_COMBAT_DEPTH.md](STAGE4_COMBAT_DEPTH.md).

**Gate:** no infinite combo in a 10,000-sequence random search, and no route without the ultimate over 50 damage.
Hard Kaen against Hard Yoru stays between 45–55 and 55–45 over 200 rounds.

### Stage 5: Kai and the ultimate (`feature/kai-art`)

- [ ] Kai's design and turnaround approved. This can start during stage 3.
- [ ] The pilot from 7.3, then the full set.
- [x] The ultimate, on the Style Lab's stand-in, and the reduced-effects setting. See [STAGE5_ULTIMATE.md](STAGE5_ULTIMATE.md).

**Gate:** the pilot holds the stage 1 frame rate. The ultimate can be blocked, evaded, jumped and parried in tests. The
owner approves how both look.

### Stage 6: The First Duel (`feature/first-duel`)

- [ ] The Japan exploration area, its people and the side quest.
- [ ] The master, The Gatekeeper, training trials and the fusion.
- [ ] Story scenes, subtitles, Combo Assist and saves.

**Gate:** a new player finishes the chapter without help. The Gatekeeper takes most players two to five attempts on
Normal. Closing the browser at any point loses no more than the current fight or scene.

After this, complete the first chapter with its other two masters before adding any other region.

## 14. Tests to add

| Stage | Tests |
|---|---|
| 2 | Kaen and Yoru's frame data is unchanged. Old and new layouts give the same combos |
| 2 | Crouch ducks exactly the moves listed in section 3. Space guards from a crouch |
| 2 | Remapping refuses duplicates and survives a reload |
| 3 | Each route in 4.4 connects from 70 px, 110 px and the wall |
| 3 | No switch on block, in the air or while hit. Third combo switch refused. Cooldown respected |
| 3 | Pressing Q while paused doesn't switch style |
| 4, 5 | Two-button controller inputs (throw, ultimate) work up to 3 f apart |
| 4 | A throw beats block, loses to a jab, can't grab during stun, and can be escaped up to frame 8 |
| 4 | Launch limit, landing, wall behaviour, no hits on a fallen opponent |
| 4 | Scaling table, including counter hits and upgrades |
| 5 | Every sprite's holds add up to its move's frame data. No missing drawing or pivot |
| 5 | Energy spent once. Clock frozen. K.O. on the last hit. Correct after a pause or hidden tab |
| 6 | Boss phases can't be skipped. Ward turns on and off. Pulses never overlap a Slam |
| 6 | Exploration returns to the right place after a win, a loss and a reload |
| 6 | Version 1 saves load. Base style can't change. Chapter resumes from each save point |

Run `npm run typecheck`, `npm test`, `npm run build` and `npm run test:browser` before each merge.

## 15. Open decisions for the owner

None of these block stages 1 to 3.

| Decision | Recommendation | Needed by |
|---|---|---|
| **Who draws Kai?** About 310 consistent drawings, then the master and boss | One artist for the whole character. Buy the 28-drawing pilot first | Stage 5 |
| Kai's look | The proposal in 11.1 | Stage 5 |
| Keep the name "Inferno Dragon"? | Yes, with white-gold flame. "Dragon Fist" is already Karate's signature | Stage 5 |
| The fusion's name and recipe | The proposal in 11.6 | Stage 6 |
| The Karate master's name | A Japanese name checked by a native speaker | Stage 6 |
| Voices in the first chapter | A small recorded set for Kai, the master and the boss. Subtitles for everything | Stage 6 |
