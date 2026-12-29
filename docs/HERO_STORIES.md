# Mira's and Ren's own stories

**Date:** 2026-12-29 · **Branch:** `feature/hero-stories`, from main `f7eded1`

Five chapters each, played as Mira and as Ren. **Every name, look, place, line and plot turn is a proposal** for the project
owner to change. Nobody here stands for a real person, school or building.

| | Opponent | Place | Rule | When it opens |
|---|---|---|---|---|
| **Mira: The Thirty-First Note** | Devika, the first student | The Rain Courtyard | The Answer | After Chapter 1 |
| | Sonam, the bell founder | The Cloud Foundry | The Ground Strikes | In order |
| | The Tuner, of the Order | The Muffled Hall | Stolen Breath | In order |
| | The Echo, her own reflection | The Still Water | Ward, Changing Style | In order. **Winning opens Flow Blossom** |
| | Kai, as a friend | The Kalari in Bloom | Changing Style, Second Wind | After the Sovereign |
| **Ren: A Song Without an Ending** | Scout Nine, of the Order | The School at Night | Fading | After Chapter 1 |
| | Captain Tala | The Night Ferry | Turning Wind | In order |
| | The Collector | The House of Taken Things | Iron Grip | In order |
| | The Archivist | The White Archive | Already Seen | In order |
| | Master Orin, Ren's teacher | The Camp Below the Pass | Ward, Recovery | After the Ashen Marshal |

## How they fit the road

- The first four chapters end before each of them meets Kai (Ren in region 2, Mira in region 3), so nothing on the road is given away.
- Ren burns the Archive's lists to save nine families, and with them the page about his teacher. That is why he does not
  know on the road that the old man is alive.
- Mira's last chapter fits all three endings: it never says what became of the seals.

## How they work

- `T` on the road's map, or MIRA & REN by touch. The page is `src/scenes/TalesScene.ts`.
- The words and fights are in `src/road/tales.ts`, the places at the end of `src/road/places.ts`. The rules, meetings and
  fights are the road's own ([THE_ROAD.md](THE_ROAD.md)).
- The hero always has 100 health. Kai's road does not make them stronger, and they do not make him stronger.
- Saving: `save.tales`, through the same `POST /api/road/clear`. An older server refuses these chapters, and the game says so;
  Kai's victories are still saved. A first victory pays 40 coins and 60 XP, 10 more of each per chapter, and 160/190 for the last.

## Not done

- Ren has no ultimate of his own, so he fights his story without one.
- The opponents borrow the bodies the game has, as on the road.
- Nobody has played it on a real phone.
