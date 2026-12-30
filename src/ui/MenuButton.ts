import type Phaser from 'phaser';
import { audio } from '../systems/AudioManager';
import { bake } from './bake';
import { tapZone } from './tapZone';
import { textStyle } from './textStyles';

export type MenuIcon = 'ladder' | 'versus' | 'training' | 'lab' | 'dojo' | 'journey';
export interface ButtonLook {
  w: number;
  h: number;
  /** The colour of its edge and icon. */
  color: number;
  icon?: MenuIcon;
  /** The one big gold button. */
  main?: boolean;
  size: number;
}

type G = Phaser.GameObjects.Graphics;
/** Small signs, about 44 across, drawn round their middle. */
const ICONS: Record<MenuIcon, (g: G) => void> = {
  // Steps going up.
  ladder: (g) => [0, 1, 2, 3].forEach((i) => g.fillRect(-20 + i * 10.5, 18 - (i + 1) * 9, 8.5, (i + 1) * 9)),
  // Two blows meeting.
  versus: (g) => {
    g.lineBetween(-18, -16, 18, 16);
    g.lineBetween(-18, 16, 18, -16);
    for (const [x, y] of [[-18, -16], [18, 16], [-18, 16], [18, -16]]) g.fillCircle(x, y, 5);
  },
  // A target.
  training: (g) => {
    g.strokeCircle(0, 0, 19);
    g.strokeCircle(0, 0, 11);
    g.fillCircle(0, 0, 4);
  },
  // Three styles overlapping.
  lab: (g) => [-90, 30, 150].forEach((d) => g.strokeCircle(Math.cos((d * Math.PI) / 180) * 9, Math.sin((d * Math.PI) / 180) * 9 + 1, 11)),
  // A dojo's roof and door.
  dojo: (g) => {
    g.fillTriangle(-23, -4, 23, -4, 0, -20);
    g.strokeRect(-16, -4, 32, 22);
    g.fillRect(-5, 4, 10, 14);
  },
  // A road to a flag.
  journey: (g) => {
    g.lineBetween(2, 18, 2, -19);
    g.fillTriangle(2, -20, 21, -12, 2, -4);
    g.strokeEllipse(2, 17, 34, 8);
  },
};

/** A button for thumbs on the main screen: a title, a smaller second line, and it sinks under the finger. */
export class MenuButton {
  readonly title: Phaser.GameObjects.Text;
  private readonly detail: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, private readonly y: number, private readonly look: ButtonLook, depth: number, onTap: () => void) {
    const { w, h, color, icon, main } = look, r = main ? 26 : 20;
    const [bw, bh] = [w + 16, h + 28], key = `menu-button-${main ? 'main' : (icon ?? 'plain')}`;
    const shadow = scene.add.image(x, y, bake(scene, `${key}-shadow`, bw, bh, (g) => g.fillStyle(0x05020c, 0.55).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, r)));
    shadow.setDisplaySize(bw, bh).setDepth(depth);
    const face = scene.add.image(x, y, bake(scene, key, bw, bh, (g) => {
      if (main) {
        g.fillStyle(0xe8641e, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
        g.fillStyle(0xffa92e, 1).fillRoundedRect(-w / 2, -h / 2, w, h - 8, r);
        g.fillStyle(0xffd658, 1).fillRoundedRect(-w / 2 + 5, -h / 2 + 5, w - 10, h * 0.46, r - 5);
      } else {
        g.fillStyle(0x1c1034, 0.93).fillRoundedRect(-w / 2, -h / 2, w, h, r);
        g.fillStyle(0xffffff, 0.07).fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h * 0.44, r - 4);
      }
      g.lineStyle(main ? 4 : 3, main ? 0xfff3c0 : color, main ? 1 : 0.85).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
      if (!icon) return;
      g.translateCanvas(-w / 2 + 46, 0);
      g.fillStyle(color, 0.2).fillCircle(0, 0, 32);
      g.lineStyle(4.5, color, 1).fillStyle(color, 1);
      ICONS[icon](g);
    })).setDisplaySize(bw, bh).setDepth(depth);
    const left = icon ? x - w / 2 + 88 : x, ox = icon ? 0 : 0.5;
    this.title = scene.add.text(left, y, '', textStyle(look.size, main ? '#2a1030' : '#ffffff', main ? { stroke: '#ffe9a8', strokeRatio: 0.06 } : { strokeRatio: 0.16 })).setOrigin(ox, 0.5).setDepth(depth);
    if (main) this.title.setShadow(0, 0, '#000000', 0, false, false);
    this.detail = scene.add.text(left, y, '', textStyle(Math.max(20, Math.round(look.size * 0.66)), main ? '#5a1f10' : '#ffd9a0', { italic: false, strokeRatio: main ? 0.01 : 0.2, stroke: main ? '#ffc040' : undefined })).setOrigin(ox, 0.5).setDepth(depth);
    if (main) this.detail.setShadow(0, 0, '#000000', 0, false, false);
    this.parts.push(face, this.title, this.detail);

    const zone = tapZone(scene, x, y, w, h, () => {
      this.press(false);
      onTap();
    });
    zone.on('pointerdown', () => {
      audio.unlock();
      this.press(true);
    });
    zone.on('pointerout', () => this.press(false));
  }

  private readonly parts: Array<Phaser.GameObjects.Image | Phaser.GameObjects.Text> = [];
  private down = false;

  private press(down: boolean): void {
    if (down === this.down) return;
    this.down = down;
    for (const p of this.parts) p.setY(p.y + (down ? 5 : -5)).setAlpha(down ? 0.82 : 1);
  }

  setLabel(title: string, detail = ''): void {
    this.title.setText(title);
    this.detail.setText(detail).setVisible(!!detail);
    const gap = this.look.h * 0.2, sunk = this.down ? 5 : 0;
    this.title.setY(this.y + sunk - (detail ? gap * 0.8 : 0));
    this.detail.setY(this.y + sunk + gap * 1.15);
    // Long names shrink rather than run over the edge.
    const room = this.look.w - (this.look.icon ? 100 : 20);
    for (const t of [this.title, this.detail]) t.setScale(1).setScale(Math.min(1, room / t.width));
  }
}
