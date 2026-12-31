# Audio coverage report

What ZAIKORA's sound has today, what is missing and what is overused. Audited on `main` at `1780255`,
before any new sound was made. The counts come from the game's own move tables and sound rules, not from
the older `AUDIO_SYSTEM.md`, which still says "about 47 effects".

Nobody has yet listened to the game from start to finish and approved its sound. This report says what
exists and what plays when. It can't say what sounds good.

## 1. What exists

| | Now |
|---|---|
| Effects | 83, in 116 versions, 64 seconds in all |
| Effects with only one version | 65 of 83 |
| Music | 6 tracks: menu, select, battle, commander, victory, defeat |
| Special-move themes | 2: Kaen's and Yoru's |
| Arena ambience | none |
| Voices | 2 hit grunts, made in code |
| Recorded files | none: every sound is made in code when the game starts |
| Licences | nothing to license: no outside audio is used |

Already in place and worth keeping: one central list of effects, versions that take turns, a minimum gap
between repeats, a limit on copies, a limit of 24 sounds at once, left/right placing, a limiter, sound that
starts on the first tap or key, sound that stops with a hidden tab, and a hook for recorded files with a
fallback.

## 2. Overused sounds

53 moves share these sounds.

| Sound | Moves that use it | Versions |
|---|---|---|
| Heavy swing | 16 | 2 |
| Light punch landing | 14 | 3 |
| Heavy punch landing | 13 | 2 |
| Light kick landing | 10 | 3 |
| Punch swing | 9 | 3 |
| Kick swing | 8 | 3 |
| Shadow Dash | 8 | 1 |
| Sword landing | 8 | 3 |
| Heavy kick landing | 6 | 2 |
| Heavy blade swing | 4 | 1 |

- **Shadow Dash is the worst case.** Yoru's dash sound also plays for Capoeira's turning kicks,
  Kalaripayattu's strikes and Dragon Tempest's step, always the same version.
- **The heavy swing covers opposites**: a Karate lunge punch, a Capoeira armada and a throw of fire.
- **"Power up"** is called from 16 places, from specials to road events.
- **"Guard break"** also plays for road events in which no guard is broken.

## 3. Missing for the characters

- **Everyone except Yoru is hurt in Kaen's voice**: Kai, Mira, Ren and every master, women and men alike.
- **Everyone except Yoru gets Kaen's theme** when a special begins.
- Kai, Mira and Ren sound like themselves only in abilities and ultimates. Their punches, kicks and
  movement are the same as anyone's.
- No effort or breath sounds on attacks for anyone.

| Fighter | Has | Lacks |
|---|---|---|
| Kai | 4 abilities, Dragon Tempest set, roar | own hits, voice, theme |
| Mira | 4 abilities, blossom ultimate, healing | own hits, voice, theme |
| Ren | 4 abilities, True North, wind impact | own hits, voice, theme, afterimage in ordinary movement |
| Kaen | fireball, theme, grunt | fire on his heavy hits |
| Yoru | dash, theme, grunt | a dash of his own that nobody else uses |
| Masters | nothing of their own | everything |

## 4. Missing for the martial arts

Changing style has its own sound for each art. After that, the arts sound alike.

- **Karate**: no sharp snap at the end of a strike, no controlled breath.
- **Capoeira**: no rhythm in the feet; kicks use the common swing or Shadow Dash.
- **Kalaripayattu**: no footwork or low-stance sound.
- **Grappling** (Bökh, Kurash, Yağlı Güreş, Schwingen, Sambo and others): one grab and one slam for all; no
  cloth, belt or grip.
- **Stick arts** (Arnis, Jogo do Pau, Donga) are fought empty-handed in this game, so they need no stick sounds.

## 5. Missing in combat

| Moment | State |
|---|---|
| Light and heavy punches, kicks | present, few versions |
| Spinning attacks | **missing**: they borrow the heavy swing or Shadow Dash |
| Guard | one sound: a heavy hit on a guard sounds like a light one |
| Perfect parry, counter, guard break | present, one version each |
| Throws | grab, slam, escape: one version each |
| Knockdown, get up | one version each |
| Jump, landing, dash | present; the same on snow, sand, stone and wood |
| Footsteps when walking | **missing** |
| Special charge | the shared "power up" |
| Release, projectiles, clash, explosion | present for all heroes, one version each |
| Ultimates | present for all heroes |

**Ravi's weapon duel**

| Asked for | State |
|---|---|
| Sword swing | light has 3 versions, heavy has 1; not tied to the speed of the cut |
| Clash, shield block, landing, dropped sword | present |
| Sword draw | **missing** |
| Shield bash | **missing**: landing sounds the same as a block |
| Weapon parry | **missing**: uses the bare-hand parry |
| Heavy blow on the ground | **missing** |
| Agni Vyuha charge, release, landing | **missing**: the Agni Cut uses the ordinary sword sounds |

## 6. Missing in the arenas

None of the 51 painted arenas has any ambience, and there is no difference between indoors and outdoors.
Every ordinary fight has the same battle track.

They fall into nine families, which is a sensible way to build them: a shared bed for each family, then
one or two details that belong only to that place.

| Family | Places |
|---|---|
| Wooden halls | Sunset Dojo, Winter Hall, Birch Hall, Mill Hall, Lantern House, House of Strength |
| Rings with a crowd | Arena of Lights, Corner Gym, Market Ring, Alpine Ring, Festival Meadow, Broken Stadium |
| Water | Harbour Roda, Boat Shore, Riverside Camp, Bay of Stone, Night Ferry, Still Water, Empty Lighthouse |
| Gardens and courtyards | Dawn Kalari, Kalari in Bloom, Moon Gate Courtyard, Rain Courtyard, Hill Terrace, Terraces |
| Open and high country | Open Steppe, High Plateau, Tower Valley, Baobab Sands, Threshing Floor, Iron Pass, Camp Below the Pass |
| Ice and steam | Glacier Gate, Steaming Field |
| Temples and ruins | Root Temple, Thousand Shrines, Blue Portal, Drowned Temple, Forgotten Ground |
| Town and workshop | Rooftop Salle, Cloud Foundry, Burned School, School at Night, Drum Ground |
| The Order's halls | Hall of Verdicts, Vault of Links, Gallery of Masks, White Archive, House of Taken Things, Muffled Hall, Eclipse Sanctum |

## 7. Settings and engine

- Volumes: master, music and effects. **No voice or ambience volume.**
- A pause lowers the music but lets effects that are already playing run on.
- Nothing decides which sound matters most: at 24 sounds, a K.O. can be refused because of footsteps.
- Every effect is prepared at the first key press, whether or not this fight needs it. With many more
  sounds this must become "only what this fight needs".
- Safari and Firefox have been checked for running, not for how they sound. No real phone has been checked.

## 8. Speed

To be measured with the finished set, before and after.

## 9. What code can and can't make

Swings, hits, cloth, steel, drums, bells, wind, rain, water and fire can be made well in code. It costs no
download and needs no licence.

Human voices, a real crowd and birdsong are hard to make convincingly this way. These need recordings: either
made by us, or bought or taken under a licence we can document. Until then they are listed as missing and
not filled with placeholders.

## 10. Order of work

1. **Engine**: voice and ambience volumes, priority for important sounds, pause and resume, loading only what
   the fight needs.
2. **Combat**: more versions, spinning attacks, heavy guard, footsteps by floor, Shadow Dash back to Yoru only.
3. **Characters and arts**: Kai, Mira, Ren, Kaen, Yoru; then Karate, Capoeira, Kalaripayattu, grappling.
4. **Ravi's duel**.
5. **Ambience**: nine families, then the details of each place, after research into each region.
6. **Listening** by the owner, then recordings for whatever code can't do.

None of this may change damage, timing, collisions or balance, and the fight never waits for a sound.
