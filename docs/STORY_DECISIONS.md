# Six story questions, and what was decided

**Date:** 2026-12-30 · Every line of dialogue in the ten regions, the prologue, both hero stories, the carved stones, the side
quests and the design bible was read for this. 
**Decided by the owner on 2026-12-30 and in the game** (commit `ce50c8a`): *the original alliance created the Thirty Seals, and its messenger
eventually became the Sovereign.* The proposals below were built as written, with two additions that the owner has not seen yet:
- Kai's line in Chapter 6 (106) ends "…the people who made them, to keep the arts safe."
- The Archivist, in Ren's story: "I have no quarrel with the truth. **I only decide which of it is kept.** Read what you like."

The rest of this page is the reasoning, as it was before the decision: "now" means before the change.

One answer settles questions 1, 2 and 4 together, so they are best decided at the same time.

## The recommended answer, in five sentences

1. **Thirty teachers made the seals together.** Each put one thing they knew into a stone, so that no one person could hold it all.
2. They chose a thirty-first person, **the messenger**, to carry word between them. That person learned a little at every door, and became the only one who knew all thirty.
3. The teachers took fright and **shut the messenger out**.
4. The messenger came back as **the First Guardian**, saw the arts fight for a hundred years, and tried to end it with one perfect style.
5. The teachers' heirs used the thirty seals as **thirty locks, and shut the Guardian in**. That is the Sovereign.

This keeps the alliance you proposed. The stones stop at sentence 3 and the Regent begins at sentence 4: both tell the truth, and
each leaves out the half that shames their own side. It also explains the Sovereign's first words in the game, about Kai carrying three
paths: "Then the old mistake is repeating itself." The messenger was the first to do that.

## 1. Who made the seals?

| Says | Who, and where | Chapter |
|---|---|---|
| Thirty teachers, one thing each; the messenger was shut **outside** | Carved stones 3 to 8, `src/road/stones.ts:14-19` | 3–8 (optional) |
| "The First Guardian, child. The one who made the seals." | The Regent, `regions2.ts:94` | 6 |
| "The masters sealed their own teacher." "With thirty locks." | The stranger and the Regent, `regions2.ts:99-100` | 6 |
| "The Sovereign made them." | Kai, `regions2.ts:106` | 6 |
| "To the one who made the seals?" | Morshed Dariush, `regions2.ts:364` | 9 |
| "I made thirty locks." | The Sovereign, `regions2.ts:508` | 10 |
| "You made thirty locks. You could help us make thirty doors." | Kai, first ending, `regions2.ts:540` | 10 |
| Thirty traditions *protected* the seals; no maker is named | Design bible §3.1 | – |

Stones 9 and 10 already point to the recommended answer ("What is locked away does not die"; "as far as the first of us").

**Lines to change (five; the stones stay as they are):**

| Line | Now | Proposed |
|---|---|---|
| 94 | …The First Guardian, child. The one who made the seals. | …The First Guardian, child. The one the seals were made without. |
| 106 | …The Sovereign made them. | …The Sovereign carried the word between the people who made them. |
| 364 | To the one who made the seals? | To the one they locked away? |
| 508 | Thirty hands. I made thirty locks, and they were meant to be opened by one. | Thirty hands. I carried the word for every one of those locks, and I was the only one they never gave a key. |
| 540 | You made thirty locks. You could help us make thirty doors. | You know the way to all thirty doors. Help us keep them open. |

Line 99 calls the Guardian the masters' "teacher". It can stay: someone who knew all thirty would have taught them.
**Quests:** none change. A player who read the stones would recognise the messenger in Chapter 10; nobody else would miss anything.

**Other answers**
- *The Guardian made them alone.* The five lines stay, but stones 3 to 8 have to be rewritten and the messenger dropped.
- *An alliance led by the Guardian, with the messenger as a third party.* Fewest changes, but the messenger's story then never ends.

## 2. Is the Sovereign asleep?

| Says | Who, and where | Chapter |
|---|---|---|
| Gives orders four times | Prologue `chapter1.ts:164-166`; closing scenes in `regions1.ts` | Prologue, 1, 2, 3 |
| "Sealed, and is patient" | The Judge, `regions1.ts` | 3 |
| "While our Sovereign sleeps" | The Regent, `regions2.ts:92` | 6 |
| "The one inside will wake" | Devran, `regions2.ts:433` | 10 |

**Proposal: sealed, and wide awake.** Only the Shadow Messenger hears the voice through the gate. The Regent tells everyone else that the
Sovereign sleeps, because that leaves the Regent in charge.
- Line 92: "I rule while our Sovereign sleeps" → "I rule, because everyone believes that our Sovereign sleeps". It makes the Regent the liar the role calls for.
- Line 433: "the one inside will wake" → "the one inside will walk out".
- The comment at `chapter1.ts:158` ("still hopes to wake him") should follow.

## 3. Eclipse Sovereign, or Sovereign of Shadows?

"Eclipse Sovereign" is in the bible (§3.1, §3.2) and `CHAPTER1_THE_FIRST_DUEL.md`. "Sovereign of Shadows" is in the game, and in the bible's
own chapter table. **Proposal: keep "Sovereign of Shadows"**, who leads the Order of Shadows, and keep "Eclipse" for the sanctum and the
attack. Only documents change. Chapters 1 to 3 say just "Sovereign", so players see no difference before Chapter 10.

## 4. Two messengers

The Order's "Shadow Messenger" speaks in the prologue and after Chapters 1 to 3 (`StoryScene.ts:44`, `EncounterScene.ts:49`). The stones have a
different messenger. With the answer to question 1, that second messenger **is the Sovereign**, so the shared word would mislead.
**Proposal:** call the Order's one **the Grey Herald**. That is two labels and one test (`tests/browser/chapter1.mjs`).

## 5. The stranger: "he" or "they"?

"He" in the prologue: Kai at `chapter1.ts:89` and `:128`, the narrator at `:105`, two hints in the duel at `:185-186`. "They" from Chapter 1 on.
**Proposal: "they" throughout**, which also keeps the secret until the mask comes off. Five lines, in the prologue only:
"They read every punch…", "Kai follows them up the old road…", "I never told them my name.", "They just stand there…", "They know what I am going to do."

## 6. The Iron Judge: "he" or "they"?

"He" to Devika, the clerk and Kai (`people.ts`). "They" once, to Colette (`regions1.ts:335`). **Proposal: "he"**, by changing that one line:
"A man who calls himself a judge measured my kick with a ruler. He wrote down…"

## Also noticed

- **Twenty-seven, twice.** Before Chapter 1 Devran says "there are twenty-seven more" (thirty less the three arts under the shrine). After three
  masters Kai says "twenty-seven to go" (thirty less three seals). Both sums are right, but it sounds as if nothing happened. Proposal: Devran says "There are thirty masters out there."
- **The fragment under the shrine** is "a fragment of a seal". Nobody ever says of which seal, or what became of it.
- **The Archivist does not falsify history.** In Ren's story the Archivist hands out the truth and takes no side. The one who cut the face off
  the wall is the Regent. If you want an Archivist who alters records, that is a new trait for an existing character.
- **The Regent is not mentioned before Chapter 6.** The change in question 2 gives one line a reason to appear earlier.

## What approving everything would cost

Fourteen lines of dialogue, two labels, one test and some documents. No quest, save or server change. In Chapters 1 to 3 a player would notice
only questions 4, 5 and 6, and Devran's "twenty-seven".
