// The frame-by-frame sheets of the energy effects, drawn by tools/vfx/draw.mjs into public/vfx. Sizes and counts must match.
import type Phaser from 'phaser';
import type { MoveData } from '../combat/moves';

export interface Sheet {
  w: number;
  h: number;
  frames: number;
  /** Where in the frame the effect is centred, from the left (0 to 1). It is always halfway down. */
  cx: number;
  /** A flying one: this many frames go round, and the rest show it falling apart. */
  loop?: number;
}

const flying = (w: number, h: number, frames: number, cx: number): Sheet => ({ w, h, frames, cx, loop: 8 });
const burst = (size: number, frames: number): Sheet => ({ w: size, h: size, frames, cx: 0.5 });
const launch: Sheet = { w: 192, h: 192, frames: 7, cx: 0.33 };
const gather: Sheet = { w: 128, h: 128, frames: 8, cx: 0.5 };

export const SHEETS = {
  'pulse-kaen': flying(224, 128, 13, 0.74),
  'wave-kai': flying(320, 192, 14, 0.7),
  'moon-mira': flying(176, 128, 13, 0.66),
  'disc-ren': flying(176, 128, 13, 0.66),
  'gather-kaen': gather, 'gather-kai': gather, 'gather-mira': gather, 'gather-ren': gather,
  'launch-kaen': launch, 'launch-kai': launch, 'launch-mira': launch, 'launch-ren': launch,
  'blaze-kaen': burst(288, 12),
  'blaze-kai': burst(288, 12),
  'bloom-mira': burst(256, 11),
  'gust-ren': burst(256, 11),
  'wall-guard': burst(224, 9),
  'seam-gold': burst(288, 11),
} satisfies Record<string, Sheet>;
export type SheetId = keyof typeof SHEETS;

/** How hard something lands. */
export type Impact = 'small' | 'light' | 'medium' | 'heavy' | 'ultimate';
/** Size and length of each. A heavy one is followed by a second, turned burst; an ultimate one by two. */
export const IMPACTS: Record<Impact, { scale: number; ms: number; after: readonly number[] }> = {
  small: { scale: 0.42, ms: 190, after: [] },
  light: { scale: 0.62, ms: 260, after: [] },
  medium: { scale: 0.85, ms: 300, after: [] },
  heavy: { scale: 1.08, ms: 380, after: [70] },
  ultimate: { scale: 1.65, ms: 540, after: [90, 190] },
};

export interface ShotLook {
  fly: SheetId;
  gather: SheetId;
  launch: SheetId;
  burst: SheetId;
  impact: Impact;
  /** The soft light round it. */
  glow: number;
  scale: number;
  /** Where the energy gathers, from the feet, for someone facing right. */
  hand: readonly [number, number];
}
/** What every energy projectile looks like, from the hand to the last spark. Pictures only: speeds, sizes and damage are in the move. */
export const SHOTS: Partial<Record<MoveData['id'], ShotLook>> = {
  fireball: { fly: 'pulse-kaen', gather: 'gather-kaen', launch: 'launch-kaen', burst: 'blaze-kaen', impact: 'medium', glow: 0xff7a1e, scale: 0.92, hand: [-32, -112] },
  crimsonWave: { fly: 'wave-kai', gather: 'gather-kai', launch: 'launch-kai', burst: 'blaze-kai', impact: 'heavy', glow: 0xff3a1e, scale: 1, hand: [-34, -92] },
  crescentPulse: { fly: 'moon-mira', gather: 'gather-mira', launch: 'launch-mira', burst: 'bloom-mira', impact: 'light', glow: 0x8a45e0, scale: 0.95, hand: [44, -112] },
  windDisc: { fly: 'disc-ren', gather: 'gather-ren', launch: 'launch-ren', burst: 'gust-ren', impact: 'light', glow: 0x14a9ac, scale: 1, hand: [-22, -100] },
};

/** The burst of each hero's energy, for what they land with their own body. */
export const HERO_BURST = { kai: 'blaze-kai', mira: 'bloom-mira', ren: 'gust-ren' } as const satisfies Record<string, SheetId>;

export const sheetKey = (id: SheetId): string => `vfx-${id}`;

/** Call from a scene's preload. A sheet that can't be fetched is simply not shown: the fight goes on without it. */
export function loadSheets(scene: Phaser.Scene): void {
  for (const [id, s] of Object.entries(SHEETS)) scene.load.spritesheet(sheetKey(id as SheetId), `vfx/${id}.png`, { frameWidth: s.w, frameHeight: s.h });
}
