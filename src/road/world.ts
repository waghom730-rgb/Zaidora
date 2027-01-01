// What comes back to Aethera, and when. Each thing stands on the ground in front of the painted place, so it does not
// matter how that place is painted. People who come back are in aetheraPeople.ts (`when`). The words are proposals.
import type Phaser from 'phaser';
import { ECHOES, beaten, type SaveData } from '../../shared/progression.js';
import { DEPTH, GAME_WIDTH, GROUND_Y } from '../config';
import { reducedEffects } from '../systems/effectsSetting';

type G = Phaser.GameObjects.Graphics;
const pt = (x: number, y: number): Phaser.Math.Vector2 => ({ x, y }) as Phaser.Math.Vector2;
export interface Change {
  id: string;
  /** The place it is in, by id (see grounds.ts). */
  at: string;
  when(save: SaveData): boolean;
  /** Said once, the first time the player walks anywhere in Aethera afterwards. */
  news: string;
  /** Where it stands; missing for something in the air. */
  x?: number;
  paint(g: G, glow: (x: number, y: number, color: number, size: number) => void): void;
}

export const storyDone = (s: SaveData): boolean => (s.quests[ECHOES.id] ?? 0) >= ECHOES.steps.length;
/** Where things behind the people stand: a little further back than the people do. */
const BACK = GROUND_Y - 62;

function lanterns(g: G, glow: (x: number, y: number, color: number, size: number) => void, y: number, dip: number, colors: readonly number[]): void {
  const at = (t: number): [number, number] => [t * GAME_WIDTH, y + dip * Math.sin(t * Math.PI * 3) ** 2];
  g.lineStyle(2, 0x2a2030, 0.9).beginPath();
  for (let i = 0; i <= 60; i++) {
    const [x, h] = at(i / 60);
    if (i) g.lineTo(x, h);
    else g.moveTo(x, h);
  }
  g.strokePath();
  for (let i = 0; i < 9; i++) {
    const [x, h] = at((i + 0.5) / 9);
    const color = colors[i % colors.length];
    g.fillStyle(0x2a2030, 1).fillRect(x - 7, h + 4, 14, 4);
    g.fillStyle(color, 1).fillEllipse(x, h + 21, 26, 30);
    g.fillStyle(0xffffff, 0.45).fillEllipse(x - 4, h + 17, 9, 16);
    glow(x, h + 21, color, 1.5);
  }
}

export const CHANGES: readonly Change[] = [
  {
    id: 'mural', at: 'market', when: (s) => beaten(s, 'amara'), x: 760, news: 'In the Echo Market, somebody has begun to paint',
    paint: (g) => {
      // A cloth between two poles, with the lesson of the courtyard on it.
      g.fillStyle(0x000000, 0.3).fillEllipse(760, BACK + 3, 190, 14);
      g.fillStyle(0x5c3f28, 1).fillRect(672, BACK - 214, 9, 214).fillRect(839, BACK - 214, 9, 214);
      g.fillStyle(0xe8dcc0, 1).fillRect(680, BACK - 206, 160, 132);
      g.fillStyle(0xcbb990, 1).fillRect(680, BACK - 84, 160, 10);
      g.lineStyle(5, 0xa8483c, 1);
      const woman = (x: number, lean: number, arm: number, leg: number): void => {
        const y = BACK - 100;
        g.fillStyle(0xa8483c, 1).fillCircle(x + lean, y - 74, 8);
        g.lineBetween(x + lean, y - 66, x, y - 34).lineBetween(x + lean * 0.8, y - 58, x + arm, y - 62).lineBetween(x, y - 34, x - 12, y - 6).lineBetween(x, y - 34, x + leg, y - (leg > 20 ? 40 : 6));
      };
      woman(706, 4, 26, 10);
      woman(758, -8, 14, 30);
      woman(808, 0, 18, 14);
      // The smaller one beside her is only outlined: nobody knows yet what the pupil looked like.
      g.lineStyle(2, 0x3c7464, 0.9).strokeCircle(830, BACK - 146, 5).lineBetween(830, BACK - 140, 830, BACK - 120).lineBetween(830, BACK - 120, 826, BACK - 106).lineBetween(830, BACK - 120, 835, BACK - 106);
      g.fillStyle(0xa8483c, 1).fillEllipse(866, BACK - 3, 20, 10).fillStyle(0x3c7464, 1).fillEllipse(888, BACK, 16, 8);
    },
  },
  {
    id: 'lamps', at: 'kiran', when: (s) => beaten(s, 'kiran'), news: 'There is light in the Fallen District again',
    paint: (g, glow) => lanterns(g, glow, 214, 26, [0xffb45a, 0xffd98a]),
  },
  {
    id: 'cloth', at: 'paths', when: (s) => beaten(s, 'suriya'), x: 475, news: 'At the Three Paths, Nessa has started a new row',
    paint: (g, glow) => {
      // Nine years of the same grey row, and then a day that was different.
      g.fillStyle(0x000000, 0.3).fillEllipse(475, BACK + 3, 130, 12);
      g.fillStyle(0x5c3f28, 1).fillRect(418, BACK - 196, 9, 196).fillRect(523, BACK - 196, 9, 196).fillRect(410, BACK - 200, 130, 9);
      for (let i = 0; i < 9; i++) g.fillStyle(i % 2 ? 0x8c8a92 : 0x7c7a84, 1).fillRect(430, BACK - 52 - i * 9, 90, 8);
      const bright = [0x6c9c54, 0xe8c878, 0x3c7464, 0xa84c5c, 0xcfe08a];
      bright.forEach((color, i) => g.fillStyle(color, 1).fillRect(430, BACK - 133 - i * 10, 90, 9));
      g.lineStyle(1.5, 0xe0d4b8, 0.8);
      for (let i = 0; i < 12; i++) g.lineBetween(434 + i * 7.5, BACK - 191, 434 + i * 7.5, BACK - 174).lineBetween(434 + i * 7.5, BACK - 44, 434 + i * 7.5, BACK - 34);
      glow(475, BACK - 154, 0xcfe08a, 1.6);
    },
  },
  {
    id: 'feast', at: 'market', when: storyDone, news: 'All over Aethera, people are calling each other by name',
    paint: (g, glow) => lanterns(g, glow, 176, 34, [0xff8a6a, 0xffd98a, 0x9ff0e0, 0xf4a8c4]),
  },
  {
    id: 'flag', at: 'gate', when: storyDone, x: 1200, news: '',
    paint: (g) => {
      g.fillStyle(0x4d5263, 1).fillRect(1196, BACK - 300, 8, 300).fillStyle(0xc89a48, 1).fillCircle(1200, BACK - 304, 8);
      g.fillStyle(0x3c7464, 1).fillPoints([[0, 0], [-96, 14], [-80, 34], [-98, 58], [0, 62]].map(([a, b]) => pt(1196 + a, BACK - 294 + b)), true);
      g.lineStyle(4, 0x9ff0e0, 1).strokeCircle(1158, BACK - 262, 12).strokeCircle(1158, BACK - 262, 4);
    },
  },
];
export const changesOf = (save: SaveData): Change[] => CHANGES.filter((c) => c.when(save));

/** Draws what has come back to this place. */
export function paintChanges(scene: Phaser.Scene, at: string, save: SaveData): void {
  for (const c of changesOf(save).filter((x) => x.at === at)) {
    const g = scene.add.graphics().setDepth(DEPTH.petals - 1);
    c.paint(g, (x, y, color, size) => {
      const light = scene.add.image(x, y, 'glow').setTint(color).setBlendMode('ADD').setScale(size).setDepth(DEPTH.petals - 0.9).setAlpha(0.5);
      if (!reducedEffects()) scene.tweens.add({ targets: light, alpha: 0.32, duration: 1300 + (x % 700), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }
}

/** What had come back when the game was opened is not news. */
let known: Set<string> | null = null;
/** Something that came back since the player last walked here, in one line; each is told once. */
export function news(save: SaveData): string {
  const now = changesOf(save);
  const fresh = known ? now.filter((c) => !known!.has(c.id)) : [];
  known = new Set([...(known ?? []), ...now.map((c) => c.id)]);
  return fresh.find((c) => c.news)?.news ?? '';
}
export const forgetNews = (): void => void (known = null);
