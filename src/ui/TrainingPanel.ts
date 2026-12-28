import type Phaser from 'phaser';
import { DEPTH, GAME_WIDTH } from '../config';
import { DUMMY_LABEL, type DummyMode, type Readout, type TrialTracker } from '../systems/Training';
import { textStyle } from './textStyles';

const Y = 186;
const ROW = 21;

/** Training mode's overlay: the move list with trials ticked off, the last attack's frame data, and the keys. */
export class TrainingPanel {
  private readonly list: Phaser.GameObjects.Container;
  private readonly rows: Array<{ name: Phaser.GameObjects.Text; keys: Phaser.GameObjects.Text }> = [];
  private readonly title: Phaser.GameObjects.Text;
  private readonly readout: Phaser.GameObjects.Text;
  private readonly settings: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private readonly tracker: TrialTracker,
    /** The Style Lab: longer rows of keys, and the readout sits below the style chips. */
    private readonly lab = false,
  ) {
    const W = lab ? 380 : 292;
    const X = GAME_WIDTH - W - 18;
    const small = (x: number, y: number, size: number, color = '#ffffff') =>
      scene.add.text(x, y, '', textStyle(size, color, { italic: false, strokeRatio: 0.25 }));
    const h = 40 + tracker.trials.length * ROW + 8;
    const box = scene.add.graphics();
    box.fillStyle(0x0c0818, 0.72).fillRoundedRect(X, Y, W, h, 10);
    box.lineStyle(1.5, 0xffd23f, 0.5).strokeRoundedRect(X, Y, W, h, 10);
    this.title = small(X + 10, Y + 9, 15, '#ffd23f');
    this.list = scene.add.container(0, 0, [box, this.title]).setDepth(DEPTH.hud);
    tracker.trials.forEach((t, i) => {
      const y = Y + 38 + i * ROW;
      const row = { name: small(X + 10, y, 12), keys: small(X + W - 10, y, 12, '#ffcf9a').setOrigin(1, 0) };
      row.keys.setText(t.keys);
      this.rows.push(row);
      this.list.add([row.name, row.keys]);
    });
    this.readout = small(24, lab ? 330 : 186, 14).setLineSpacing(4).setDepth(DEPTH.hud);
    this.settings = small(GAME_WIDTH / 2, 652, 14, '#ffd23f').setOrigin(0.5).setDepth(DEPTH.hud);
    layer.add([this.list, this.readout, this.settings]);
  }

  refresh(dummy: DummyMode, fullEnergy: boolean): void {
    const { trials, done } = this.tracker;
    this.title.setText(`${this.lab ? 'COMBOS' : 'MOVE LIST'}   ${done.size}/${trials.length}`);
    trials.forEach((t, i) => {
      const ok = done.has(t.id);
      this.rows[i].name.setText(`${ok ? '✓' : '·'}  ${t.name}`).setColor(ok ? '#7dffb0' : '#ffffff');
    });
    this.settings.setText(`1  DUMMY: ${DUMMY_LABEL[dummy]}      2  ENERGY: ${fullEnergy ? 'ALWAYS FULL' : 'NORMAL'}      T  RESET      TAB  ${this.lab ? 'COMBOS' : 'MOVE LIST'}`);
  }

  setReadout(r: Readout | null): void {
    if (!r) return;
    const adv = r.advantage === null ? '' : `\nYou act ${Math.abs(r.advantage)} frames ${r.advantage >= 0 ? 'first' : 'later'}`;
    this.readout.setText(`${r.move.toUpperCase()}  ·  ${r.result}\nDamage ${r.damage}  ·  startup ${r.startup}${adv}`);
  }

  /** Out of the way while the ultimate plays. */
  setQuiet(quiet: boolean): void {
    this.list.setAlpha(quiet ? 0 : 1);
  }

  toggle(): void {
    this.list.setVisible(!this.list.visible);
  }
}
