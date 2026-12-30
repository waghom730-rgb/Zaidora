// Touch play without a browser: the stick's directions, the pad's presses, and button names in help texts.
import { afterEach, describe, expect, it } from 'vitest';
import { ACTIONS, controlLines, keysFor } from '../src/systems/bindings';
import { ABILITIES } from '../src/combat/abilities';
import { ICON, abilityIcon } from '../src/systems/touchIcons';
import { TOUCH_NAMES, TouchPad, setTouch, stickDirections } from '../src/systems/touch';

afterEach(() => setTouch(false));
const dirs = (deg: number, len = 80) => [...stickDirections(Math.cos((deg * Math.PI) / 180) * len, -Math.sin((deg * Math.PI) / 180) * len, 100)].sort().join('+');

describe('the stick', () => {
  it('rests in the middle', () => {
    expect(dirs(0, 0)).toBe('');
    expect(dirs(90, 25)).toBe('');
  });

  it('reads eight ways', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map((d) => dirs(d))).toEqual(['right', 'right+up', 'up', 'left+up', 'left', 'down+left', 'down', 'down+right']);
  });

  it('a thumb drifting while walking neither jumps nor crouches', () => {
    for (const d of [-30, -15, 15, 30]) expect(dirs(d)).toBe('right');
  });
});

describe('the pad', () => {
  it('a tap that ends before the game looks is still one press', () => {
    const p = new TouchPad();
    p.press('punch');
    p.release('punch');
    expect(p.take().presses).toEqual(['punch']);
    expect(p.take().presses).toEqual([]);
  });

  it('holding is one press', () => {
    const p = new TouchPad();
    p.press('block');
    p.press('block');
    expect(p.take().presses).toEqual(['block']);
    expect(p.held('block')).toBe(true);
  });

  it('rolling the stick presses only what is new', () => {
    const p = new TouchPad();
    p.steer(new Set(['right'] as const));
    p.steer(new Set(['right', 'up'] as const));
    p.steer(new Set(['up'] as const));
    expect(p.take().presses).toEqual(['right', 'up']);
    expect(p.held('right')).toBe(false);
  });

  it('remembers that an attack was pressed while crouching', () => {
    const p = new TouchPad();
    p.press('down');
    p.press('kick');
    p.release('kick');
    p.release('down');
    expect(p.take().low).toBe(true);
    expect(p.take().low).toBe(false);
  });

  it('letting go forgets everything', () => {
    const p = new TouchPad();
    p.press('left');
    p.press('punch');
    p.reset();
    expect(p.held('left')).toBe(false);
    expect(p.take().presses).toEqual([]);
  });
});

describe('names', () => {
  it('every button has its own', () => {
    expect(new Set(ACTIONS.map((a) => TOUCH_NAMES[a])).size).toBe(ACTIONS.length);
  });

  it('the fight buttons and all abilities show a sign, not letters', () => {
    for (const a of ['punch', 'kick', 'heavy', 'heavyKick', 'block', 'dash', 'throw', 'special', 'ultimate'] as const) expect(TOUCH_NAMES[a], a).toMatch(/^[\ue900-\ue9ff]$/);
    for (const a of ABILITIES.values()) expect(abilityIcon(a.short), a.name).not.toBeNull();
  });

  it('help texts use them only by touch', () => {
    expect(keysFor('punch', 'kick', 'heavy')).toBe('J  U  K');
    setTouch(true);
    expect(keysFor('punch', 'kick', 'heavy')).toBe(`${ICON.punch}  ${ICON.kick}  ${ICON.heavy}`);
    expect(controlLines().join()).not.toMatch(/ESC|\bJ\b/);
  });
});
