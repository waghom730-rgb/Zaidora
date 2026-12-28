import type Phaser from 'phaser';
import { STYLES, type StyleId } from '../combat/styles';
import { audio } from '../systems/AudioManager';
import { isTouch } from '../systems/touch';
import { textStyle } from './textStyles';

/** Codes that pick slots 1, 2 and 3 here, whatever the player's fight keys are. */
export const SLOT_CODES = ['Digit1', 'Digit2', 'Digit3'] as const;

/** Swaps two slots. */
export function swapSlots(loadout: readonly StyleId[], a: number, b: number): StyleId[] {
  const next = [...loadout];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

/** The pause screen's style slots: pick two to swap them. Slot 1 is the style a fight opens with. */
export class LoadoutRow {
  readonly container: Phaser.GameObjects.Container;
  private readonly names: Phaser.GameObjects.Text[];
  private readonly hint: Phaser.GameObjects.Text;
  private picked: number | null = null;
  private busy = false;
  /** The newest order, chosen while an older one was still being saved. */
  private waiting = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private loadout: readonly StyleId[],
    /** Uses the new order now. */
    private readonly onChange: (loadout: readonly StyleId[]) => void,
    /** Saves it. Resolves to a reason if it could not be saved. */
    private readonly onSave: (loadout: readonly StyleId[]) => Promise<string | null>,
  ) {
    const text = (tx: number, ty: number, size: number, color: string) =>
      scene.add.text(tx, ty, '', textStyle(size, color, { italic: false, strokeRatio: 0.25 })).setOrigin(0.5);
    this.names = loadout.map((_, i) => text((i - 1) * 210, 0, 22, '#ffffff'));
    this.hint = text(0, 24, 14, '#9a90b0');
    this.container = scene.add.container(x, y, [...this.names, this.hint]);
    this.refresh();
  }

  /** What the on-screen buttons say. */
  get labels(): string[] {
    return this.loadout.map((id, i) => `${this.picked === i ? '▶ ' : ''}${i + 1} ${STYLES[id].short}`);
  }

  /** Forgets a half-made choice, for when the pause screen closes. */
  reset(): void {
    this.picked = null;
    this.refresh();
  }

  handleKey(code: string): boolean {
    const slot = (SLOT_CODES as readonly string[]).indexOf(code);
    if (slot < 0) return false;
    audio.play('select');
    if (this.picked === null) this.picked = slot;
    else {
      const from = this.picked;
      this.picked = null;
      if (from !== slot) {
        this.loadout = swapSlots(this.loadout, from, slot);
        this.onChange(this.loadout);
        void this.save();
      }
    }
    this.refresh();
    return true;
  }

  /** One request at a time, the newest order last, so a slow reply can't undo a newer one. */
  private async save(): Promise<void> {
    this.waiting = this.busy;
    if (this.busy) return;
    this.busy = true;
    let problem: string | null;
    do {
      this.waiting = false;
      problem = await this.onSave(this.loadout);
    } while (this.waiting);
    this.busy = false;
    // The scene may have closed while the save was on its way.
    if (!this.container.active) return;
    this.refresh(problem ? `Used for this match, but not saved: ${problem}` : 'Saved');
    if (problem) audio.play('denied');
  }

  private refresh(message?: string): void {
    this.names.forEach((t, i) => t.setText(this.labels[i]).setColor(this.picked === i ? '#ffd23f' : '#ffffff'));
    const how = isTouch() ? 'Tap two styles to swap them' : 'Press two numbers to swap styles';
    this.hint.setText(message ?? (this.picked !== null ? `Swap slot ${this.picked + 1} with…` : this.busy ? 'Saving…' : `${how}. Slot 1 opens the fight`));
  }
}
