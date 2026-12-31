import type { FloorKind } from '../systems/audio/sfx';
import Phaser from 'phaser';
import { PAINTED_PLACES, WAITING_PLACES } from './painted';
import { newArtOn } from '../render/pilotSprites';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { paintDojo } from './dojo';
import { paintRuins } from './ruins';
import { ARENAS, paintKalari, paintRoda, type ArenaId } from './arenas';
import { PLACES, paintPlace } from '../road/places';

/** An arena, or one of the road's places (`road:` and its fighter's id). */
export type StageId = ArenaId | `road:${string}`;
const roadPlace = (id: StageId) => (id.startsWith('road:') ? PLACES[id.slice(5)] : undefined);

const arenaKey = (id: StageId): string => `arena-${id}`;
/** Painted above screen resolution so it stays sharp under the fight camera's zoom. */
const ARENA_RES = 1.5;

/** Deterministic PRNG so the painted background is identical every run. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const artKey = (id: StageId): string => `place-${id}`;
const isPainted = (id: StageId): boolean => PAINTED_PLACES.includes(id) || (WAITING_PLACES.includes(id) && newArtOn());

/** Call from a scene's preload with the arenas it will show, so their painted pictures are there from the first moment. */
/** What the fighters stand on there. */
export const floorOf = (id: StageId): FloorKind => roadPlace(id)?.floor.kind ?? ({ dojo: 'boards', kalari: 'sand', roda: 'stone', ruins: 'stone' } as const)[id as ArenaId];

export function loadArenas(scene: Phaser.Scene, ...ids: StageId[]): void {
  for (const id of ids) if (isPainted(id) && !scene.textures.exists(artKey(id))) scene.load.image(artKey(id), `art/places/${id.replace(':', '_')}.webp`);
}

/** A background filling the screen. A painted picture that isn't loaded yet takes over from the code-painted one as soon as it is. */
export function arenaImage(scene: Phaser.Scene, id: StageId): Phaser.GameObjects.Image {
  createArenaTexture(scene, id);
  const art = artKey(id), ready = scene.textures.exists(art);
  const image = scene.add.image(0, 0, ready ? art : arenaKey(id)).setOrigin(0).setDisplaySize(GAME_WIDTH, GAME_HEIGHT).setDepth(DEPTH.bg);
  if (!ready && isPainted(id)) {
    loadArenas(scene, id);
    scene.load.once(`filecomplete-image-${art}`, () => image.active && image.setTexture(art).setDisplaySize(GAME_WIDTH, GAME_HEIGHT));
    scene.load.start();
  }
  return image;
}

/** Paints a stage background into a canvas texture, the first time that arena is needed. */
export function createArenaTexture(scene: Phaser.Scene, id: StageId = 'dojo'): void {
  if (scene.textures.exists(arenaKey(id)) || scene.textures.exists(artKey(id))) return;
  const place = roadPlace(id);
  const tex = scene.textures.createCanvas(arenaKey(id), GAME_WIDTH * ARENA_RES, GAME_HEIGHT * ARENA_RES);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.scale(ARENA_RES, ARENA_RES);
  if (place) paintPlace(ctx, place, seeded([...id].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7)));
  else if (id === 'kalari') paintKalari(ctx, seeded(21));
  else if (id === 'roda') paintRoda(ctx, seeded(33));
  else if (id === 'ruins') paintRuins(ctx, seeded(58));
  else paintDojo(ctx, seeded(7));
  tex.refresh();
}

/** Takes the road's places out of memory again, except the one still in use: thirty-seven of them would be too many to keep. */
export function forgetPlaces(scene: Phaser.Scene, keep?: StageId): void {
  for (const key of scene.textures.getTextureKeys()) {
    if ((key.startsWith('arena-road:') && key !== (keep && arenaKey(keep))) || (key.startsWith('place-road:') && key !== (keep && artKey(keep)))) scene.textures.remove(key);
  }
}

/** Small generated textures used by particles and glows. */
export function createFxTextures(scene: Phaser.Scene): void {
  const canvas = (key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h);
    if (!t) return;
    paint(t.getContext());
    t.refresh();
  };

  canvas('glow', 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(255, 255, 255, 0.6)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });

  canvas('petal', 14, 9, (c) => {
    c.fillStyle = '#ffb7d0';
    c.beginPath();
    c.ellipse(7, 4.5, 6.5, 4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff8fb6';
    c.beginPath();
    c.ellipse(9, 4.5, 3, 2, 0, 0, Math.PI * 2);
    c.fill();
  });

  canvas('dust', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(235, 215, 195, 0.9)');
    g.addColorStop(1, 'rgba(235, 215, 195, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
  });
}

/** Adds a stage background, its flickering lights and what drifts on its air to a scene. */
export class Arena {
  private readonly parts: Phaser.GameObjects.GameObject[] = [];

  constructor(scene: Phaser.Scene, layer?: Phaser.GameObjects.Layer, id: StageId = 'dojo') {
    const def = roadPlace(id) ?? ARENAS[id as ArenaId];
    createArenaTexture(scene, id);
    const track = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.parts.push(o);
      layer?.add(o);
      return o;
    };
    track(arenaImage(scene, id));

    for (const [x, y, tint, scale] of def.glows) {
      const glow = track(scene.add.image(x, y, 'glow'))
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(scale)
        .setAlpha(0.55)
        .setDepth(DEPTH.bg);
      scene.tweens.add({
        targets: glow,
        alpha: 0.35,
        duration: 700 + Math.random() * 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    if (def.air !== 'petals') {
      // Dawn motes hang and rise; the harbour breeze carries specks across.
      const breeze = def.air === 'breeze';
      track(
        scene.add.particles(0, 0, 'dust', {
          x: { min: -60, max: GAME_WIDTH + 60 },
          y: { min: 200, max: 560 },
          lifespan: 7000,
          speedX: breeze ? { min: 25, max: 60 } : { min: -8, max: 8 },
          speedY: breeze ? { min: -6, max: 6 } : { min: -16, max: -5 },
          scale: { min: 0.1, max: 0.26 },
          alpha: { values: [0, 0.6, 0] },
          tint: breeze ? 0xfff0d0 : 0xffd98a,
          frequency: 260,
        }),
      )
        .setDepth(DEPTH.petals)
        .fastForward(7000);
      return;
    }
    track(
      scene.add.particles(0, 0, 'petal', {
        x: { min: -100, max: GAME_WIDTH + 250 },
        y: -20,
        lifespan: 14000,
        speedX: { min: -70, max: -25 },
        speedY: { min: 30, max: 70 },
        rotate: { start: 0, end: 540 },
        scale: { min: 0.7, max: 1.3 },
        alpha: { min: 0.6, max: 0.95 },
        frequency: 420,
        quantity: 1,
      }),
    )
      .setDepth(DEPTH.petals)
      .fastForward(10000);
  }

  /** Removes it from its scene (to swap in another arena). */
  destroy(): void {
    for (const o of this.parts) {
      o.scene?.tweens.killTweensOf(o);
      o.destroy();
    }
    this.parts.length = 0;
  }
}
