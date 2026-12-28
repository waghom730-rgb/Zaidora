// The player's controls: which key and controller button does what, the input buffer and
// double-tap dash. No Phaser code, so all of it is tested headlessly. Kept on this device.

export const ACTIONS = ['left', 'right', 'up', 'down', 'punch', 'heavy', 'kick', 'heavyKick', 'block', 'dash', 'special'] as const;
export type Action = (typeof ACTIONS)[number];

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
};

export interface ControlSettings {
  /** Keyboard key code per action. */
  keys: Record<Action, number>;
  /** Standard-layout gamepad button per action. The left stick also moves and crouches. */
  pad: Record<Action, number>;
  /** Frames a press waits for its chance to come out. */
  buffer: number;
  /** Tapping a direction twice dashes. */
  doubleTap: boolean;
}

export const BUFFER_MIN = 6;
export const BUFFER_MAX = 16;

export function defaultControls(): ControlSettings {
  return {
    // A D W S, J K U I, Space, Shift, L
    keys: { left: 65, right: 68, up: 87, down: 83, punch: 74, heavy: 75, kick: 85, heavyKick: 73, block: 32, dash: 16, special: 76 },
    pad: { left: 14, right: 15, up: 0, down: 13, punch: 2, heavy: 3, kick: 1, heavyKick: 7, block: 4, dash: 10, special: 5 },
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

/** Keys with a fixed job in fights: M, 1, 2, T (training) and Q (quit while paused). */
const RESERVED_KEYS = new Set([77, 49, 50, 84, 81]);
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
    const codes = ACTIONS.map((a) => map[a] ?? out[device][a]);
    const usable = (c: unknown): c is number =>
      typeof c === 'number' && (device === 'keys' ? keyName(c) !== null && !RESERVED_KEYS.has(c) : !!PAD_NAMES[c] && !RESERVED_BUTTONS.has(c));
    if (!codes.every(usable) || new Set(codes).size !== codes.length) continue;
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

/** The key for an action as shown on screen, e.g. "J". */
export const keyFor = (a: Action): string => keyName(controls().keys[a]) ?? '?';
/** Several keys in a row, e.g. "J  J  K". */
export const keysFor = (...actions: Action[]): string => actions.map(keyFor).join('  ');

/** The controls as two lines of help text. */
export function controlLines(): [string, string] {
  const k = keyFor;
  return [
    `${k('left')} / ${k('right')} move    ${k('up')} jump    ${k('down')} crouch    ${k('punch')} punch    ${k('kick')} kick    ${k('heavy')} heavy    ${k('heavyKick')} heavy kick    ${k('special')} special`,
    `${k('block')} guard (tap as a hit lands = parry; too long breaks it)    ${k('dash')} dash / evade    ESC pause    M mute`,
  ];
}

// ------------------------------------------------------------------ the "new controls" notice

const SEEN_KEY = 'zaikora.controlsSeen';

export function newControlsSeen(): boolean {
  try {
    return storage()?.getItem(SEEN_KEY) === '1';
  } catch {
    return true; // can't remember it, so don't show it before every fight
  }
}

export function markNewControlsSeen(): void {
  try {
    storage()?.setItem(SEEN_KEY, '1');
  } catch {
    // storage blocked
  }
}
