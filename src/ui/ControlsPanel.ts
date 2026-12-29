import Phaser from 'phaser';
import { DEPTH, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { audio } from '../systems/AudioManager';
import {
  ACTIONS,
  ACTION_LABEL,
  controls,
  defaultControls,
  keyName,
  padLabel,
  padName,
  rebind,
  setControls,
  withBuffer,
  type Device,
} from '../systems/bindings';
import { firstPad, padMenus } from '../systems/gamepad';
import { SIZES, buttonSize, isTouch, setButtonSize } from '../systems/touch';
import { tapZone } from './tapZone';
import { textStyle } from './textStyles';

const CX = GAME_WIDTH / 2;
const ALL_ROWS = [...ACTIONS, 'buttonSize', 'buffer', 'doubleTap', 'reset'] as const;
type Row = (typeof ALL_ROWS)[number];
const KEY_ROWS = ALL_ROWS.filter((r) => r !== 'buttonSize');
const TOUCH_ROWS: readonly Row[] = ['buttonSize', 'buffer', 'doubleTap', 'reset'];
const TOP = 146;
/** Every key fits above the message line, however many there are. */
const ROW_H = 456 / KEY_ROWS.length;
const COL: Record<Device, number> = { keys: CX + 60, pad: CX + 250 };
const isAction = (r: Row): r is (typeof ACTIONS)[number] => (ACTIONS as readonly Row[]).includes(r);
const HINT = 'W/S choose    A/D keyboard or controller    ENTER change    ESC back';
const PLAIN = { italic: false, strokeRatio: 0.25 };

/** The controls screen: every key and controller button, the input buffer and double-tap dash. */
export class ControlsPanel {
  private readonly layer: Phaser.GameObjects.Container;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly cells: Record<Device, Phaser.GameObjects.Text>[] = [];
  private readonly message: Phaser.GameObjects.Text;
  /** By touch there are no keys to change, only a few settings. */
  private readonly rows: readonly Row[] = isTouch() ? TOUCH_ROWS : KEY_ROWS;
  private row = 0;
  private device: Device = 'keys';
  /** Waiting for the new key or button. */
  private waiting = false;

  constructor(
    scene: Phaser.Scene,
    private readonly onChange: () => void,
  ) {
    const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x07040f, 0.85).setOrigin(0);
    const box = scene.add.graphics();
    box.fillStyle(0x120a22, 0.97).fillRoundedRect(CX - 390, 30, 780, 660, 18);
    box.lineStyle(3, 0xffd23f, 0.7).strokeRoundedRect(CX - 390, 30, 780, 660, 18);
    const text = (x: number, y: number, s: string, size: number, color = '#ffffff') =>
      scene.add.text(x, y, s, textStyle(size, color, PLAIN)).setOrigin(0.5);
    const items: Phaser.GameObjects.GameObject[] = [
      dim,
      box,
      scene.add.text(CX, 74, 'CONTROLS', textStyle(48, '#ffd23f')).setOrigin(0.5),
    ];
    const big = isTouch();
    if (!big) items.push(text(COL.keys, TOP - 32, 'KEYBOARD', 14, '#ffcf9a'), text(COL.pad, TOP - 32, 'CONTROLLER', 14, '#ffcf9a'));
    this.rows.forEach((_, i) => {
      const y = big ? 190 + i * 84 : TOP + i * ROW_H;
      this.labels.push(text(CX - 340, y, '', big ? 26 : 15).setOrigin(0, 0.5));
      this.cells.push({ keys: text(big ? CX + 190 : COL.keys, y, '', big ? 26 : 15), pad: text(COL.pad, y, '', 15) });
      items.push(this.labels[i], this.cells[i].keys, this.cells[i].pad);
      if (big) items.push(tapZone(scene, CX, y, 760, 80, (p) => this.tap(i, p.x)));
    });
    this.message = text(CX, big ? 540 : 616, '', 17, '#ffcf9a');
    items.push(this.message);
    if (!big) items.push(text(CX, 656, HINT, 14, '#9a90b0'));
    this.layer = scene.add.container(0, 0, items).setDepth(DEPTH.overlay).setVisible(false);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => padMenus.captureNext(null));
  }

  get visible(): boolean {
    return this.layer.visible;
  }

  open(): void {
    this.row = 0;
    this.device = firstPad() ? 'pad' : 'keys';
    this.say(isTouch() ? 'Tap a setting to change it' : 'Xbox names. Left stick: move and crouch. Right stick: abilities.');
    this.layer.setVisible(true);
    this.refresh();
  }

  /** Left half of a value lowers it, right half raises it; anything else just switches. */
  private tap(i: number, x: number): void {
    this.row = i;
    if (this.rows[i] === 'reset') this.reset();
    else this.sideways(x < CX + 190 ? -1 : 1);
    this.refresh();
  }

  private reset(): void {
    setButtonSize('normal');
    this.change(defaultControls(), 'Back to the original controls');
  }

  handleKey(e: KeyboardEvent): void {
    if (this.waiting) {
      if (e.repeat) return;
      if (e.code === 'Escape') this.stopWaiting('Nothing changed');
      else if (this.device === 'keys') this.assign(e.keyCode);
      return;
    }
    const row = this.rows[this.row];
    switch (e.code) {
      case 'Escape':
        audio.play('back');
        this.layer.setVisible(false);
        return;
      case 'KeyW':
      case 'ArrowUp':
        this.row = (this.row + this.rows.length - 1) % this.rows.length;
        audio.play('select');
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.row = (this.row + 1) % this.rows.length;
        audio.play('select');
        break;
      case 'KeyA':
      case 'ArrowLeft':
      case 'KeyD':
      case 'ArrowRight':
        this.sideways(e.code === 'KeyA' || e.code === 'ArrowLeft' ? -1 : 1);
        break;
      case 'Enter':
      case 'Space':
      case 'KeyJ':
        if (e.repeat) return;
        if (row === 'reset') this.reset();
        else if (row === 'doubleTap' || row === 'buttonSize') this.sideways(1);
        else if (row !== 'buffer') this.startWaiting();
        break;
      default:
        return;
    }
    this.refresh();
  }

  private sideways(dir: 1 | -1): void {
    const row = this.rows[this.row];
    const s = controls();
    if (row === 'buffer') this.change(withBuffer(s, s.buffer + dir), 'Higher makes combos easier to time, lower feels sharper. Normal is 10.');
    else if (row === 'doubleTap') this.change({ ...s, doubleTap: !s.doubleTap }, isTouch() ? 'Flicking the stick twice dashes or evades' : 'Tapping a direction twice dashes or evades');
    else if (row === 'buttonSize') {
      setButtonSize(SIZES[(SIZES.indexOf(buttonSize()) + dir + SIZES.length) % SIZES.length]);
      audio.play('select');
      this.say('How big the stick and the fight buttons are');
    } else if (row !== 'reset') {
      this.device = this.device === 'keys' ? 'pad' : 'keys';
      audio.play('select');
    }
  }

  private startWaiting(): void {
    if (this.device === 'pad' && !firstPad()) {
      audio.play('denied');
      this.say('No controller found. Connect one and press any button on it.', false);
      return;
    }
    this.waiting = true;
    this.say(this.device === 'keys' ? 'Press the new key (ESC cancels)' : 'Press the new button on the controller (ESC on the keyboard cancels)');
    if (this.device === 'pad') padMenus.captureNext((b) => this.assign(b));
    audio.play('select');
  }

  private stopWaiting(message: string, ok = true): void {
    this.waiting = false;
    padMenus.captureNext(null);
    audio.play(ok ? 'select' : 'denied');
    this.say(message, ok);
    this.refresh();
  }

  private assign(code: number): void {
    const action = this.rows[this.row] as (typeof ACTIONS)[number];
    const r = rebind(controls(), this.device, action, code);
    if (!r.ok) {
      this.stopWaiting(r.reason, false);
      return;
    }
    setControls(r.settings);
    this.onChange();
    this.stopWaiting(`${ACTION_LABEL[action]} is now ${this.device === 'keys' ? keyName(code) : padName(code)}`);
  }

  private change(s: ReturnType<typeof controls>, message: string): void {
    setControls(s);
    audio.play('select');
    this.say(message);
    this.onChange();
  }

  private say(message: string, ok = true): void {
    this.message.setText(message).setColor(ok ? '#ffcf9a' : '#ff8a7a');
  }

  private refresh(): void {
    const s = controls();
    this.rows.forEach((row, i) => {
      const on = i === this.row;
      const { keys, pad } = this.cells[i];
      const label = row === 'buttonSize' ? 'BUTTON SIZE' : row === 'buffer' ? 'INPUT BUFFER' : row === 'doubleTap' ? 'DOUBLE-TAP DASH' : row === 'reset' ? 'RESET ALL' : ACTION_LABEL[row];
      this.labels[i].setText(`${on ? '▶ ' : '   '}${label}`).setColor(on ? '#ffd23f' : '#ffffff');
      if (!isAction(row)) {
        const value = row === 'buttonSize' ? `<  ${buttonSize().toUpperCase()}  >` : row === 'buffer' ? `<  ${s.buffer} frames  >` : row === 'doubleTap' ? (s.doubleTap ? 'ON' : 'OFF') : '';
        keys.setText(value).setColor(on ? '#ffd23f' : '#ffffff');
        return;
      }
      for (const [d, cell, name] of [['keys', keys, keyName(s.keys[row])], ['pad', pad, padLabel(s, row)]] as const) {
        const here = on && this.device === d;
        cell.setText(here && this.waiting ? '…' : here ? `[ ${name} ]` : `${name}`).setColor(here ? '#ffd23f' : '#d9d2ea');
      }
    });
  }
}
