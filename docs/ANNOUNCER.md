# The announcer

Twelve short lines in `public/audio/announcer/`, called by `src/systems/announcer.ts` from `FightScene` and `OnlineFightScene`.

| File | Said | When |
| --- | --- | --- |
| round1, round2, round3 | "Round one / two / three" | the round's number is shown |
| finalRound | "Final round" | both sides need one more |
| fight | "Fight!" | FIGHT! |
| ko, doubleKo | "K.O.!", "Double K.O.!" | the last blow |
| timeUp | "Time is up!" | the clock runs out |
| youWin, youLose, perfect, draw | "You win!", "You lose.", "Perfect!", "Draw game" | the round is decided |

- **Voice:** made on the owner's own computer with Mithi v2 Flash (Apache-2.0, commercial use allowed), voice `anirban`. No real person or known announcer was imitated, and nothing was taken from another game.
- **Treatment:** lowered, doubled, with a quiet octave underneath, evened out, driven and given a short hall, with our own script.
- **Check:** a speech recogniser was given every finished line and understood the words. The owner still has to say whether they like it.
- **Timing:** a line never holds up the fight. The fight does not know whether it was heard.
- **For the merge with `feature/sound-aethera`:** that branch brings `audio.say` and `audio.loadLines`; `announcer.ts` uses them as soon as they are there. Delete the marked plain player then, add these files to "Recorded lines" in `AUDIO_SOURCES.md`, and correct the sentence in `AUDIO_SYSTEM.md` that says there is no announcer voice.
