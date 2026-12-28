# Playing on a phone

**Date:** 2026-12-28 · **Branch:** `feature/phone`, on top of `feature/ultimate` (`0669b76`)

**Status:** built and tested in simulated phones on this Mac. No real phone has run it yet.

## How to open it

- **Same Wi-Fi:** run `npm start` on the computer. It prints an address for the phone, like `http://192.168.1.3:8787`.
- **Anywhere:** put it online first ([DEPLOY.md](DEPLOY.md)).

Hold the phone sideways. For full screen, use the FULL SCREEN button on Android. On an iPhone, use Share → Add to Home Screen.

## Controls

| Where | What |
|---|---|
| Left thumb | A stick that appears under the thumb: walk, jump, crouch. Two flicks dash |
| P, K, HP, HK | Light punch, light kick, heavy punch, heavy kick |
| GUARD | Hold to block, tap as a hit lands to parry |
| SP, ULT | Special and ultimate. Dim until there is enough energy |
| DASH, THROW | As on the keyboard |
| KARATE, CAPOEIRA, KALARI | That style, in the Style Lab and the story duel. The one in use is filled |

Menus work by tapping. Button size is under CONTROLS. ULT and the style buttons only appear for fighters who have them.

## How it behaves

- Turning the phone upright, or leaving the game, pauses the fight.
- Whatever was used last decides what is shown: a real key or a controller hides the buttons, a touch brings them back.
- Help texts and combo lists use the button names while playing by touch.

## How it is put together

- `systems/touch.ts` holds the state and has no Phaser or page code. `InputManager` reads it next to the keyboard and controller,
  so fighters never know which one is used.
- `ui/TouchControls.ts` draws it as page elements over the whole screen, so a wide phone uses the bars beside the game.
- A scene offers its own buttons through `touchKeys()`. They press the keys the scene already listens to.

## Not checked

A real iPhone or Android phone: speed, sound, thumb comfort, the notch. Opening the game with `?perf` measures speed on a phone too.
