import Phaser from 'phaser';
import type { FighterInput } from '../combat/types';
import { ACTIONS, CHORDS, controls, type Action, type ControlSettings } from './bindings';
import { DoubleTap, PairChord, VIEW, buttonDown, firstPad, readPad } from './gamepad';
import { touchPad } from './touch';

/** Actions that are presses (true for one step) rather than held state. */
const PRESS_ACTIONS = ['punch', 'kick', 'heavy', 'heavyKick', 'special', 'ultimate', 'throw', 'dash', 'style1', 'style2', 'style3', 'stylePrev', 'styleNext', 'ability1', 'ability2', 'ability3', 'ability4', 'swap'] as const satisfies readonly Action[];
type PressAction = (typeof PRESS_ACTIONS)[number];
const DIRECTIONS = ['left', 'right'] as const;

/**
 * Turns the keyboard, a controller and the touch buttons into one FighterInput per logic step, using the player's
 * own layout (see bindings.ts). Keyboard presses are captured by key events (not polled), so a
 * tap is never missed even if it starts and ends between two logic steps.
 */
export class InputManager {
  private readonly keys: Record<Action, Phaser.Input.Keyboard.Key[]>;
  private readonly pressed = new Set<PressAction>();
  private readonly handlers: Array<{ key: Phaser.Input.Keyboard.Key; fn: () => void }> = [];
  private readonly tapper = new DoubleTap();
  private readonly chords = { throw: new PairChord(), ultimate: new PairChord() };
  /** Direction taps since the last step, in order. */
  private taps: Array<(typeof DIRECTIONS)[number]> = [];
  /** Swap was pressed since the last step. Only an online tag team asks. */
  swap = false;
  private padBefore: Record<Action, boolean> | null = null;
  private step = 0;
  /** Down was held when an attack key went down. A slow frame may only look after both are released. */
  private lowPress = false;
  /** Touch presses of held actions count for one step even if they ended before it (a flick up, a tapped guard). */
  private readonly quick = new Set<Action>();

  constructor(
    scene: Phaser.Scene,
    private readonly settings: ControlSettings = controls(),
  ) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard input is not available');
    this.keys = {} as Record<Action, Phaser.Input.Keyboard.Key[]>;
    // enableCapture = true: Space etc. don't scroll the page.
    for (const a of ACTIONS) this.keys[a] = [kb.addKey(settings.keys[a], true, false)];
    const on = (a: Action, fn: () => void): void => {
      for (const key of this.keys[a]) {
        key.on('down', fn);
        this.handlers.push({ key, fn });
      }
    };
    for (const a of PRESS_ACTIONS) {
      on(a, () => {
        this.pressed.add(a);
        this.lowPress ||= this.keys.down.some((k) => k.isDown);
      });
    }
    for (const d of DIRECTIONS) on(d, () => this.taps.push(d));
  }

  poll(): FighterInput {
    this.step++;
    const pad = firstPad();
    const now = pad ? readPad(pad, this.settings.pad) : null;
    if (now) {
      now.swap ||= buttonDown(pad!, VIEW);
      // The first look at a controller only records what is held, so nothing fires by itself.
      const before = this.padBefore ?? now;
      const fresh = new Set(PRESS_ACTIONS.filter((a) => now[a] && !before[a]));
      for (const a of ['throw', 'ultimate'] as const) {
        const [one, two] = CHORDS[a];
        if (!this.chords[a].press(fresh.has(one), fresh.has(two), this.step)) continue;
        fresh.add(a);
        // The ultimate's two buttons still count: not every fighter has one.
        if (a === 'throw') for (const b of [one, two]) fresh.delete(b);
      }
      for (const a of fresh) this.pressed.add(a);
      for (const d of DIRECTIONS) if (now[d] && !before[d]) this.taps.push(d);
    }
    this.padBefore = now;
    const tapped = touchPad.take();
    this.lowPress ||= tapped.low;
    for (const a of tapped.presses) {
      const press = PRESS_ACTIONS.find((p) => p === a);
      const dir = DIRECTIONS.find((d) => d === a);
      if (press) this.pressed.add(press);
      if (dir) this.taps.push(dir);
      if (a === 'up' || a === 'block') this.quick.add(a);
    }
    if (this.settings.doubleTap) for (const d of this.taps) if (this.tapper.press(d, this.step)) this.pressed.add('dash');

    const held = (a: Action): boolean => this.keys[a].some((k) => k.isDown) || touchPad.held(a) || this.quick.has(a) || !!now?.[a];
    const input: FighterInput = {
      left: held('left'),
      right: held('right'),
      up: held('up'),
      down: held('down') || this.lowPress,
      block: held('block'),
      punch: this.pressed.has('punch'),
      kick: this.pressed.has('kick'),
      heavy: this.pressed.has('heavy'),
      heavyKick: this.pressed.has('heavyKick'),
      special: this.pressed.has('special'),
      ultimate: this.pressed.has('ultimate'),
      throw: this.pressed.has('throw'),
      dash: this.pressed.has('dash'),
      style1: this.pressed.has('style1'),
      style2: this.pressed.has('style2'),
      style3: this.pressed.has('style3'),
      stylePrev: this.pressed.has('stylePrev'),
      styleNext: this.pressed.has('styleNext'),
      ability1: this.pressed.has('ability1'),
      ability2: this.pressed.has('ability2'),
      ability3: this.pressed.has('ability3'),
      ability4: this.pressed.has('ability4'),
    };
    this.swap = this.pressed.has('swap');
    this.pressed.clear();
    this.lowPress = false;
    this.quick.clear();
    this.taps = [];
    return input;
  }

  /** Forgets presses made so far (new round, pause). A controller button still held won't count as new. */
  clear(): void {
    this.pressed.clear();
    this.lowPress = false;
    this.quick.clear();
    this.taps = [];
    touchPad.take();
    this.tapper.clear();
    this.chords.throw.clear();
    this.chords.ultimate.clear();
    this.padBefore = null;
  }

  destroy(): void {
    for (const { key, fn } of this.handlers) key.off('down', fn);
    this.handlers.length = 0;
  }
}

/**
 * Registers a scene-level key handler that runs exactly once per key press.
 *
 * Phaser can re-process its keyboard queue within a frame, and its duplicate guard only
 * compares against the previous event — so when two different key events land in the same
 * frame (e.g. releasing a direction while pressing Esc), the second reaches 'keydown'
 * listeners twice. Keys registered with addKey are safe (they track isDown); scene-level
 * handlers for menus, pause, mute etc. must go through this.
 */
export function onKeyPress(scene: Phaser.Scene, handler: (e: KeyboardEvent) => void): void {
  const handled = new WeakSet<KeyboardEvent>();
  scene.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
    if (handled.has(e)) return;
    handled.add(e);
    handler(e);
  });
}
