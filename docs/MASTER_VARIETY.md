# Do thirty masters fight like thirty people?

**Date:** 2026-12-30 · **Not yet.** Their rules, words, looks and places differ. What they do with their hands hardly does.
The remedy below was tried in a separate copy only.

**Since then:** the owner approved habits for the nine masters of Chapters 1 to 3, one at a time. **Ravi Varma is done**, as a weapon duel
([WEAPON_DUEL](WEAPON_DUEL.md), with his difficulty beside the other eight). **The three masters of Chapter 1, Hideo Arakawa, Lin Zhaoyu and Han Seo-yeon, are done too** (below), and since 2027-01-01 the five masters of Chapters 2 and 3 as well, for the owner to play. The figures on this page were taken before that.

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

## Done: Hideo Arakawa, the one who waits

*"I will stand here. I will not chase you. Show me one attack you truly mean."* His lines said it; now his fight does.

- **Holds his ground.** Two times in three, when he would walk in, he stands instead. He comes forward if cornered, or if he is losing with 15 seconds left.
- **Few blows, nearly all alone.** 0.4 a second (the others 0.55 to 0.9), about half of them heavy (the others 9 to 23%).
- **One True Blow**, announced: 52 steps of warning, one lunge punch, 56 steps open if it misses. *Let it miss, then answer.* It can be guarded, and a kick or heavy during the warning stops it. A jab passes over him.
- The name is the game's own. Health, damage and his rule (*The Answer*) are unchanged; his skill went from 0.43 to 0.90 to make up for the waiting.

Seeded fights won by the stand-in player, 1,000 before, 500 after; the other eight for comparison, 500 each:

| | Easy, beginner | Normal, beginner | Normal, average | Hard, average |
|---|---|---|---|---|
| Hideo before | 98 | 80 | 93 | 72 |
| **Hideo now** | 95 | 80 | 93 | 80 |
| The other eight | 88–97 | 59–79 | 81–94 | 40–70 |

He is the first master, so he may stay the kindest on Hard. 39 other opponents were compared fight by fight and are exactly as before.
A karate practitioner should still see him. Measured by `tests/identity.ts`; tests in `tests/masters.test.ts` and `tests/browser/masters.mjs`.

## Done: Lin Zhaoyu, never one thing alone

*"Kick, catch, throw, breathe. If you need a moment between them, somebody will take it from you."*

- **Strikes lead somewhere.** Fewer openings than before, but each goes on more often: 71% of attacks stand alone (the others 76 to 90%).
- **The throw follows the strike.** Half of the time that a strike touches, landed or guarded, Lin steps in at once to throw: 18% of attacks are throws (the others 0 to 2%). A strike, a jump or a step away in between ends it.
- **Kick, Step, Throw**, announced: 40 steps of warning, the kick, a gap, the throw, 50 steps open if nothing lands. *Strike between the two, or jump.* Only guarding means being thrown.
- Health, damage and the rule (*Gathering Power*) are unchanged. Skill 0.00 to 0.15, eagerness to attack 1.25 to 0.70: with the old eagerness a beginner on Easy won only 60%.

Seeded fights won by the stand-in player, 1,000 before, 500 after:

| | Easy, beginner | Normal, beginner | Normal, average | Hard, average |
|---|---|---|---|---|
| Lin before | 91 | 79 | 93 | 61 |
| **Lin now** | 92 | 71 | 91 | 77 |

A beginner on Normal finds Lin harder than before, an average player on Hard finds Lin easier. The name of the attack is plain description; a Sanda practitioner should still see it.

## Done: Han Seo-yeon, gone before the answer

*"I threw it ten thousand more times, and then I never threw it twice in a row again."*

- **In, one kick, out.** Seven times in ten Han steps straight back out after an attack: about 15 times a minute (the others 1 to 4). In the corner there is no out.
- **Never the same beginning twice running**, and always a kick, mostly quick ones from far outside.
- **The Ten Thousandth Kick**, announced: 42 steps of warning, a flying kick, a step out, another flying kick, 48 steps open if neither lands. *Guard one, meet the next.*
- Health, damage and the rule (*Already Seen*) are unchanged. Skill 0.01 to 0.30, eagerness to attack 1.10 to 1.60.

| | Easy, beginner | Normal, beginner | Normal, average | Hard, average |
|---|---|---|---|---|
| Han before (1,000 fights) | 93 | 78 | 95 | 71 |
| **Han now** (500) | 92 | 70 | 94 | 80 |

Mashing buttons wins 12% of fights against Han (2% before; 0 to 3% against the others), because it sometimes catches the way in.
A Taekwondo practitioner should still see it. The name of the attack is the game's own.

**Chapter 1 now asks three different questions:** Hideo, can you wait? Lin, can you act in between? Han, can you follow?

## Done, to be played by the owner: the five masters of Chapters 2 and 3

Each habit comes from what the master already says in the game. The names of the attacks are the game's own.
Health, damage and rules are unchanged. The announced attacks are made of blows they already had.

| Master | How they fight now | Announced attack | The answer |
|---|---|---|---|
| **Kru Somchai**, "I do not step back from small things" | Stands nearest of the nine (94 px on average), gives no ground, and strikes through light attacks | **Walk Into My Elbow**: punch, kick, elbow on an even beat | Guard two, step back from the third |
| **Ligaya Santos**, "Listen for the beat. It gets faster" | Her strikes run into each other most (66% alone, the others 70 to 93%), and the wait between them shrinks with her health | **The Beat Gets Faster**: five blows, each wait shorter | Keep guarding until it stops |
| **Pak Surya**, "When I am far away I am a reflection" | Steps out of an attack and comes straight back in. Half of his attacks are along the floor | **The Mountain in the Water**: out, a pause, and in low | Do not follow. Guard, then answer |
| **Colette Marchand**, one minute, and never late | Keeps a leg's length: a kick for whoever walks in, and gives ground twice as often as the other two of her chapter | **A Polite Refusal**: two kicks and a step out | Guard both, then go after her |
| **Viktor Sokolov**, "To hold someone, first let them come" | Runs in to take hold: 15% of his attacks are throws (1% before) | **The Sack of Grain**: a rush into a throw | Jump, or hit first. A guard is no help |

**Chapter 2 is about rhythm**, and now has three: an even one, one that speeds up, and one with a hole in it.

Seeded fights won by the stand-in player, in percent (100 fights before, 200 after). All masters are easier here than in the older tables on this page, because the help on the road came later:

| | Easy, beginner | Normal, beginner | Normal, average | Hard, average |
|---|---|---|---|---|
| Somchai | 100 → 100 | 99 → 100 | 99 → 100 | 42 → 54 |
| Ligaya | 100 → 96 | 98 → 87 | 100 → 96 | 61 → 52 |
| Surya | 100 → 100 | 98 → 99 | 100 → 100 | 64 → 69 |
| Colette | 98 → 92 | 87 → 69 | 95 → 93 | 52 → 62 |
| Viktor | 95 → 99 | 74 → 80 | 92 → 98 | 49 → 73 |

**To watch when playing:** a beginner on Normal finds Colette harder than before. The other 35 opponents were compared fight by fight and are exactly as before.
Practitioners of Muay Thai, Arnis, Silat, Savate and Sambo should still see their art.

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
