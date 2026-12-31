import type Phaser from 'phaser';
import { DEPTH, GAME_WIDTH } from '../config';
import { DUMMY_LABEL, type DummyMode, type Readout, type TrialTracker } from '../systems/Training';
import { isTouch } from '../systems/touch';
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
  private readonly mastery: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    layer: Phaser.GameObjects.Layer,
    private readonly tracker: TrialTracker,
    /** The Style Lab: longer rows of keys, and the readout sits below the style chips. */
    private readonly lab = false,
  ) {
    const W = lab ? 380 : 292;
    const small = (x: number, y: number, size: number, color = '#ffffff') =>
      scene.add.text(x, y, '', textStyle(size, color, { italic: false, strokeRatio: 0.25 }));
    const box = scene.add.graphics();
    this.list = scene.add.container(0, 0, [box]).setDepth(DEPTH.hud);
    // By touch it opens over the whole screen in two columns, large enough to read on a phone.
    const big = isTouch();
    const perColumn = big ? Math.ceil(tracker.trials.length / 2) : tracker.trials.length;
    const colW = big ? 590 : W;
    const left = big ? GAME_WIDTH / 2 - colW : GAME_WIDTH - W - 18;
    const top = big ? 150 : Y;
    const rowH = big ? 46 : ROW;
    const size = big ? 17 : 12;
    const h = 40 + perColumn * rowH + 8;
    box.fillStyle(0x0c0818, big ? 0.95 : 0.72).fillRoundedRect(left, top, big ? colW * 2 : W, h, 10);
    box.lineStyle(1.5, 0xffd23f, 0.5).strokeRoundedRect(left, top, big ? colW * 2 : W, h, 10);
    this.title = small(left + 10, top + 9, big ? 20 : 15, '#ffd23f');
    this.list.add(this.title);
    tracker.trials.forEach((_, i) => {
      const x = left + Math.floor(i / perColumn) * colW;
      const y = top + (big ? 46 : 38) + (i % perColumn) * rowH;
      const pad = big ? 14 : 10;
      const row = { name: small(x + pad, y, size), keys: small(x + colW - pad, y, size, '#ffcf9a').setOrigin(1, 0) };
      this.rows.push(row);
      this.list.add([row.name, row.keys]);
    });
    // The lab's goals are on the left, and by touch the stick is below them.
    this.readout = small(lab && isTouch() ? 330 : 24, lab ? (isTouch() ? 208 : 432) : 186, 14).setLineSpacing(4).setDepth(DEPTH.hud);
    // Below the hit counter and callouts.
    this.mastery = small(24, 312, 13, '#ffe9b0').setLineSpacing(3).setDepth(DEPTH.hud);
    this.settings = small(GAME_WIDTH / 2, lab ? 142 : 652, lab ? 12 : 14, '#ffd23f').setOrigin(0.5).setDepth(DEPTH.hud);
    this.settings.setVisible(!isTouch());
    this.list.setVisible(!isTouch());
    layer.add([this.list, this.readout, this.settings, this.mastery]);
  }

  refresh(dummy: DummyMode, fullEnergy: boolean): void {
    const { trials, done } = this.tracker;
    this.title.setText(`${this.lab ? 'COMBOS' : 'MOVE LIST'}   ${done.size}/${trials.length}`);
    trials.forEach((t, i) => {
      const ok = done.has(t.id);
      this.rows[i].keys.setText(t.keys);
      this.rows[i].name.setText(`${ok ? '✓' : '·'}  ${t.name}`).setColor(ok ? '#7dffb0' : '#ffffff');
      // The longest combos shrink a little rather than run into their name.
      const { name, keys } = this.rows[i];
      keys.setScale(Math.min(1, (keys.x - name.x - name.width - 14) / keys.width));
    });
    this.settings.setText(`9  DUMMY: ${DUMMY_LABEL[dummy]}      0  ENERGY: ${fullEnergy ? 'ALWAYS FULL' : 'NORMAL'}      T  RESET      TAB  ${this.lab ? 'COMBOS' : 'MOVE LIST'}`);
  }

  /** The style in use: its rank, what the next one takes, and what it opens. */
  setMastery(text: string): void {
    if (this.mastery.text === text) return;
    this.mastery.setText(text);
    // A Master's lines can be long: what the last move did goes below them.
    if (this.lab && !isTouch()) this.readout.y = Math.max(432, this.mastery.y + this.mastery.height + 10);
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

  get open(): boolean {
    return this.list.visible;
  }

  toggle(): void {
    this.list.setVisible(!this.list.visible);
    if (isTouch()) this.mastery.setVisible(!this.list.visible); // by touch the list covers it
  }
}
