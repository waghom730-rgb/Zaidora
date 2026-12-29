# Energy effects

The heroes' shots, bursts, guards and clashes are drawn frame by frame, in flat bands of colour from a dark rim to a white core.
The rules of the fight (speed, size, damage, cooldowns, freeze) are unchanged; only what is seen and heard is new.

**The drawings are made by a program**, `tools/vfx/draw.mjs`, not by an artist's hand. They are real sprite sheets, so an artist's sheet
of the same size can replace any of them without a change to the code.

| Shot | Charge | Flight (loop + falling apart) | Lands as | Weight |
|---|---|---|---|---|
| Fireball (Kaen) | `gather-kaen` | `pulse-kaen` 8 + 5: core, two turning rings, flame tail | `blaze-kaen` | medium |
| Crimson Dragon Wave (Kai) | `gather-kai` | `wave-kai` 8 + 6, with the inked dragon's head drawn on it | `blaze-kai`, a second burst, dust and a floor ring | heavy |
| Crescent Pulse (Mira) | `gather-mira` | `moon-mira` 8 + 5: moon, ribbons, petals | `bloom-mira` | light |
| Wind Disc (Ren) | `gather-ren` | `disc-ren` 8 + 5: turning blades, air drawn out behind | `gust-ren` | light |

- **A guard** shows a blue wall (`wall-guard`) and none of the shot's own burst. **A parry** launches the shot back. **A clash** tears open a gold seam (`seam-gold`).
- The heroes' other abilities and the last hit of every ultimate, Dragon Tempest's too, use the same bursts, from `small` (one of many hits) to `ultimate`.
- Mira's light is now royal purple, ivory and gold, and Ren's pale tone is silver, as the owner asked. Flow Blossom's own flower is still pink.

## Timing
Charge: as long as the move's own startup (180 to 430 ms), and it goes out at once if interrupted. Launch 190 ms (heavy 260). Flight: a new drawing every
3 steps, tied to the fight's own steps. Burst 190 to 380 ms (ultimate 540). Falling apart 240 ms.

## How it is built
- `src/effects/vfxSheets.ts`: every sheet, the look of every shot, the sizes of the bursts. `SpriteFx.ts`: 24 pictures made once per match and used again. `ProjectileView.ts`: a shot in flight.
- Redraw with `node tools/vfx/draw.mjs` (8 seconds). 18 sheets, 1.5 MB together, loaded once at the start. If one can't be fetched the fight goes on without it.
- **Reduced effects**: one burst without its white first frames, a weaker glow, half the sparks.
- New sounds, made in code like all the others: `waveImpact`, `moonImpact`, `windImpact`, `shotBlock`, `shotFade`.

## Tests
`tests/vfx.test.ts`; `node tests/browser/run.mjs vfx`. Pictures from the game: `docs/vfx/`.

## Not built
Spiral Nova, Burst Wave, a beam and a ground wave are not in the game: no fighter has such an ability, and adding one would change the rules and duplicate
what is there. A new one needs a line in `SHOTS` and a sheet.
