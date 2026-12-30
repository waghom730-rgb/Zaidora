# Do thirty masters fight like thirty people?

**Date:** 2026-12-30 · **Not yet.** Their rules, words, looks and places differ. What they do with their hands hardly does.
The remedy below was tried in a separate copy only.

**Since then:** the owner approved habits for the nine masters of Chapters 1 to 3, one at a time. **Ravi Varma is done**, as a weapon duel
([WEAPON_DUEL](WEAPON_DUEL.md), with his difficulty beside the other eight). The other eight still fight as described here. The figures on this page were taken before that.

## Why they feel alike

1. **Everybody picks from the same six combos**, and five of those begin with the light punch (`startCombo` in `src/systems/EnemyAI.ts`). No setting of a master can change that.
2. **So 77 to 90% of every master's attacks are light ones**, and there are few to share out: 15 masters use one punch and 11 another. The heavies and specials that set them apart are 8 to 22% of what the player sees.
3. **Wrestlers do not wrestle.** They throw only at someone who keeps guarding, so "throws ×2.8" comes to 1 to 3% of their attacks.
4. **Everybody stands at the same distance**, 95 to 128 px on average, because all of them stop walking at the same spot.
5. Sixteen of thirty have the same special underneath its name, and the thirty share five bodies.

## Which ones, exactly

The campaign audit named four pairs by comparing their data. Fourteen habits were then measured over 160 simulated fights per master
(which attacks, how often, distance, guard, dashes, jumps, backing off, damage), and the 435 possible pairs were compared.
The same master measured twice differs by about 0.3; two masters picked at random by 1.3.

| Pair | Difference | Closeness (1 = most alike) | |
|---|---|---|---|
| **Mongolia, Switzerland** | 0.31 | 1 | Cannot be told apart |
| **UK, Uzbekistan** | 0.31 | 2 | Cannot be told apart. **The audit missed it** |
| **Iceland, Portugal** | 0.41 | 3 | Missed: the same wind rule decides how both move |
| India, Indonesia | 0.44 | 4 | Missed: the same moveset |
| **China, Senegal** | 0.57 | 7 | Named in the audit |
| Russia, UK | 0.70 | 19 | Named in the audit |
| Israel, Nigeria | 0.82 | 38 | Named, but Nigeria hits much harder. Israel is closer to Iran (0.55) |

A second run moved single values by up to 0.3, but the first two pairs came first both times.

## The remedy

Two new settings per master, and later a third:
- **Openings:** their own short list of combos, a throw among them where it fits.
- **Reach:** the distance at which they stop and work.
- **One signature sequence**, announced like the commanders' attacks (`SetPiece.ts`), with its own answer and its own opening afterwards.

They use only the buttons and moves already in the game. **No technique is invented or given a traditional name.**
How well each habit suits its art is general knowledge, and somebody who practises it should check.

| Master | Habit to give them | What the player learns |
|---|---|---|
| Baatar, Bökh | Comes very close, throws or strikes heavily, never hurries | Keep away, jump the hold |
| Ueli Brunner, Schwingen | Patient grip: guards, light touch, then a hold | Don't lean on his guard |
| Arthur Pell, Catch | Strings light blows until a hold is there | Break the string, not only the hold |
| Rustam Yusupov, Kurash | Waits at arm's length, then one heavy attempt | Bait it, then punish |
| Viktor Sokolov, Sambo | Rushes in to take hold | Stop the rush |
| Lin Zhaoyu, Sanda | Kick, step in, throw: always in combination | Hit between the two |
| Moussa Diop, Laamb | A charge with one heavy hand | Guard it, hit while he turns |
| Sigrún Hallsdóttir, Glíma | Upright, always stepping, trips and throws | Corner her |
| Joaquim Faria, Jogo do Pau | Stays far out, with wide heavy blows | Get inside |
| Noa Ben-Ami, Krav Maga | Short bursts that end in a heavy | Don't swing first |
| Musa Dan Dambe, Dambe | One strong hand, thrown rarely and hard | Guard once, answer once |
| Ravi Varma, Kalaripayattu | **Built:** sword and shield, keeps the distance, answers with the shield | Parry the slow cut, then answer |

**Tried in a copy, openings and reach only, first rough values:**

| Pair | Before | After | Closeness, before → after |
|---|---|---|---|
| UK, Uzbekistan | 0.35 | **1.37** | 2 → 256 |
| Iceland, Portugal | 0.64 | **1.49** | 15 → 294 |
| China, Senegal | 0.54 | **1.21** | 7 → 172 |
| India, Indonesia | 0.59 | 0.95 | 11 → 95 |
| Mongolia, Switzerland | 0.34 | 0.91 | 1 → 83 |
| Israel, Nigeria | 0.94 | 0.91 | no change: needs the signature sequence |
| Russia, UK | 0.80 | 0.45 | **worse**: both became quick throwers; one needs another habit |

Wrestlers' throws rose from 1–3% to 20–41% of their attacks.

**It moves the difficulty, so it needs a round of balancing.** Most masters stayed within 15 points of their old win rate, but on Normal
Uzbekistan went from 61 to 94% won by the player, and on Easy Nigeria went from 77 to 55%.

## What it would take

The two settings, values for thirty masters, a rebalance, and a test that no two masters measure closer than a set limit, so they can't
drift back together. Suggested order: the nine masters of Chapters 1 to 3 first, for you to play, then the rest. No save or server change.
Bodies of their own remain an artist's work.

The owner's own designs for Turkey, Mongolia, Brazil and India are in [MASTER_BATCH_1](MASTER_BATCH_1.md). Where they differ from the table above, they come first.
