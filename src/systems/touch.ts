// Playing by touch, without Phaser or the DOM: whether the player is on a touch screen, what the
// on-screen stick and buttons are asking for, and the settings for them. TouchControls draws them.
import type { AbilityState } from '../combat/abilities';
import type { Action } from './bindings';
import { ICON } from './touchIcons';

// ------------------------------------------------------------------ mode

let touch = false;

/** True while the player is using a touch screen: big tap targets, on-screen buttons, no key names. */
export const isTouch = (): boolean => touch;
export function setTouch(on: boolean): void {
  touch = on;
}

/** What the on-screen buttons show: signs from our own font. Help texts, trials and combo lists show the same ones. */
export const TOUCH_NAMES: Record<Action, string> = {
  left: '◀', right: '▶', up: '▲', down: '▼',
  punch: ICON.punch, kick: ICON.kick, heavy: ICON.heavy, heavyKick: ICON.heavyKick,
  block: ICON.block, dash: ICON.dash, special: ICON.special, ultimate: ICON.ultimate, throw: ICON.throw, style1: '1', style2: '2', style3: '3', stylePrev: '«', styleNext: '»', ability1: 'A1', ability2: 'A2', ability3: 'A3', ability4: 'A4', swap: ICON.swap,
};

/** The throw button in a weapon duel, where it is the shield bash. */
export const BASH = ICON.bash;

// ------------------------------------------------------------------ stick

export type Direction = 'left' | 'right' | 'up' | 'down';

/** How far the thumb must move before the stick counts, as a share of its radius. */
export const STICK_DEAD = 0.32;

/** The directions a thumb at (dx, dy) from the stick's centre is holding: eight ways, wider for left and right. */
export function stickDirections(dx: number, dy: number, radius: number): Set<Direction> {
  const out = new Set<Direction>();
  const len = Math.hypot(dx, dy);
  if (len < radius * STICK_DEAD) return out;
  const x = dx / len;
  const y = dy / len;
  if (Math.abs(x) > 0.42) out.add(x < 0 ? 'left' : 'right');
  // A thumb moving sideways drifts up and down, so jump and crouch need a clearer push.
  if (Math.abs(y) > 0.56) out.add(y < 0 ? 'up' : 'down');
  return out;
}

// ------------------------------------------------------------------ pad

/** The stick and buttons as they are now, plus everything pressed since the last look. */
export class TouchPad {
  private readonly heldNow = new Set<Action>();
  private presses: Action[] = [];
  /** Crouch was held as an attack was pressed, even if both are let go before the game looks. */
  private low = false;

  press(a: Action): void {
    if (this.heldNow.has(a)) return;
    this.heldNow.add(a);
    this.presses.push(a);
    if (a !== 'down' && this.heldNow.has('down')) this.low = true;
  }

  release(a: Action): void {
    this.heldNow.delete(a);
  }

  /** Moves the stick: directions newly held count as pressed. */
  steer(dirs: ReadonlySet<Direction>): void {
    for (const d of ['left', 'right', 'up', 'down'] as const) {
      if (dirs.has(d)) this.press(d);
      else this.release(d);
    }
  }

  held(a: Action): boolean {
    return this.heldNow.has(a);
  }

  /** Presses since the last call, in order. */
  take(): { presses: Action[]; low: boolean } {
    const out = { presses: this.presses, low: this.low };
    this.presses = [];
    this.low = false;
    return out;
  }

  /** Lets go of everything (the controls went away under the thumbs). */
  reset(): void {
    this.heldNow.clear();
    this.take();
  }
}

/** The one touch pad: TouchControls writes to it, InputManager reads it. */
export const touchPad = new TouchPad();

// ------------------------------------------------------------------ settings

export const SIZES = ['small', 'normal', 'large'] as const;
export type ButtonSize = (typeof SIZES)[number];
const SIZE_KEY = 'zaikora.touchSize';
let size: ButtonSize | null = null;

export function buttonSize(): ButtonSize {
  if (size) return size;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(SIZE_KEY);
  } catch {
    // storage blocked: the normal size
  }
  return (size = SIZES.find((s) => s === saved) ?? 'normal');
}

export function setButtonSize(s: ButtonSize): void {
  size = s;
  try {
    localStorage.setItem(SIZE_KEY, s);
  } catch {
    // storage blocked: lasts for this visit
  }
}

// ------------------------------------------------------------------ what a scene offers

/** One ability slot on its button. `wait`: how much of its recovery is left (1 = all of it). */
export interface AbilitySlot {
  name: string;
  color: string;
  wait: number;
  state: AbilityState;
}

/** A scene with a fight in it: what a controller and the on-screen buttons need to know. */
export interface FightControls {
  /** Whether a controller steers the fighter now (otherwise it works the menus). */
  readonly takesPad: boolean;
  /** Something to read fills the screen, and the fight buttons step aside. */
  readonly readingList: boolean;
  /** The throw button is the shield bash. */
  readonly bashes: boolean;
  readonly styleSlots: Array<{ name: string; color: string; on: boolean }>;
  /** Which energy moves can be afforded right now. */
  readonly readyActions: { special: boolean; ultimate: boolean };
  /** Whether the player's fighter can use this at all. */
  hasAction(a: Action): boolean;
  abilitySlot(i: number): AbilitySlot | null;
  /** The swap button, in a tag team: who would come in, and how much of the wait is left. */
  readonly swapSlot?: AbilitySlot | null;
  /** The fight can't be stopped from here: leaving the page says nothing. */
  readonly goesOn?: boolean;
}

/** One on-screen button outside the fight: presses a key the scene already listens to. */
export interface TouchKey {
  label: string;
  code: string;
  /** The main thing to do here, drawn in gold. */
  main?: boolean;
}

/** Scenes that need more than taps on what they show implement this. Asked every frame. */
export interface TouchScene {
  touchKeys(): TouchKey[];
}
