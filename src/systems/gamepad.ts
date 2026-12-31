// Reading a controller, without Phaser: button and stick states, presses since the last look,
// and the double-tap rule that keyboard and controller share.
import { ACTIONS, type Action } from './bindings';

export interface PadLike {
  readonly connected: boolean;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
}

const STICK = 0.5;
const TRIGGER = 0.5;
const FLICK = 0.7;
/** The small button left of the middle. It works the menus, and in an online fight it swaps. */
export const VIEW = 8;

export const buttonDown = (pad: PadLike, i: number): boolean => {
  const b = pad.buttons[i];
  return !!b && (b.pressed || b.value > TRIGGER);
};

/** The first usable controller, if any. */
export function firstPad(): PadLike | null {
  try {
    const pads = navigator.getGamepads?.() ?? [];
    let other: PadLike | null = null;
    for (const p of pads) {
      if (!p?.connected) continue;
      if (p.mapping === 'standard') return p;
      other ??= p;
    }
    return other;
  } catch {
    return null; // blocked by the browser
  }
}

/** What a controller is asking for right now, using the player's button layout. */
export function readPad(pad: PadLike, map: Record<Action, number>): Record<Action, boolean> {
  const out = {} as Record<Action, boolean>;
  for (const a of ACTIONS) out[a] = buttonDown(pad, map[a]);
  const [x = 0, y = 0, rx = 0, ry = 0] = pad.axes;
  out.left ||= x < -STICK;
  out.right ||= x > STICK;
  out.down ||= y > STICK;
  // The right stick gives one ability at a time: the direction it is pushed furthest in.
  if (Math.max(Math.abs(rx), Math.abs(ry)) > FLICK) {
    if (Math.abs(ry) >= Math.abs(rx)) out[ry < 0 ? 'ability1' : 'ability3'] = true;
    else out[rx > 0 ? 'ability2' : 'ability4'] = true;
  }
  return out;
}

/** Frames allowed between two taps of a direction for a dash. */
export const DOUBLE_TAP_FRAMES = 12;

/** Spots a direction pressed twice in quick succession. Call `press` on each fresh press. */
export class DoubleTap {
  private last: 'left' | 'right' | null = null;
  private at = -1e9;

  press(dir: 'left' | 'right', now: number): boolean {
    const hit = this.last === dir && now - this.at <= DOUBLE_TAP_FRAMES;
    // A dash uses up both taps, so three quick taps are one dash.
    this.last = hit ? null : dir;
    this.at = now;
    return hit;
  }

  clear(): void {
    this.last = null;
  }
}

/** Frames allowed between two buttons pressed together. */
export const CHORD_FRAMES = 3;

/** Spots two buttons pressed together on a controller. Call once per step. */
export class PairChord {
  private a = -1e9;
  private b = -2e9;

  press(a: boolean, b: boolean, now: number): boolean {
    if (a) this.a = now;
    if (b) this.b = now;
    if (!(a || b) || Math.abs(this.a - this.b) > CHORD_FRAMES) return false;
    this.clear();
    return true;
  }

  clear(): void {
    this.a = -1e9;
    this.b = -2e9;
  }
}

// ------------------------------------------------------------------ menus

/** The key a controller button stands for in the menus. */
export type MenuKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Enter' | 'Escape' | 'KeyQ' | 'KeyU' | 'KeyC' | 'Tab';

/** Where the controller is being used: 'fight' leaves everything but pause to the fighter. */
export type PadContext = 'off' | 'fight' | 'paused' | 'menu' | 'dojo' | 'result';

const MENU: Record<number, MenuKey> = { 0: 'Enter', 1: 'Escape', 8: 'Tab', 9: 'Enter', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const BY_CONTEXT: Record<PadContext, Record<number, MenuKey>> = {
  off: {},
  fight: { 9: 'Escape' },
  paused: { ...MENU, 8: 'KeyQ', 9: 'Escape' },
  menu: MENU,
  dojo: { ...MENU, 2: 'KeyU' },
  result: { ...MENU, 2: 'KeyC' },
};

/** Turns fresh controller presses into menu keys. The left stick counts as the D-pad. */
export class PadMenus {
  private before: Set<number> | null = null;
  private capture: ((button: number) => void) | null = null;

  /** Sends the next button pressed to `fn` instead of the menus (for remapping); null cancels. */
  captureNext(fn: ((button: number) => void) | null): void {
    this.capture = fn;
  }

  update(pad: PadLike | null, context: PadContext): MenuKey[] {
    if (!pad) {
      this.before = null;
      return [];
    }
    const now = new Set<number>();
    pad.buttons.forEach((_, i) => buttonDown(pad, i) && now.add(i));
    const buttons = new Set(now);
    const [x = 0, y = 0] = pad.axes;
    if (x < -STICK) now.add(14);
    if (x > STICK) now.add(15);
    if (y < -STICK) now.add(12);
    if (y > STICK) now.add(13);
    const before = this.before ?? now;
    this.before = now;
    const fresh = [...now].filter((b) => !before.has(b));
    if (this.capture) {
      const button = fresh.find((b) => buttons.has(b));
      if (button === undefined) return [];
      const fn = this.capture;
      this.capture = null;
      fn(button);
      return [];
    }
    return fresh.map((b) => BY_CONTEXT[context][b]).filter((k): k is MenuKey => !!k);
  }
}

export const padMenus = new PadMenus();
