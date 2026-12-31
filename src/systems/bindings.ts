// The player's controls: which key and controller button does what, the input buffer and
// double-tap dash. No Phaser code, so all of it is tested headlessly. Kept on this device.

import { BASH, TOUCH_NAMES, isTouch } from './touch';

export const ACTIONS = ['left', 'right', 'up', 'down', 'punch', 'heavy', 'kick', 'heavyKick', 'block', 'dash', 'special', 'ultimate', 'throw', 'style1', 'style2', 'style3', 'stylePrev', 'styleNext', 'ability1', 'ability2', 'ability3', 'ability4', 'swap'] as const;
export type Action = (typeof ACTIONS)[number];

/** Straight to a style slot, in slot order. */
export const SLOT_ACTIONS = ['style1', 'style2', 'style3'] as const satisfies readonly Action[];

/** The four abilities, in slot order. On a controller they are the right stick: up, right, down, left. */
export const ABILITY_ACTIONS = ['ability1', 'ability2', 'ability3', 'ability4'] as const satisfies readonly Action[];
const STICK_NAMES: Partial<Record<Action, string>> = { ability1: 'R-STICK ↑', ability2: 'R-STICK →', ability3: 'R-STICK ↓', ability4: 'R-STICK ←' };

export const ACTION_LABEL: Record<Action, string> = {
  left: 'MOVE LEFT',
  right: 'MOVE RIGHT',
  up: 'JUMP',
  down: 'CROUCH',
  punch: 'LIGHT PUNCH',
  heavy: 'HEAVY',
  kick: 'LIGHT KICK',
  heavyKick: 'HEAVY KICK',
  block: 'GUARD / PARRY',
  dash: 'DASH / EVADE',
  special: 'SPECIAL',
  ultimate: 'ULTIMATE',
  throw: 'THROW / ESCAPE',
  style1: 'STYLE 1',
  style2: 'STYLE 2',
  style3: 'STYLE 3',
  stylePrev: 'PREVIOUS STYLE',
  styleNext: 'NEXT STYLE',
  ability1: 'ABILITY 1',
  ability2: 'ABILITY 2',
  ability3: 'ABILITY 3 (HEAL)',
  ability4: 'ABILITY 4',
  swap: 'SWAP FIGHTER (ONLINE)',
};

export interface ControlSettings {
  /** Keyboard key code per action. */
  keys: Record<Action, number>;
  /** Standard-layout gamepad button per action. The left stick also moves and crouches, and the right one gives the abilities. */
  pad: Record<Action, number>;
  /** Frames a press waits for its chance to come out. */
  buffer: number;
  /** Tapping a direction twice dashes. */
  doubleTap: boolean;
}

/** Two controller buttons pressed together stand for one action. A button of its own is optional, as it is for style slots. */
export const NO_BUTTON = -1;
export const CHORDS = { throw: ['punch', 'kick'], ultimate: ['heavyKick', 'special'] } as const satisfies Partial<Record<Action, readonly [Action, Action]>>;
export type ChordAction = keyof typeof CHORDS;
const isChord = (a: Action): a is ChordAction => a in CHORDS;
const buttonOptional = (a: Action): boolean => isChord(a) || (SLOT_ACTIONS as readonly Action[]).includes(a) || a in STICK_NAMES || a === 'swap';

export const BUFFER_MIN = 6;
export const BUFFER_MAX = 16;

export function defaultControls(): ControlSettings {
  return {
    // A D W S, J K U I, Space, Shift, L, R, F, 1 2 3, Q E, Z X C V, G.
    keys: { left: 65, right: 68, up: 87, down: 83, punch: 74, heavy: 75, kick: 85, heavyKick: 73, block: 32, dash: 16, special: 76, ultimate: 82, throw: 70, style1: 49, style2: 50, style3: 51, stylePrev: 81, styleNext: 69, ability1: 90, ability2: 88, ability3: 67, ability4: 86, swap: 71 },
    pad: { left: 14, right: 15, up: 0, down: 13, punch: 2, heavy: 3, kick: 1, heavyKick: 7, block: 4, dash: 10, special: 5, ultimate: NO_BUTTON, throw: NO_BUTTON, style1: NO_BUTTON, style2: NO_BUTTON, style3: NO_BUTTON, stylePrev: 12, styleNext: 6, ability1: NO_BUTTON, ability2: NO_BUTTON, ability3: NO_BUTTON, ability4: NO_BUTTON, swap: 11 },
    buffer: 10,
    doubleTap: true,
  };
}

// ------------------------------------------------------------------ names

const KEY_NAMES: Record<number, string> = {
  8: 'BACKSPACE', 16: 'SHIFT', 20: 'CAPS', 32: 'SPACE', 33: 'PG UP', 34: 'PG DN', 35: 'END', 36: 'HOME', 37: '←', 38: '↑', 39: '→', 40: '↓',
  45: 'INS', 46: 'DEL', 106: 'NUM *', 107: 'NUM +', 109: 'NUM -', 110: 'NUM .', 111: 'NUM /',
  186: ';', 187: '=', 188: ',', 189: '-', 190: '.', 191: '/', 219: '[', 220: '\\', 221: ']', 222: "'",
  // Firefox's own codes for ; = -
  59: ';', 61: '=', 173: '-',
};

/** Short name of a key, or null for keys the game can't use. */
export function keyName(code: number): string | null {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if ((code >= 65 && code <= 90) || (code >= 48 && code <= 57)) return String.fromCharCode(code);
  if (code >= 96 && code <= 105) return `NUM ${code - 96}`;
  return null;
}

const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L3', 'R3', 'D-PAD ↑', 'D-PAD ↓', 'D-PAD ←', 'D-PAD →'];
export const padName = (button: number): string => PAD_NAMES[button] ?? `BUTTON ${button}`;

/** What an action shows for the controller: its button, or the two pressed together. */
export const padLabel = (s: ControlSettings, a: Action): string => {
  if (s.pad[a] !== NO_BUTTON) return padName(s.pad[a]);
  if (STICK_NAMES[a]) return STICK_NAMES[a];
  return isChord(a) ? CHORDS[a].map((b) => padName(s.pad[b])).join(' + ') : '—';
};

/** Training's dummy and energy keys: 9 and 0. They were 1 and 2 until those became style slots. */
const TRAINING_KEYS = [57, 48];
/** Keys with a fixed job in fights: M, T, 9 and 0 (training). Q also quits, but only while paused. */
const RESERVED_KEYS = new Set([77, 84, ...TRAINING_KEYS]);
/** Actions added since layouts were first saved, and where they go when an older layout already uses their key. */
const ADDED: ReadonlySet<Action> = new Set<Action>(['ultimate', 'throw', ...SLOT_ACTIONS, 'stylePrev', 'styleNext', ...ABILITY_ACTIONS, 'swap']);
const SPARE: Record<Device, readonly number[]> = { keys: [71, 72, 90, 88, 67, 86, 70, 81, 69, 82, 66, 78, 89, 79, 80], pad: [11, 12, 6, 10] };
/** View and Menu always work the menus. */
const RESERVED_BUTTONS = new Set([8, 9]);

// ------------------------------------------------------------------ changing

export type RebindResult = { ok: true; settings: ControlSettings } | { ok: false; reason: string };
export type Device = 'keys' | 'pad';

/** Puts `code` on an action. Refuses keys another action uses, and keys with a fixed job. */
export function rebind(s: ControlSettings, device: Device, action: Action, code: number): RebindResult {
  const name = device === 'keys' ? keyName(code) : PAD_NAMES[code];
  if (!name) return { ok: false, reason: "That one can't be used" };
  if ((device === 'keys' ? RESERVED_KEYS : RESERVED_BUTTONS).has(code)) return { ok: false, reason: `${name} already has a fixed job in the game` };
  const user = ACTIONS.find((a) => a !== action && s[device][a] === code);
  // Only online tag teams use it, so swapping gives its key or button up and takes the other one. (VIEW always swaps too.)
  if (user === 'swap') return { ok: true, settings: { ...s, [device]: { ...s[device], swap: s[device][action], [action]: code } } };
  if (user) return { ok: false, reason: `${name} is already ${ACTION_LABEL[user]}` };
  return { ok: true, settings: { ...s, [device]: { ...s[device], [action]: code } } };
}

export function withBuffer(s: ControlSettings, frames: number): ControlSettings {
  return { ...s, buffer: Math.min(BUFFER_MAX, Math.max(BUFFER_MIN, Math.round(frames))) };
}

// ------------------------------------------------------------------ saving

const STORE_KEY = 'zaikora.controls';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // blocked: settings last for this visit
  }
}

/** Reads saved controls. A device whose saved layout is damaged or has a clash goes back to its defaults. */
export function parseControls(json: string | null): ControlSettings {
  const out = defaultControls();
  let raw: Partial<Record<keyof ControlSettings, unknown>>;
  try {
    raw = JSON.parse(json ?? '{}') ?? {};
  } catch {
    return out;
  }
  for (const device of ['keys', 'pad'] as const) {
    const map = raw[device] as Partial<Record<Action, unknown>> | undefined;
    if (!map || typeof map !== 'object') continue;
    // An action saved on a key that training has taken since moves to another one.
    const lost = (a: Action): boolean => device === 'keys' && TRAINING_KEYS.includes(map[a] as number);
    // A layout saved before an action existed gets that action's usual key, or a free one if it is taken.
    const used = new Set(Object.values(map));
    const codes = ACTIONS.map((a) => {
      if (!lost(a) && (map[a] !== undefined || !ADDED.has(a))) return map[a] ?? out[device][a];
      const code = [out[device][a], ...(a === 'swap' && device === 'pad' ? [NO_BUTTON] : SPARE[device])].find((c) => c === NO_BUTTON || !used.has(c));
      used.add(code);
      return code;
    });
    const usable = (c: unknown, i: number): c is number =>
      typeof c === 'number' && ((device === 'pad' && buttonOptional(ACTIONS[i]) && c === NO_BUTTON) || (device === 'keys' ? keyName(c) !== null && !RESERVED_KEYS.has(c) : !!PAD_NAMES[c] && !RESERVED_BUTTONS.has(c)));
    const own = codes.filter((c) => c !== NO_BUTTON);
    if (!codes.every(usable) || new Set(own).size !== own.length) continue;
    ACTIONS.forEach((a, i) => (out[device][a] = codes[i] as number));
  }
  if (typeof raw.doubleTap === 'boolean') out.doubleTap = raw.doubleTap;
  return typeof raw.buffer === 'number' && Number.isFinite(raw.buffer) ? withBuffer(out, raw.buffer) : out;
}

let current: ControlSettings | null = null;

export function controls(): ControlSettings {
  if (!current) {
    let saved: string | null = null;
    try {
      saved = storage()?.getItem(STORE_KEY) ?? null;
    } catch {
      // unreadable: defaults
    }
    current = parseControls(saved);
  }
  return current;
}

export function setControls(s: ControlSettings): void {
  current = s;
  try {
    storage()?.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    // storage blocked: the change lasts for this visit
  }
}

/** The key for an action as shown on screen, e.g. "J". By touch, the name on its button. */
export const keyFor = (a: Action): string => (isTouch() ? TOUCH_NAMES[a] : (keyName(controls().keys[a]) ?? '?'));
/** The same with a shield in the hand: on a phone the throw button is then called what it does. */
export const armedKeyFor = (a: Action): string => (isTouch() && a === 'throw' ? BASH : keyFor(a));
/** Several keys in a row, e.g. "J  J  K". */
export const keysFor = (...actions: Action[]): string => actions.map(keyFor).join('  ');

/** The controls as two lines of help text. */
export function controlLines(styles = false, ultimate = styles, abilities = false, armed = false): [string, string] {
  const k = armed ? armedKeyFor : keyFor;
  if (armed) {
    if (isTouch()) return ['Left thumb: move, jump, crouch. Flick twice to dash', `Right thumb: ${k('punch')} quick cut   ${k('kick')} rising cut   ${k('heavy')} falling cut   ${k('heavyKick')} turning cut   ${k('throw')} shield bash`];
    return [
      `${k('left')} / ${k('right')} move    ${k('up')} jump    ${k('punch')} quick cut    ${k('kick')} rising cut    ${k('heavy')} falling cut    ${k('heavyKick')} turning cut    ${k('down')} + ${k('heavy')} great cut    ${k('special')} three cuts    ${k('throw')} shield bash`,
      `${k('block')} shield (tap as a cut lands = parry; then a bash disarms)    ${k('dash')} dash / evade    ESC pause    M mute`,
    ];
  }
  if (isTouch()) return ['Left thumb: move, jump, crouch. Flick twice to dash', `Right thumb: ${k('punch')} punch   ${k('kick')} kick   ${k('heavy')} heavy punch   ${k('heavyKick')} heavy kick   ${k('special')} special`];
  return [
    `${k('left')} / ${k('right')} move    ${k('up')} jump    ${k('down')} crouch    ${k('punch')} punch    ${k('kick')} kick    ${k('heavy')} heavy    ${k('heavyKick')} heavy kick    ${k('special')} special    ${k('throw')} throw${styles ? `    ${SLOT_ACTIONS.map(k).join(' ')} style` : ''}${ultimate ? `    ${k('ultimate')} ultimate` : ''}${abilities ? `    ${ABILITY_ACTIONS.map(k).join(' ')} abilities` : ''}`,
    `${k('block')} guard (tap as a hit lands = parry; too long breaks it)    ${k('dash')} dash / evade    ESC pause    M mute`,
  ];
}

// ------------------------------------------------------------------ one-time notices

/** The new controls, before a first fight; how switching works, before a first visit to the Style Lab. */
export type Notice = 'controls' | 'touch' | 'lab';

export function noticeSeen(n: Notice): boolean {
  try {
    return storage()?.getItem(`zaikora.${n}Seen`) === '1';
  } catch {
    return true; // can't remember it, so don't show it before every fight
  }
}

export function markNoticeSeen(n: Notice): void {
  try {
    storage()?.setItem(`zaikora.${n}Seen`, '1');
  } catch {
    // storage blocked
  }
}
