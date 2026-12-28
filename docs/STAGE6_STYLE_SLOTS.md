# Style slots, the CPU that reads styles, and the Stage 2 audit

**Branch:** `feature/style-loadout`, from `main` at `a9d28b5`. **Date:** 2026-12-28.

## 1. What changed

| | |
|---|---|
| Keys | `1` `2` `3` go straight to a style. `Q` and `E` still step through them |
| Controller | D-pad up and LT step, as before. CONTROLS can also give each slot its own button |
| Touch | Three named buttons replace « and ». The style in use is filled |
| Slots | Pause the Style Lab and pick two slots to swap them. Slot 1 opens the fight |
| Saved | With the guest save or the account, as `styles.loadout` |
| Training keys | The dummy moved from `1` to `9`, and endless energy from `2` to `0` |

The timing rules are unchanged: 10 open frames from standing then a 40 frame wait, 6 frames off a clean hit, two per combo.
A slot key costs exactly what Q or E costs. Asking for the style already in use does nothing, and cancels a waiting switch.

**Older key layouts** are kept. If an action was on `9` or `0`, it gets a free key.
**Older saves** start with Karate, Capoeira, Kalaripayattu.
**During a deploy** a new game can meet an old server for a few minutes. A swap then works for that match and says it wasn't saved.

## 2. Audit

**Reused as they are:** the three styles and their moves, switching rules, 13 combos, combo scaling, throws, launchers, ultimate,
input buffer, `FightScene`, `EnemyAI`, training trials, touch controls, `mutateSave` on the server.

**Missing for Stage 2:** dialogue, exploration, people to talk to, cinematics, staged fights, story saves, mastery and fusion.

**Work in other branches**

| Where | What | Agreement |
|---|---|---|
| `feature/character-art`, local commit `6e194d0` | Kai, Mira, Ren, new art, a story scene, panels, a `story` save block | That session builds the story, now with the masked stranger and Kai. This branch stays out of the story code |
| `zaikora-controls` | Nothing open | Stays off styles, loadout, mastery and fusion |

**Expected when they merge:** small conflicts in `Fighter.trySwitch`, `HUD.ts`, `FightScene.ts`, `shared/progression`, and
the browser tests. Both sides added separate lines, so all of them can be kept.

## 3. The CPU reads a repeated style

Use one style over and over and the CPU learns it. Change style and that knowledge is gone.

- **Learning:** about five attacks in one style, and it is mostly read. A combo counts once. Two attacks in another style undo
  nearly all of it. It remembers between rounds and forgets in a new match.
- **The player is told:** "STYLE READ · CHANGE IT" appears under the style chips.
- **Answers:** attacks are faster than anyone can react to, so it guesses and gets ready early. Guesses can be wrong.

| Style read | What it does more |
|---|---|
| Karate | Steps back out of the straight line and punishes the miss, or guards |
| Capoeira | Guards, then hits straight back |
| Kalaripayattu | Guards a little earlier, then takes the turn back |

- **Fair:** it only sees what was on screen a reaction time ago, and it plays by the same rules as the player.
- **Easy never learns.** Fighters without styles are not affected: 180,086 steps of Kaen against Yoru on all three
  difficulties came out identical to before, input for input.
- **Fixed on the way:** the CPU counted the styles' kicks as punches when learning a favourite opener.

**Measured:** share of rounds the CPU wins against a scripted player, before → after. 900 rounds per cell, so differences
of 3 points or less mean nothing.

| Player | Normal Kaen | Normal Yoru | Hard Kaen | Hard Yoru |
|---|---|---|---|---|
| Only Karate | 12 → 17% | 13 → 18% | 49 → 64% | 44 → 56% |
| Only Capoeira | 15 → 23% | 15 → 21% | 54 → 65% | 45 → 61% |
| Only Kalaripayattu | 18 → 26% | 21 → 27% | 63 → 65% | 59 → 66% |
| Changes every third string | 19 → 20% | 21 → 21% | 64 → 62% | 60 → 58% |

On Easy it wins 0 to 1% in every case, as before. These are scripts, not people. Hard Kaen gains little against
Kalaripayattu. The numbers are in `STYLE_ANSWERS` in `src/systems/EnemyAI.ts`.

**For the First Duel:** `ai.readOf(style)` gives 0 to 1. On Easy it is always 0, so the switching lesson needs another
trigger there.

## 4. Next

1. **Mastery:** done in `feature/style-mastery`, see [STAGE7_MASTERY.md](STAGE7_MASTERY.md).
2. **Fusion:** done in `feature/style-fusion`, see [STAGE8_FUSION.md](STAGE8_FUSION.md).
