# Audio coverage report

> Sections 1 to 7 describe `main` **before** the work. Section 11 says what has been done since.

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

## 7. Settings and engine

- Volumes: master, music and effects. **No voice or ambience volume.**
- A pause lowers the music but lets effects that are already playing run on.
- Nothing decides which sound matters most: at 24 sounds, a K.O. can be refused because of footsteps.
- Every effect is prepared at the first key press, whether or not this fight needs it. With many more
  sounds this must become "only what this fight needs".
- Safari and Firefox have been checked for running, not for how they sound. No real phone has been checked.

## 8. Speed

Measured on this Mac, in the same fight, twice each:

| | `main` | Sound branch |
|---|---|---|
| Frames a second | 58–59 | 58–60 |
| Main thread, ms of work a second | 55–61 | 49–62 |
| Effects ready after the first key | 0.2–0.3 s | 0.3 s |
| Memory for effects | 11.8 MB | 14.5 MB |
| Download, compressed | 620.8 kB | 631.9 kB |

The difference in speed is smaller than the difference between two runs. No phone has been measured.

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

## 11. What has been done

Branch `feature/sound-overhaul`, from `main` 1780255. Not pushed.

| | Before | Now |
|---|---|---|
| Effects | 83 | 123 |
| Versions | 116 | 312 |
| Most attacks sharing one swing | 16 | 8 |
| Voices when hit | 2 | 7 |
| Arenas with a sound of their own | 0 | 51 |
| Volumes | master, music, effects | also voices and ambience |

- **Arts**: Karate's snap, its heavier great blows and its breath; Capoeira's turning kicks and the feet of
  the ginga; Kalaripayattu's planted foot and open hand; cloth and heavy falls for twelve wrestling arts.
- **Heroes**: a sound under the heavy blows of Kai, Mira, Ren, Kaen and Yoru; a charge of their own for
  Kai, Mira and Ren; Shadow Dash is Yoru's alone again.
- **Ravi's duel**: everything listed as missing in section 5.
- **Combat**: heavy blows on a guard, footsteps on six kinds of floor, blade pitch that follows its speed.
- **Places**: 15 kinds of weather, water, fire and room; 34 details, 11 of them traditional instruments
  (`AUDIO_SOURCES.md`); the echo of the walls.
- **Engine**: important sounds first, a pause that silences the fight, only the sounds a fight needs.
- **A listening page**: `node tools/listen/build.mjs` makes `tools/listen/zaikora-sounds.html`.

The combat rules, fighters, shared rules, server and online code have no changes. Sound only listens to
the fight.

### For Aethera (the fourth chapter), on `feature/sound-aethera`

The sounds are made ahead of the chapter; nothing in the present game uses them.

| Part | How it is used |
|---|---|
| Echo Vision: `echoOn`, `echoOff`, `echoRight` (three notes, one each time), `echoWrong`, `echoWhole` | `audio.play(name)`; `audio.prepare(ECHO_SFX)` before the first one |
| The 13 places of the kingdom | By themselves in a fight; elsewhere `audio.goTo('road:aeMarket')`, and `audio.goTo(null)` to leave |
| "The Last Record", the guardian's music | By itself in the fights `veyr` and `veyrUnbroken`; `audio.intensity(0)` to `(3)` for the four phases, back to 0 when the scene ends |
| Recorded lines | `audio.loadLines(urls)` early, then `audio.say(url, { duck: true })`; a later line replaces an earlier one, a pause ends it, and one that takes longer than half a second to load is left out |

No recording is included. Each one that is added needs its speaker or voice model, and its licence, in AUDIO_SOURCES.md.

### Still missing

- **Nobody has listened to it.** It was checked by measuring: silence, clipping, loudness, cut-off ends,
  loop joins and how far versions differ. That doesn't show that it sounds good.
- Real recordings: voices, crowds, birds, reed pipes, long song.
- Themes for Kai, Mira and Ren when a special begins: they still get Kaen's.
- One battle track for all ordinary fights.
- Phones, Safari and Firefox by ear.
- Someone from each tradition to hear its phrase.
