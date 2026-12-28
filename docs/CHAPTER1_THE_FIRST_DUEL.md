# Chapter 1: The First Duel

**Status:** story approved by the project owner on 2026-12-28. The story is being built on `feature/character-art`.
**Decided by the owner:** Kai is the protagonist. The story is balanced: emotion, adventure, mystery and intense fights.
All three styles work from the first minute. The answers in section 3.
**From the owner's draft:** the five acts, their beats and every quoted line. Details marked *Proposal*
came with the approved structure but were not decided one by one, so check them when they are playable.

**Theme:** there is no single perfect path. Strength is choosing the right one at the right moment.
**Kai's change:** he starts by hitting harder, and ends by choosing. The player should feel it in the fights, not just read it.
**Target:** 30 to 45 minutes.

## 1. Scenes

| # | Scene | Kind | What happens | Minutes | Saves |
|---|---|---|---|---|---|
| 1 | Training at dawn | Dialogue | Master Devran questions Kai's strength | 1 | |
| 2 | The village | Exploration | Walk, run, jump, talk to villagers, find the courtyard | 6–8 | Yes |
| 3 | Three ways to stand | Training, optional | One short lesson per style | 4–6 | Per lesson |
| 4 | The stranger | Dialogue, short fight | He asks about the shrine. Kai challenges him and is countered | 3–4 | Yes |
| 5 | The old road | Exploration | Kai follows him to the abandoned arena | 3–4 | Yes |
| 6 | **The First Duel** | Fight, five exchanges | The lessons of the chapter, used for real | 8–10 | Per exchange |
| 7 | The chamber | Exploration, dialogue | Three symbols under the training grounds. They answer Kai | 4–5 | Yes |
| 8 | The first warning | Cinematic | The Order reports. The Sovereign answers | 1–2 | |
| 9 | Beyond the mountains | Cinematic | Kai looks out. *The Road Beyond the Mountains* | 1 | Chapter complete |

Every dialogue and cinematic can be skipped. Losing a fight never loses a scene.

## 2. The acts

### Act 1: a peaceful morning

> **Devran:** Your fists are strong, Kai. But tell me, what happens when strength is not enough?
> **Kai:** Then I become stronger.
> **Devran:** And when your opponent is faster?
> **Kai:** I hit harder.
> **Devran:** Perhaps that is exactly what you need to learn.

- Control starts right after the last line.
- The optional lessons use the Style Lab's moves and trials: one combo each, then one combo with a switch.
- *Proposal:* two villagers mention strangers on the road and the shrine's bell ringing by itself, so Act 2 is prepared.

### Act 2: the stranger

A masked fighter asks about a remnant of the First Pulse under the village shrine. Kai challenges him.

> **Stranger:** Three paths. One fighter. Yet you understand none of them.
> **Kai:** Who are you?
> **Stranger:** Someone who has seen what happens when power is left in the wrong hands.

- The short fight can't be won. *Proposal:* it ends after three exchanges or 30 seconds, whichever is first, and never shows
  DEFEAT, so nobody thinks they failed. The stranger blocks and counters any attack Kai repeats.
- He warns that the village is no longer safe, and leaves.

### Act 3: the First Duel

One opponent, five exchanges. The next one starts when the lesson has been *used*, not when health runs out.

| Exchange | Lesson | How the stranger fights | Moves on when Kai | Help after two failures |
|---|---|---|---|---|
| Opening | Attack and move | Slow, open to jabs | Lands two different combos | Shows one combo's keys |
| 1 | Defence | Attacks in clear strings | Guards 4 hits, or parries once | Slower strings |
| 2 | Throws and launchers | Guards almost everything | Throws him or breaks his guard, then launches him | Guards longer, so there is more time |
| 3 | Switching | Reads the style in use and counters it. This part is built: see [STAGE6_STYLE_SLOTS.md](STAGE6_STYLE_SLOTS.md) | Hits him in two styles after he adapts | Points at the style buttons |
| Final | All of it | Everything above, at Normal strength | Takes him to 30% health | Weaker counters |

- Exchange 3 is why switching must be finished first: repeating one style stops working, and changing it does.
- Losing restarts the current exchange with full health.
- At 30% the First Pulse reacts to Kai. The stranger lowers his hands and withdraws. He is not beaten.

### Act 4: three paths, one fighter

> **Kai:** Why are there three paths?
> **Devran:** Because one answer cannot solve every challenge.
> **Kai:** Then I don't have to choose?
> **Devran:** You must learn to choose the right path at the right moment.

| Symbol | Principle |
|---|---|
| Karate | Precision and decisive force |
| Capoeira | Rhythm, movement and adaptability |
| Kalaripayattu | Agility, coordinated movement and flowing technique |

*Proposal:* the player lights each symbol by performing one move in its style, and opens the door with a combo that uses all
three. The symbols are abstract shapes, not religious signs.

### Act 5: the first warning

> **Shadow Messenger:** The First Pulse has responded.
> **Sovereign:** To whom?
> **Messenger:** A young fighter. He carries three paths.
> **Sovereign:** Then the old mistake is repeating itself.

## 3. Decided by the owner

| | |
|---|---|
| The chamber | Karate, Capoeira and Kalaripayattu are three complementary paths connected to the same First Pulse. Kai's ability isn't choosing one perfect style. It is understanding when each path is needed |
| The village | It sits on an ancient mountain road, where travelling teachers have gathered and shared their knowledge for generations |
| The Eclipse Sovereign | Still sealed. We hear his voice and never see him in Chapter 1 |
| The stranger | A former member of the Order of Shadows. His identity and history stay mysterious |
| Under the shrine | A fragment of one of the thirty seals |
| The instructor | Master Devran |

## 4. What this changes in the older documents

| Before | Now |
|---|---|
| A permanent base style, the others learned (design bible 4.4 and 11.3, production bible 11.2) | All three from the start. Mastery still grows |
| The player picks Kai, Mira or Ren (design bible 11.2) | Chapter 1 is Kai's |
| Chapter 1 is a duel with the Karate master, then The Gatekeeper (production bible 11.3a) | Chapter 1 is the masked stranger. *Proposal:* the master and The Gatekeeper move to Chapter 2 |
| The first scene shows the seals and the Order (design bible 11.1) | The chapter opens on Kai. *Proposal:* that cinematic plays before the title of Chapter 2 |

## 5. How it would be built

The chapter is data: a list of scenes, each `dialogue`, `explore`, `lesson`, `fight` or `cinematic`, with its text, triggers,
goals and the save point it reaches. One small scene per kind plays them, so Chapter 2 needs new data, not new code.

- **Fights** reuse `FightScene`. An exchange is a goal checked against the hit, block, throw and switch events that training
  trials already listen to.
- **Saves** get a `story` block: chapter, scene, exchange, lessons done. Old saves start at scene 1.
- **Order:** dialogue and saves, then the First Duel in an existing arena, then exploration, then the chamber and the ending.
  The duel comes early because it is the riskiest part.
- **Placeholders:** Kaen's body stands in for Kai until Kai's art is committed. It is never presented as Kaen.

## 6. Done when

- A new player gets from scene 1 to the ending without outside help, on keyboard, controller and touch.
- Closing the game anywhere and coming back continues from the last save point, for guests and accounts.
- Every exchange can be won with any slot order, and exchange 3 can't be passed with one style.
- Someone who practises Karate, Capoeira or Kalaripayattu has checked its names, clothing and symbols.
