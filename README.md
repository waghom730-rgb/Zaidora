# ZAIKORA

Made by **Om Wagh**. [See my portfolio](https://waghom730-rgb.github.io), a 3D street with a round of this game in its arcade.

A 2D anime martial arts fighting game built with **Phaser 3 + TypeScript + Vite**.
Full design: [docs/ZAIKORA_Game_Design_Bible.md](docs/ZAIKORA_Game_Design_Bible.md) — this
repository is the early prototype of that game.

A playable 1v1 browser fighting game: two original, fully animated fighters, three arenas,
movement (walk, dash, run, evade), jumping (with flips), punches, kicks, heavy attacks,
blocking, parries and counter hits, throws and escapes, chain combos, knockdowns,
health bars with fighter portraits, a round timer, best-of-3 rounds with a 3-2-1 countdown,
character select, a VS screen, a CPU opponent with three difficulty levels, and victory/defeat
screens.

| Fighter | Look | Style |
| ------- | ---- | ----- |
| **Kaen** — Blazing Fist | Crimson flame-spiked hair, white headband, open red gi with flame hem, taped fists | Bouncy boxer stance, fire hit effects |
| **Yoru** — Silent Shadow | Silver ponytail, face mask, long purple scarf, indigo gi with crescent crest | Low composed stance, shadow-slash hit effects |

| Arena | Where |
| ----- | ----- |
| **Sunset Dojo** | Mountain dojo, Japan |
| **Dawn Kalari** | Red-earth training ground, Kerala, India |
| **Harbour Roda** | Open-air circle, Bahia, Brazil |

Choose one with W / S on character select; each Arcade Ladder stage has its own.

**Training** (main menu) — no clock or knockouts, a move list of 15 trials that tick off as you land
them, and the damage, startup and frame advantage of your last attack. `9` changes the dummy (stands,
blocks, jumps, attacks, throws, fights back), `0` switches endless energy, `T` resets, `Tab` hides the list.
Nothing done here counts toward records or rewards.

**Style Lab** (main menu) — an early test of style switching. One fighter, three martial arts: Karate
(powerful, straight), Capoeira (always moving, wide kicks) and Kalaripayattu (low, long reach). `Q` and `E`
switch between them, also in the middle of a combo as a hit lands, up to twice. `S + K` in Capoeira
and Kalaripayattu launches the opponent into the air: jump after them, or follow from the ground. 13 combos and two
launcher follow-ups to land, practice only. With a full energy bar, `R` is the ultimate, **Inferno Dragon**. Rules and numbers:
[docs/STAGE3_STYLES.md](docs/STAGE3_STYLES.md), [docs/STAGE4_COMBAT_DEPTH.md](docs/STAGE4_COMBAT_DEPTH.md) and
[docs/STAGE5_ULTIMATE.md](docs/STAGE5_ULTIMATE.md).

Each style has a **mastery** rank, Initiate to Master, earned in the Style Lab, on the road and in the story by
combos, parries, counters and damage.
Ranks add an attack on `S + I`, a route into it and a stronger special on `S + L`; nothing usual is ever locked.
Masters of two styles can open a **fusion**: Coiled Dragon (Karate and Kalaripayattu) or Monsoon Wheel (Capoeira and
Kalaripayattu).
Each hero also has four energy abilities (Z X C V), opened by level and mastery: see [docs/ABILITIES.md](docs/ABILITIES.md). See [docs/STAGE7_MASTERY.md](docs/STAGE7_MASTERY.md) and [docs/STAGE8_FUSION.md](docs/STAGE8_FUSION.md).

**Journey** (main menu) — your level, daily, weekly and long missions, the road and fusion so far, and the titles you have won.
**Challenges**, its second page, has Devran's three lessons, a hidden shrine, two fusion trials, ten regional tournaments,
survival and a boss rush. See [docs/STAGE11_CHALLENGES.md](docs/STAGE11_CHALLENGES.md). **Walk** on the road's map (E) puts Kai in the region itself: from
place to place, up to each master, with a carved stone to find in each. See [docs/STAGE12_EXPLORATION.md](docs/STAGE12_EXPLORATION.md). After an ending, **R** on the map opens the Second Road:
the same forty, harder and with one rule more each. See [docs/STAGE13_SECOND_ROAD.md](docs/STAGE13_SECOND_ROAD.md). Road and story fights are graded and pay by how well they were fought. See [docs/STAGE9_PROGRESSION.md](docs/STAGE9_PROGRESSION.md).

## Run it

Requires Node.js 22.9+ (the server reads `.env` with `--env-file-if-exists`).

```bash
npm install
cp .env.example .env   # then put your MongoDB connection string in .env
npm start              # builds the game and serves game + save server on http://localhost:8787
```

For development, run the save server and the hot-reloading game side by side:

```bash
npm run server     # terminal 1 — accounts & saves API on :8787
npm run dev        # terminal 2 — game on http://localhost:5173 (forwards /api to :8787)
```

Without a database (or without `npm run server`) the game still works: choose **Play as
guest** and progress is kept in the browser.

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck`, `npm test`
(headless tests), `npm run test:browser` (real-browser tests) — see [Tests](#tests).

## Accounts, progress and saving

| What | Where it's stored |
| ---- | ----------------- |
| Accounts | MongoDB `players` — username + salted scrypt password hash (passwords are never stored) |
| Login sessions | MongoDB `authTokens` — SHA-256 of a random token; expire after 30 days |
| Progress | MongoDB `saves` — level, XP, coins, skill points, Arcade Ladder stage + checkpoint, upgrades, skills, inventory, outfits, settings, habit stats |
| Match history | MongoDB `matches` — every match: fighter, opponent, mode, result, rounds, duration, damage, combo, parries, blocks, moves used, rewards |
| Play sessions | MongoDB `playSessions` — start, end, duration (for streaks and time played) |
| Guest progress | the browser's localStorage (same rules, this device only) |

- **Arcade Ladder** — 10 stages of rising difficulty. Checkpoints at stages 1, 4, 7 and 10:
  lose and you restart from your last checkpoint. Reaching checkpoints pays items; clearing
  the ladder pays 300 coins and the fighter's alternate outfit.
- **Rewards** — every match pays coins and XP (more for harder fights and perfect rounds).
  Levelling up gives skill points.
- **Dojo** — coins buy upgrades (Vitality +HP, Power +damage, Focus +energy gain, Resolve
  round-start energy) and items (Energy Tonic, Lucky Charm, outfits); skill points unlock
  skills (Second Wind, Iron Guard, Parry Master, Finisher, Counter Instinct).
- **Profile** — level, ladder record, upgrades, skills, inventory, and habits: win rate,
  favourite fighter and move, parries, blocks, specials, play time, sessions, day streaks,
  recent matches. `Tab` shows 14 **achievements**, worked out from the same records,
  and then the **mastery** of each style.

The rules live in one place, `shared/progression.js`, used by both the server and the game.
For logged-in players the **server applies them** (the game reports what happened; the server
validates it and decides rewards), so editing the browser can't grant coins or skip stages.

**Security:** the MongoDB connection string lives only in `.env` (git-ignored) and is read by
the server — it is never sent to the browser or committed. MongoDB Atlas must allow the
server's IP address (Atlas → Network Access).

**Online:** Vercel for the game, a VPS with Coolify for the save server: [docs/DEPLOY.md](docs/DEPLOY.md).

## On a phone

`npm start` also prints an address to open on a phone on the same Wi-Fi. Hold it sideways: a stick on the left, attacks on the right.
Details: [docs/PHONE.md](docs/PHONE.md).

## Controls

| Key       | Controller (Xbox) | Action                          |
| --------- | ----------------- | ------------------------------- |
| A / D     | Left stick, D-pad | Move left / right. **Double-tap** to dash or evade |
| W         | A                 | Jump (hold A/D to jump forward or back) |
| S         | Stick or D-pad down | Crouch: ducks jabs, straights and Shadow Slash |
| J         | X                 | Light punch                     |
| U         | B                 | Light kick · with S held: low kick |
| K         | Y                 | Heavy attack (character-specific) |
| I         | RT                | Heavy kick (roundhouse)         |
| L         | RB                | Special (costs energy)          |
| R         | RT + RB together  | Ultimate, at full energy (Style Lab only) |
| Space     | LB                | Guard (hold) · **tap just before a hit lands = parry** |
| F         | X + B together    | Throw a close opponent · **pressed when grabbed = escape** |
| 1 / 2 / 3 | (can be set)      | Martial art in that slot (Style Lab only). Pause to swap slots. Repeat one too often and the CPU reads it |
| Q / E     | D-pad up / LT     | Previous / next martial art (Style Lab only) |
| Shift     | L3                | Dash (holding forward; keep holding to run) · Evade (holding back or no direction) |
| ESC       | Menu              | Pause (Q or View from pause = quit to menu) |
| M         |                   | Sound on / off (anywhere)       |
| `         |                   | Toggle hitbox debug view        |

**SETTINGS** in the main menu, and the pause screen, hold the volumes and **FLASHES & SHAKE**. On REDUCED there are no
screen flashes, shake, speed lines or impact frames, and half the particles. Until you choose, it follows your system's
"reduce motion" setting.

**CONTROLS** in the main menu changes any key or button (it refuses one that is already in use), the input
buffer (6 to 16 frames, normally 10) and double-tap dash. The choices are kept on this device. On Windows,
tapping Shift five times opens Sticky Keys and a web page can't stop that: use double-tap, or move the dash.

**Combos** — press the next button as the previous hit connects:

- `J, J, I` (or `U`) — Jab → Straight → Roundhouse (knockdown)
- `J, J, K` — Jab → Straight → Heavy (big stagger)
- `J, K` · `U, K` — Jab or Front Kick → Heavy
- `U, I` (or `U, U`) — Front Kick → Roundhouse
- `J, I` (or `J, U`) — Jab → Roundhouse
- `S + U, K` — Low Kick → Heavy
- Jump in with `U`, land, then start a combo.
- End a combo with `L`: jab, straight, front kick, low kick or heavy can cancel into the special on hit
  (`J, J, K, L` is the longest route — 4 hits).
- In the air, a `J` that hits can go straight into `U`.

From its 4th hit on, a combo does less and less damage, and one combo stops at 50 (upgrades and counter hits add to that).

**Heavies (K)** — slow, high-damage strikes, unsafe if blocked (−12, punishable), so
use them to finish a confirmed combo or to punish:

| Fighter | Heavy | Frames (startup / active / recovery) | Damage |
| ------- | ----- | ------------------------------------ | ------ |
| Kaen | **Flame Strike** — lunging rear-hand haymaker | 13 / 4 / 22 | 14 |
| Yoru | **Shadow Slash** — gliding high-to-low blade-hand cut, longer reach | 11 / 5 / 21 | 12 |

**Movement** — `Shift` + forward dashes (~100 px, attacks can cancel it from frame 6); keep
holding forward to run. Attacks out of a dash or run keep some momentum, and a running jump
goes further. `Shift` + back (or no direction) evades: a backstep that is invulnerable for its
first 10 frames, then punishable.

**Defence** — hold `Space` to block, also straight out of a crouch. Crouching ducks high punches but not kicks,
Kaen's heavy or either special. Every blocked hit drains your **guard meter** (the thin bar above
your energy); at zero it breaks and you're wide open for 50 frames. It refills only while you aren't
blocking, and a parry gives some back. Heavies break a full guard in 4 blocks, jabs in 13. Tap `Space` within 6 frames of a hit landing to **parry**: no
damage, +12 energy, and the attacker is staggered for 28 frames — free time for a counter.
Fireballs can be parried too. Mashing doesn't work: a new parry window can only open 24 frames
after the last one. **Counter hits** — hitting an opponent during their attack startup, a parry
stagger or an evade's recovery deals 25% more damage with extra hitstun (shown as COUNTER).

**Throws** — `F` next to an opponent beats guarding: 12 damage and a knockdown. It loses to a faster strike, and anyone
jumping or evading is safe. A miss leaves you open for half a second. Grabbed? Press `F` within 8 frames to break free.

**Energy & specials** — the meter under your health bar fills when your attacks land
(a little when you block, and more when you parry). Each segment pays for one special (50 of 100):

| Fighter | Special | What it does | Counterplay |
| ------- | ------- | ------------ | ----------- |
| Kaen | **Fireball** | Flaming punch launches a projectile (10 damage) | Block it, or jump it with good timing; punish up close |
| Yoru | **Shadow Dash** | Low rush of ~180 px ending in a strike (11 damage) | Block it — he's left open (−8 from far away, up to −18 up close) |

## How it works

- **Fixed 60 Hz simulation.** Game logic runs in fixed steps (`FightScene.update`), so frame data
  is identical on any display. Rendering happens every display frame.
- **Frame data.** Every attack in `src/combat/moves.ts` has startup / active / recovery frames,
  damage, hitstun, blockstun, knockback, hitstop and a hitbox. Tune the game feel there.
- **Hitboxes, hurtboxes, pushboxes.** Custom (not physics-engine) boxes, resolved in
  `CombatManager`. Press `` ` `` in a fight to see them: green = hurtbox, red = active hitbox,
  blue = pushbox.
- **Game feel.** Hitstop (freeze on impact, longest on parries), screen shake, hit sparks,
  golden parry flash, white hit-flash, PARRY! / COUNTER callouts, speed lines, input
  buffering (10 frames), slow-motion KO.
- **Controllers.** `Fighter` is pure simulation with no Phaser code. The keyboard (`InputManager`)
  and the CPU (`EnemyAI`) both produce the same `FighterInput`, so the CPU plays by the
  player's rules — and local 2-player is just a second `InputManager`.
- **Character art.** Every body part (head with 3 expressions, torso, arms, legs) is painted
  once at boot as cel-shaded vector art (`render/CharacterArt.ts`) at 2.5x resolution, then
  assembled as a cut-out skeleton (`render/FighterRig.ts`) — no image files needed.
- **Animation.** Keyframe clips with easing and cross-fades for every state
  (`render/animations.ts`): idle bounce, shuffle walk cycles, jump flips, squash & stretch,
  wind-up / strike / follow-through attacks, per-character dash and run cycles (Kaen pumps
  his fists, Yoru sprints low with his arms trailing), evade hop, parry deflect, parried
  stagger, high / body / heavy hit reactions, knockdown, get-up,
  per-character intros and victories, exhausted time-over pose. Expressions change with
  the action (focused, shouting, hurt).
- **Secondary motion.** Headband tails, ponytail, scarf and belt tails are verlet ropes
  (`render/Rope.ts`) that trail and flutter with movement.
- **Effects.** Swoosh trails, afterimages on heavy attacks, flips, dashes and evades, character-styled hit
  sparks (fire / shadow slash), intro and victory auras, cinematic KO zoom.
- **Camera.** The fight camera zooms in and tracks the fighters; the HUD is drawn by a
  separate unzoomed camera.
- **Audio.** Five original music tracks, a theme for each fighter's special and 47 sound effects, all generated in code with Web Audio
  (no audio files). Master, music and effects volume in **SETTINGS** on the main menu and on the pause
  screen. See [docs/AUDIO_SYSTEM.md](docs/AUDIO_SYSTEM.md).
- Swapping in hand-drawn sprite sheets later only touches `render/` — combat code and
  hitboxes are independent of the visuals.

## Project structure

```
server/
├── index.mjs                Entry point (reads .env): API, or game + API with --serve-game
├── app.mjs                  HTTP API: accounts, saves, matches, sessions; static hosting
├── store.mjs                MongoDB collections and indexes
└── auth.mjs                 Password hashing (scrypt) and login tokens
shared/
└── progression.js           Rules shared by server and game: ladder, rewards, upgrades,
                             skills, items, outfits, habits, save validation
src/
├── main.ts                  Phaser game config
├── config.ts                Constants: stage size, physics tuning, rounds, difficulty storage
├── scenes/
│   ├── BootScene.ts         Generates textures, then opens the menu
│   ├── MenuScene.ts         Title, difficulty select, controls
│   ├── CharacterSelectScene.ts  Pick Kaen or Yoru (CPU takes the other)
│   ├── VersusScene.ts       Pre-fight VS screen (skippable; rematches skip it)
│   ├── FightScene.ts        Fixed-step loop, rounds, intros, hitstop, KO camera, pause, debug
│   ├── ResultScene.ts       Victory / defeat, stats, rematch / change fighter
│   └── showcase.ts          Animated characters on menu screens
├── entities/
│   ├── Fighter.ts           State machine, movement, hurt/hit/push boxes
│   └── fighterDefs.ts       Kaen & Yoru: names, colors, effect styles
├── services/
│   ├── api.ts               HTTP client for the save server (login token only)
│   └── profile.ts           Current player: online (server) or guest (localStorage)
├── combat/
│   ├── moves.ts             Frame data, chain routes, energy gains, specials
│   ├── styles.ts, styleMoves.ts  The three martial arts: rules, traits and frame data
│   ├── techniques.ts        What each mastery rank adds to a style
│   ├── fusion.ts            Fusion recipes: which styles, their tags and the move
│   ├── throwRules.ts        Throw, launch and air-combo numbers
│   ├── ultimate.ts          The ultimate's numbers and shot timing
│   ├── CombatManager.ts     Hit detection, blocking, throws, combos, projectiles, body separation
│   ├── EnergyManager.ts     Energy rules: earning, spending, refusing specials
│   ├── Projectile.ts        Flying attacks (Fireball)
│   └── types.ts             Box, FighterInput, overlap helpers
├── systems/
│   ├── InputManager.ts      Keyboard + controller → FighterInput
│   ├── bindings.ts          The player's keys, buttons, buffer and double-tap setting (saved on this device)
│   ├── gamepad.ts, padKeys.ts  Reading a controller, and letting it work the menus
│   ├── EnemyAI.ts           CPU opponent (easy / normal / hard profiles, fighter styles)
│   ├── Training.ts          Practice dummy, trials and frame readout
│   ├── styleRoutes.ts       The Style Lab's 13 combos
│   ├── Mastery.ts           Turns what the player lands into mastery of a style
│   ├── effectsSetting.ts    Reduced effects (saved on this device)
│   ├── PlayerReads.ts       The CPU's memory of the player's visible habits during a match
│   ├── AudioManager.ts      All sound: mix, volumes, scene music, autoplay, duplicate protection
│   └── audio/               synth.ts (instruments), sfx.ts (effects), music.ts (tracks + sequencer)
├── render/
│   ├── CharacterArt.ts      Paints each character's body parts and expressions
│   ├── FighterRig.ts        Cut-out skeleton, animation playback, ropes, trails, afterimages
│   ├── animations.ts        Keyframe clips: stances, walks, attacks, reactions, intros, victories
│   ├── styleAnims.ts, styleAttacks.ts  How each martial art stands, moves and strikes
│   ├── ultimateShow.ts      What the two fighters do in the ultimate's cinematic
│   ├── poses.ts             Pose type and blending helpers
│   └── Rope.ts              Verlet rope for hair and cloth
├── arena/
│   ├── Arena.ts             Shows an arena: background, lights, petals or dust; paints the dojo
│   └── arenas.ts            The three arenas, the ladder's order, and the kalari and roda paintings
├── effects/
│   ├── Effects.ts           Hit sparks, fire / shadow styles, block flashes, dust, auras
│   ├── UltimateView.ts      The ultimate's camera, close-up, dragon and ground crack
│   └── screen.ts            Every screen flash and shake, so reduced effects can turn them off
└── ui/                      HUD (portraits, countdown banner), health bars, sound, controls and training panels, text styles
tests/
├── sim.ts                   Headless match simulation (same step order as FightScene)
├── combat.test.ts           Chains, no-infinite checks, heavies, parry, dash / run / evade
├── controls.test.ts         Crouch, low kick, key and controller layouts, unchanged frame data
├── styles.test.ts           Style switching, the 13 combos, traits, damage scaling
├── mastery.test.ts          Goals, ranks, what counts, and the attacks they open
├── fusion.test.ts           Recipe rules, how a fusion opens, Coiled Dragon and Monsoon Wheel
├── depth.test.ts            Throws and escapes, launchers, air combos, scaling, the CPU's throws
├── ultimate.test.ts, ultimateShow.test.ts  The ultimate's rules, answers and poses; reduced effects
├── gate.test.ts             Searches for infinites and combos over 50 damage; keeps Hard Kaen vs Hard Yoru even
└── ai.test.ts               Seeded CPU-vs-CPU rounds: stability, difficulty ordering, move usage
```

## Tests

`npm test` runs the combat simulation headlessly (no browser) — `Fighter`, `CombatManager`,
`EnergyManager` and `EnemyAI` contain no Phaser code. It checks every listed combo route for
both characters, that nothing links into itself after any grounded hit (no infinites), that
the longest possible chain is 4 hits, that heavies are punishable on block, parry timing /
anti-mash / fireball parries / counter damage, dash, run, running jumps and evade
invulnerability (including with a wall behind), and seeded CPU-vs-CPU rounds (Hard must beat
Easy in at least 75% of rounds).

`npm run test:browser` plays the real game in headless Chrome (needs Google Chrome installed;
set `CHROME_PATH` to use another Chromium). It starts its own dev server and checks:

- **flow** — real key presses through menu → character select → VS screen → 3-2-1 countdown
  (no movement before FIGHT!) → fight (combo, heavy, dash, evade, time-over, KO rounds, HUD
  portraits) → results → change fighter → VS screen → Esc back → menu.
- **controls** — crouch, low and heavy kick, double-tap, remapping across a reload, and a simulated controller
  from the menu to the fight and back.
- **challenges** — a lesson, a survival run that carries its wounds, leaving, and all of it by touch.
- **walk** — from place to place, a shut edge, a carved stone, a master, back from a fight, and by touch.
- **second** — the Second Road: opened by an ending, a harder fight, its reward, the way back, and by touch.
- **journey** — mastery and grades in road and story fights, the board, titles, the queue of an account that was offline.
- **lab** — the Style Lab: switching, a combo through all three styles, trials, nothing leaking into normal fights.
- **mastery** — goals, a rank earned by playing, every new attack, the fusion, the save and the profile page.
- **depth** — throws, escapes, launchers and air combos, played with real keys.
- **ultimate** — every shot of the Inferno Dragon, the short version, blocking, pausing, a K.O., reduced effects.
- **specials** — energy costs and refusal, energy gains, Fireball (single hit, block, jump,
  cleanup, special cancel, punishable) and Shadow Dash (hit, block, travel distance).
- **stability** — seven matches in a row without leaking listeners, projectiles, objects or
  textures (change fighter shows the VS screen, rematch skips it); pause and timer; focus loss; double-KO and equal-health draws.

- **training** — arena choice, practice mode and its keys, trials saved, nothing ends on a knockout,
  and achievements on the results and profile screens.
- **progression**, **audio**, **cpu** — accounts and saves, sound, and the CPU in a real fight.

Run one suite with e.g. `npm run test:browser -- specials`, or point at a running server with
`BASE_URL=http://localhost:5173 npm run test:browser`.

## Roadmap

1. ~~Foundation~~ ✅ — Phaser setup, canvas, game loop, background, movement
2. ~~Combat engine~~ ✅ — attacks, hitboxes, damage, blocking, knockback, combos, AI opponent
3. **Anime abilities** — ~~energy meter~~ ✅, ~~special attack (`L`): Fireball, Shadow Dash~~ ✅,
   more specials per discipline
4. **Enemy intelligence** — ~~reaction jitter, evades, dash-ins, heavy punishes, fireball
   parries, spacing, reading the player's patterns~~ ✅ (see [docs/SMART_CPU.md](docs/SMART_CPU.md))
5. **Complete game** — ~~character select~~ ✅, ~~VS screen, countdown, HUD portraits~~ ✅, ~~character art & animation~~ ✅, ~~three arenas, training mode, achievements,
   music and sound, progression~~ ✅ (see [docs/PHASE2_CONTENT.md](docs/PHASE2_CONTENT.md)), more fighters, ~~story mode~~ ✅ (Chapter 1: [docs/CHAPTER1_THE_FIRST_DUEL.md](docs/CHAPTER1_THE_FIRST_DUEL.md); the road: [docs/THE_ROAD.md](docs/THE_ROAD.md))
