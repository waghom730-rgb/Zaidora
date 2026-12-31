import Phaser from 'phaser';
import { profile } from '../services/profile';
import { audio, type Sfx, type VolumeKind } from '../systems/AudioManager';
import { reducedEffects, setReducedEffects } from '../systems/effectsSetting';
import { isTouch } from '../systems/touch';
import { tapZone } from './tapZone';
import { textStyle } from './textStyles';

type Row = VolumeKind | 'mute' | 'screen';
const ROWS: { kind: Row; label: string }[] = [
  { kind: 'master', label: 'MASTER' },
  { kind: 'music', label: 'MUSIC' },
  { kind: 'sfx', label: 'EFFECTS' },
  { kind: 'voice', label: 'VOICES' },
  { kind: 'ambience', label: 'AMBIENCE' },
  { kind: 'mute', label: 'SOUND' },
  { kind: 'screen', label: 'FLASHES & SHAKE' },
];
/** What lets the player hear a new level: a blow for effects, a grunt for voices, a menu tick otherwise. */
const SAMPLE: Partial<Record<Row, Sfx>> = { sfx: 'punchLight', voice: 'hurtKai' };
const STEP = 0.1;
const BAR_W = 250;
const KEY_ROW_H = 28;
/** Rows a thumb can hit. */
const TOUCH_ROW_H = 52;
/** By touch the two switches share the last row, one on each side, so that every row stays a thumb high. */
const SWITCHES = [
  { label: -297, value: -165, mid: -215, wide: 210 },
  { label: -80, value: 195, mid: 100, wide: 400 },
] as const;

/**
 * Saves sound on/off with the player's account or guest save. Skipped when nobody is signed in
 * (the sign-in screen): saving then would write a blank save over the guest's progress.
 */
export function saveMuteSetting(): void {
  if (profile.kind === 'none') return;
  void profile.saveSettings({ muted: audio.muted });
}

/** Mute/unmute from a menu, saving the choice. */
export function toggleMuteAndSave(): void {
  audio.toggleMute();
  saveMuteSetting();
}

/**
 * Volume sliders (master, music, effects, voices, ambience), the sound on/off switch and reduced screen effects, driven
 * by the keyboard: W/S or ↑/↓ choose a row, A/D or ←/→ change it, Enter flips a switch. Used by the main menu
 * and the pause screen, and by tapping or dragging. Changes apply immediately and are remembered on this device.
 */
export class AudioPanel {
  readonly container: Phaser.GameObjects.Container;
  private readonly rowH = isTouch() ? TOUCH_ROW_H : KEY_ROW_H;
  private selected = 0;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly values: Phaser.GameObjects.Text[] = [];
  private readonly bars: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const left = -BAR_W / 2 - 172;
    const items: Phaser.GameObjects.GameObject[] = [];
    this.bars = scene.add.graphics();
    items.push(this.bars);
    ROWS.forEach((row, i) => {
      const pair = isTouch() ? ['mute', 'screen'].indexOf(row.kind) : -1;
      const at = pair < 0 ? { label: left, value: BAR_W / 2 + 70, mid: 0, wide: 720 } : SWITCHES[pair];
      const y = Math.min(i, isTouch() ? ROWS.length - 2 : i) * this.rowH;
      const label = scene.add.text(at.label, y, row.label, textStyle(pair < 0 ? 22 : 19, '#ffffff', { italic: false })).setOrigin(0, 0.5);
      const value = scene.add.text(at.value, y, '', textStyle(pair < 0 ? 20 : 18, '#ffffff', { italic: false })).setOrigin(0.5);
      this.labels.push(label);
      this.values.push(value);
      const zone = tapZone(scene, at.mid, y, at.wide, this.rowH, (p) => this.tap(i, p.x));
      zone.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.slide(i, p.x));
      items.push(label, value, zone);
    });
    const hint = scene.add
      .text(0, ROWS.length * this.rowH + 6, 'W/S choose    A/D adjust    M sound on/off', textStyle(14, '#9a90b0', { italic: false }))
      .setOrigin(0.5, 0)
      .setVisible(!isTouch());
    items.push(hint);
    this.container = scene.add.container(x, y, items);

    const off = audio.onChange(() => this.refresh());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    this.refresh();
  }

  /** Handles a key press; returns false for keys the panel doesn't use. */
  handleKey(code: string): boolean {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.selected = (this.selected + ROWS.length - 1) % ROWS.length;
        audio.play('select');
        break;
      case 'KeyS':
      case 'ArrowDown':
        this.selected = (this.selected + 1) % ROWS.length;
        audio.play('select');
        break;
      case 'KeyA':
      case 'ArrowLeft':
        this.adjust(-1);
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.adjust(1);
        break;
      case 'Enter':
      case 'Space':
      case 'KeyJ':
        if (!this.flip(ROWS[this.selected].kind)) return false;
        break;
      default:
        return false;
    }
    this.refresh();
    return true;
  }

  /** Turns a switch over. False for the sliders. */
  private flip(kind: Row): boolean {
    if (kind === 'mute') toggleMuteAndSave();
    else if (kind === 'screen') {
      setReducedEffects(!reducedEffects());
      audio.play('select');
    } else return false;
    return true;
  }

  private adjust(dir: 1 | -1): void {
    const kind = ROWS[this.selected].kind;
    if (kind === 'mute' || kind === 'screen') {
      this.flip(kind);
      return;
    }
    const v = audio.volumes[kind];
    const next = Math.min(1, Math.max(0, Math.round((v + dir * STEP) * 10) / 10));
    if (next === v) return;
    audio.setVolume(kind, next);
    audio.play(SAMPLE[kind] ?? 'select', { ui: true });
  }

  private tap(i: number, x: number): void {
    this.selected = i;
    if (!this.flip(ROWS[i].kind)) this.slide(i, x);
    this.refresh();
  }

  /** Sets a slider to where the finger or mouse is on its bar. */
  private slide(i: number, x: number): void {
    const { kind } = ROWS[i];
    const at = (x - this.container.x) / BAR_W + 0.5;
    if (kind === 'mute' || kind === 'screen' || at < -0.15 || at > 1.15) return;
    const next = Math.min(1, Math.max(0, Math.round(at / STEP) * STEP));
    if (Math.abs(next - audio.volumes[kind]) < STEP / 2) return;
    this.selected = i;
    audio.setVolume(kind, next);
    audio.play(SAMPLE[kind] ?? 'select', { ui: true });
  }

  setVisible(visible: boolean): this {
    this.container.setVisible(visible);
    return this;
  }

  refresh(): void {
    const s = audio.volumes;
    const g = this.bars;
    g.clear();
    ROWS.forEach((row, i) => {
      const on = i === this.selected;
      this.labels[i].setColor(on ? '#ffd23f' : '#ffffff').setText(`${on ? '▶ ' : '   '}${row.label}`);
      if (row.kind === 'mute') {
        this.values[i].setText(s.muted ? 'OFF' : 'ON').setColor(s.muted ? '#ff8a7a' : '#7dffb0');
        return;
      }
      if (row.kind === 'screen') {
        this.values[i].setText(reducedEffects() ? 'REDUCED' : 'FULL').setColor(reducedEffects() ? '#9fd8ff' : '#7dffb0');
        return;
      }
      const v = s[row.kind];
      const y = i * this.rowH - 7;
      g.fillStyle(0x000000, 0.55).fillRect(-BAR_W / 2, y, BAR_W, 14);
      g.fillStyle(on ? 0xffd23f : 0xc8b6ff, s.muted ? 0.35 : 1).fillRect(-BAR_W / 2, y, BAR_W * v, 14);
      g.lineStyle(2, on ? 0xffd23f : 0x6b5f86, 1).strokeRect(-BAR_W / 2, y, BAR_W, 14);
      this.values[i].setText(`${Math.round(v * 100)}%`).setColor(on ? '#ffd23f' : '#ffffff');
    });
  }
}
