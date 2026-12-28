# Style slots, and the Stage 2 audit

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

**Missing for Stage 2:** dialogue, exploration, people to talk to, cinematics, staged fights, story saves, mastery, fusion, and a
CPU that notices style changes.

**Work in other branches**

| Where | What | Agreement |
|---|---|---|
| `feature/character-art`, local commit `6e194d0` | Kai, Mira, Ren, new art, a story scene, panels, a `story` save block | That session builds the story, now with the masked stranger and Kai. This branch stays out of the story code |
| `zaikora-controls` | Nothing open | Stays off styles, loadout, mastery and fusion |

**Expected when they merge:** small conflicts in `Fighter.trySwitch`, `HUD.ts`, `FightScene.ts`, `shared/progression`, and
the browser tests. Both sides added separate lines, so all of them can be kept.

## 3. Next

1. **CPU:** notice when one style is repeated, and lose that read when it changes. Exchange 3 of the First Duel needs this.
2. **Mastery:** Initiate to Master, earned by landing combos, not by time played.
3. **Fusion:** the recipe format and one tested recipe.
4. **Story:** see [CHAPTER1_THE_FIRST_DUEL.md](CHAPTER1_THE_FIRST_DUEL.md), after approval.
