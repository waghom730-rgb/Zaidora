// The things that can be examined in Aethera, drawn in code like the carved stones of the road.
import Phaser from 'phaser';
import { DEPTH, GROUND_Y } from '../config';
import type { Thing } from './aetheraPeople';

const STONE = { dark: 0x4d5263, light: 0x7c8398, line: 0x343849 };
const WOOD = { dark: 0x5c3f28, light: 0x8a6440, line: 0x382414 };
const BRASS = { dark: 0x7a5c24, light: 0xc89a48, line: 0x4a3614 };

/** Stands it on the ground, with a glow that shows it can be looked at. */
export function paintThing(scene: Phaser.Scene, thing: Thing, whole = false): void {
  // The monument at the gate stands again once its pieces are found.
  const t = whole ? { ...thing, kind: 'stone' as const } : thing;
  const g = scene.add.graphics().setDepth(DEPTH.shadow + 0.5);
  const y = GROUND_Y - 34;
  const color = parseInt(t.color.slice(1), 16);
  const shape = (fill: number, pts: ReadonlyArray<readonly [number, number]>): void => void g.fillStyle(fill, 1).fillPoints(pts.map(([px, py]) => new Phaser.Math.Vector2(t.x + px, y + py)), true);
  let glowY = y - 52;
  if (t.kind !== 'door' && t.kind !== 'mark') g.fillStyle(0x000000, 0.3).fillEllipse(t.x, y + 2, 96, 16);
  switch (t.kind) {
    case 'stone':
      shape(STONE.dark, [[-34, 0], [-30, -92], [-10, -118], [16, -112], [32, -84], [36, 0]]);
      shape(STONE.light, [[-34, 0], [-30, -92], [-10, -118], [6, -114], [12, -82], [8, 0]]);
      g.lineStyle(2.5, color, 0.8);
      for (let i = 0; i < 6; i++) g.lineBetween(t.x - 21, y - 88 + i * 14, t.x + (i % 2 ? 0 : 5), y - 89 + i * 14);
      glowY = y - 66;
      break;
    case 'broken':
      shape(STONE.dark, [[-46, 0], [-42, -46], [-20, -60], [-6, -38], [12, -70], [34, -52], [44, 0]]);
      shape(STONE.light, [[-46, 0], [-42, -46], [-20, -60], [-12, -30], [-6, 0]]);
      g.lineStyle(2, STONE.line, 0.9).lineBetween(t.x + 12, y - 50, t.x + 18, y - 8).lineBetween(t.x - 34, y - 34, t.x - 14, y - 38);
      glowY = y - 34;
      break;
    case 'bell':
      g.fillStyle(WOOD.dark, 1).fillRect(t.x - 74, y - 190, 12, 190).fillRect(t.x + 62, y - 190, 12, 190).fillRect(t.x - 88, y - 200, 176, 16);
      shape(BRASS.dark, [[-46, -52], [-38, -128], [-18, -160], [18, -160], [38, -128], [46, -52]]);
      shape(BRASS.light, [[-46, -52], [-38, -128], [-18, -160], [-4, -160], [-10, -52]]);
      g.lineStyle(4, BRASS.line, 0.8).lineBetween(t.x - 42, y - 78, t.x + 42, y - 78).lineBetween(t.x, y - 184, t.x, y - 160);
      glowY = y - 104;
      break;
    case 'shelf':
      g.fillStyle(WOOD.dark, 1).fillRect(t.x - 46, y - 128, 92, 128);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) g.fillStyle([0xd8c8a0, 0xa84c4c, 0x5c7c94, 0xe8e0cc][(i * 3 + r) % 4], 1).fillRect(t.x - 38 + i * 11, y - 118 + r * 40 + (i % 3) * 3, 9, 32 - (i % 3) * 3);
      g.fillStyle(WOOD.light, 1);
      for (let r = 0; r < 3; r++) g.fillRect(t.x - 46, y - 86 + r * 40, 92, 5);
      glowY = y - 70;
      break;
    case 'device':
      shape(STONE.dark, [[-30, 0], [-24, -58], [24, -58], [30, 0]]);
      shape(STONE.light, [[-30, 0], [-24, -58], [-2, -58], [-4, 0]]);
      g.fillStyle(BRASS.dark, 1).fillCircle(t.x, y - 74, 25).fillStyle(BRASS.light, 1).fillCircle(t.x - 3, y - 77, 19).fillStyle(color, 0.9).fillCircle(t.x, y - 74, 9);
      glowY = y - 74;
      break;
    case 'post':
      g.fillStyle(WOOD.dark, 1).fillRect(t.x - 11, y - 138, 22, 138).fillStyle(WOOD.light, 1).fillRect(t.x - 11, y - 138, 9, 138);
      g.fillStyle(WOOD.dark, 1).fillRect(t.x - 34, y - 108, 68, 9).fillRect(t.x - 28, y - 72, 56, 9);
      g.lineStyle(2, WOOD.line, 0.8);
      for (let i = 0; i < 12; i++) g.lineBetween(t.x - 8, y - 132 + i * 10, t.x + 8, y - 130 + i * 10);
      glowY = y - 84;
      break;
    case 'flower':
      shape(STONE.dark, [[-52, 0], [-52, -26], [-32, -26], [-32, -86], [0, -110], [32, -86], [32, -26], [52, -26], [52, 0]]);
      g.fillStyle(0x1a1626, 1).fillRect(t.x - 20, y - 78, 40, 50).fillStyle(0xffc86a, 0.95).fillCircle(t.x - 8, y - 38, 5).fillCircle(t.x + 9, y - 36, 5);
      for (let i = 0; i < 7; i++) g.fillStyle([0xf4a8c4, 0xffe08a, 0xffffff][i % 3], 1).fillCircle(t.x - 44 + i * 14.5, y - 30 - (i % 2) * 4, 5);
      glowY = y - 60;
      break;
    case 'sash':
      shape(STONE.dark, [[-34, 0], [-28, -42], [28, -42], [34, 0]]);
      shape(color, [[-24, -42], [-20, -56], [22, -56], [26, -42]]);
      g.lineStyle(2, 0x256458, 1).lineBetween(t.x - 22, y - 49, t.x + 24, y - 49);
      glowY = y - 50;
      break;
    case 'mark':
      g.lineStyle(4, color, 0.85).strokeCircle(t.x, y - 96, 13);
      for (let i = 0; i < 6; i++) g.lineBetween(t.x + Math.cos(i * 1.05) * 18, y - 96 + Math.sin(i * 1.05) * 18, t.x + Math.cos(i * 1.05) * 25, y - 96 + Math.sin(i * 1.05) * 25);
      glowY = y - 96;
      break;
    case 'door':
      g.fillStyle(0x06040c, 0.75).fillEllipse(t.x, y - 74, 74, 150).lineStyle(4, color, 0.5).strokeEllipse(t.x, y - 74, 74, 150);
      glowY = y - 74;
  }
  const glow = scene.add.image(t.x, glowY, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(2.1).setDepth(DEPTH.shadow + 0.6).setAlpha(0.45);
  scene.tweens.add({ targets: glow, alpha: 0.15, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
}
