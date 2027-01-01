import Phaser from 'phaser';
import { activeFight } from '../systems/activeFight';
import { ABILITY_ACTIONS, ACTIONS, ACTION_LABEL, SLOT_ACTIONS, type Action } from '../systems/bindings';
import { firstPad } from '../systems/gamepad';
import { pressKey } from '../systems/pressKey';
import { ICON, abilityIcon } from '../systems/touchIcons';
import { BASH, TOUCH_NAMES, buttonSize, isTouch, setTouch, stickDirections, touchPad, type FightControls, type TouchKey, type TouchScene } from '../systems/touch';

/** Fight buttons by column (from the right edge) and row (from the bottom). The thumb rests on P and K. */
const LAYOUT: Array<{ action: Action; col: number; row: number; tint: string }> = [
  { action: 'block', col: 0, row: 0, tint: '#7ec8ff' },
  { action: 'kick', col: 1, row: 0, tint: '#ffffff' },
  { action: 'punch', col: 2, row: 0, tint: '#ffffff' },
  { action: 'dash', col: 3, row: 0, tint: '#7dffb0' },
  { action: 'special', col: 0, row: 1, tint: '#ffd23f' },
  { action: 'heavyKick', col: 1, row: 1, tint: '#ff9a5a' },
  { action: 'heavy', col: 2, row: 1, tint: '#ff9a5a' },
  { action: 'throw', col: 3, row: 1, tint: '#d9b3ff' },
  { action: 'ultimate', col: 0, row: 2, tint: '#ffd23f' },
  { action: 'style3', col: 1, row: 2, tint: '#ffffff' },
  { action: 'style2', col: 2, row: 2, tint: '#ffffff' },
  { action: 'style1', col: 3, row: 2, tint: '#ffffff' },
  { action: 'ability1', col: 3, row: 3, tint: '#ffffff' },
  { action: 'ability2', col: 2, row: 3, tint: '#ffffff' },
  { action: 'ability3', col: 1, row: 3, tint: '#ffffff' },
  { action: 'ability4', col: 0, row: 3, tint: '#ffffff' },
  { action: 'swap', col: 4, row: 0, tint: '#ffffff' },
];
const SCALE = { small: 0.86, normal: 1, large: 1.14 } as const;

const div = (cls: string, parent: HTMLElement, text = ''): HTMLDivElement => {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
};

/**
 * The on-screen controls, as page elements over the whole screen, so on a wide phone they sit beside the game
 * rather than on it. In a fight: a stick under the left thumb and the attacks under the right. Everywhere
 * else: a row of buttons for what the scene offers (see TouchScene). Shown only while the player uses touch.
 */
class TouchControls {
  private readonly root = div('touch', document.body);
  private readonly stickArea = div('touch-stick-area', this.root);
  private readonly ring = div('touch-ring', this.stickArea);
  private readonly knob = div('touch-knob', this.ring);
  private readonly pad = div('touch-pad', this.root);
  private readonly pause = div('touch-pause', this.root, 'II');
  private readonly bar = div('touch-bar', this.root);
  /** Outside the rest, so it stays for a mouse, and after a real key has hidden the touch buttons. */
  private readonly full = div('full-screen', document.body);
  private readonly buttons = new Map<Action, HTMLElement>();
  private readonly fingers = new Map<number, Action>();
  private stick: { id: number; x: number; y: number } | null = null;
  private shown = '';
  private readonly abilityShown = ['', '', '', '', ''];
  private hadPad = false;

  constructor(private readonly game: Phaser.Game) {
    div('touch-turn', document.body, 'Turn your phone sideways to play');
    for (const { action, col, row, tint } of LAYOUT) {
      const b = div('touch-button', this.pad, TOUCH_NAMES[action]);
      b.dataset.action = action;
      b.setAttribute('aria-label', ACTION_LABEL[action].toLowerCase());
      b.style.setProperty('--col', String(col));
      b.style.setProperty('--row', String(row));
      b.style.setProperty('--tint', tint);
      this.buttons.set(action, b);
    }
    this.full.setAttribute('role', 'button');
    // On a click: only the end of a tap may open full screen on every phone.
    this.full.addEventListener('click', () => void toggleFullScreen());
    this.listenStick();
    this.listenPad();
    this.pause.addEventListener('pointerdown', () => pressKey('Escape'));
    // The browser would otherwise scroll, zoom, or select the labels.
    this.root.addEventListener('touchstart', (e) => e.cancelable && e.preventDefault(), { passive: false });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());

    // Whatever was used last decides what is on screen: a tap brings the buttons, a real key hides them.
    setTouch(window.matchMedia?.('(pointer: coarse)').matches ?? false);
    window.addEventListener('touchstart', () => setTouch(true), { capture: true, passive: true });
    window.addEventListener('keydown', (e) => {
      const typing = e.target instanceof HTMLInputElement; // a phone's own keyboard
      if (e.isTrusted && !typing) setTouch(false);
    });

    // In full screen most browsers keep Esc for leaving it, and the game never hears the key. So leaving it in the middle of
    // a fight, by any way but our own button, pauses the fight as Esc would.
    document.addEventListener('fullscreenchange', () => {
      if (isFullScreen()) return;
      const ours = leaving;
      leaving = false;
      const f = this.fight;
      if (!ours && f?.takesPad && !f.goesOn) pressKey('Escape');
    });

    // Leaving the game, or holding the phone upright, stops the fight instead of losing it.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.interrupt();
    });
    window.matchMedia?.('(orientation: portrait)').addEventListener?.('change', (e) => {
      if (e.matches) this.interrupt();
    });
    window.addEventListener('blur', () => this.letGo());
    game.scale.on(Phaser.Scale.Events.RESIZE, () => this.placePause());
    this.placePause();
    game.events.on(Phaser.Core.Events.PRE_STEP, () => this.update());
  }

  /** Under the clock, which moves with the picture. */
  private placePause(): void {
    const r = this.game.canvas.getBoundingClientRect();
    this.pause.style.top = `${r.top + r.height * 0.19}px`;
    this.full.style.setProperty('--pause-top', this.pause.style.top);
  }

  private get fight(): FightControls | null {
    return activeFight(this.game);
  }

  private interrupt(): void {
    this.letGo();
    const f = this.fight;
    if (isTouch() && f?.takesPad && !f.goesOn) pressKey('Escape');
  }

  // ------------------------------------------------------------------ thumbs

  private listenStick(): void {
    const area = this.stickArea;
    area.addEventListener('pointerdown', (e) => {
      if (this.stick) return;
      // The stick appears under the thumb, wherever it lands.
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
      area.setPointerCapture(e.pointerId);
      this.moveStick(e);
    });
    area.addEventListener('pointermove', (e) => this.moveStick(e));
    for (const type of ['pointerup', 'pointercancel'] as const) {
      area.addEventListener(type, (e) => {
        if (this.stick?.id === e.pointerId) this.dropStick();
      });
    }
  }

  private moveStick(e: PointerEvent): void {
    const s = this.stick;
    if (s?.id !== e.pointerId) return;
    const r = this.ring.offsetWidth / 2;
    let dx = e.clientX - s.x;
    let dy = e.clientY - s.y;
    const len = Math.hypot(dx, dy);
    if (len > r) {
      // The stick follows a thumb that slides too far, so turning round is always a short move.
      s.x += dx * (1 - r / len);
      s.y += dy * (1 - r / len);
      dx *= r / len;
      dy *= r / len;
    }
    const box = this.stickArea.getBoundingClientRect();
    this.ring.style.left = `${s.x - box.left}px`;
    this.ring.style.top = `${s.y - box.top}px`;
    this.ring.classList.add('on');
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchPad.steer(stickDirections(dx, dy, r));
  }

  private dropStick(): void {
    this.stick = null;
    this.ring.classList.remove('on');
    this.ring.style.left = this.ring.style.top = this.knob.style.transform = '';
    touchPad.steer(new Set());
  }

  private listenPad(): void {
    this.pad.addEventListener('pointerdown', (e) => {
      const a = this.nearest(e.clientX, e.clientY);
      if (!a) return;
      this.pad.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, a);
      this.buttons.get(a)?.classList.add('on');
      touchPad.press(a);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      this.pad.addEventListener(type, (e) => {
        const a = this.fingers.get(e.pointerId);
        this.fingers.delete(e.pointerId);
        if (a && ![...this.fingers.values()].includes(a)) {
          this.buttons.get(a)?.classList.remove('on');
          touchPad.release(a);
        }
      });
    }
  }

  /** The button closest to a finger. Landing a little outside one still counts. */
  private nearest(x: number, y: number): Action | null {
    let best: Action | null = null;
    let at = Infinity;
    for (const [a, b] of this.buttons) {
      const r = b.getBoundingClientRect();
      if (!r.width) continue; // hidden
      const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2) / r.width;
      if (d < at) [best, at] = [a, d];
    }
    return at < 0.85 ? best : null;
  }

  private letGo(): void {
    this.dropStick();
    this.fingers.clear();
    for (const b of this.buttons.values()) b.classList.remove('on');
    touchPad.reset();
  }

  // ------------------------------------------------------------------ what to show

  private update(): void {
    // Picking up a controller hides the buttons; the next touch brings them back.
    const hasPad = !!firstPad();
    if (hasPad && !this.hadPad) setTouch(false);
    this.hadPad = hasPad;

    const scenes = this.game.scene.getScenes(true);
    const account = scenes.some((s) => s.scene.key === 'AccountScene');
    const fight = this.fight;
    const fighting = !!fight?.takesPad && !fight.readingList;
    const keys = scenes.flatMap((s) => (s as Phaser.Scene & Partial<TouchScene>).touchKeys?.() ?? []);
    const full = isFullScreen();
    const actions = fighting ? ACTIONS.filter((a) => fight.hasAction(a)) : [];
    const view = JSON.stringify([isTouch(), account, fighting, actions, keys, buttonSize(), full]);
    if (view !== this.shown) {
      this.shown = view;
      this.show(account, fighting, actions, keys);
    }
    const ready = fighting ? fight.readyActions : null;
    (fighting ? fight.styleSlots : []).forEach(({ name, color, on }, i) => {
      const b = this.buttons.get(SLOT_ACTIONS[i]);
      if (!b) return;
      if (b.textContent !== name) b.textContent = name;
      b.style.setProperty('--tint', color);
      b.classList.toggle('current', on);
    });
    const grab = this.buttons.get('throw');
    const does = fighting && fight.bashes ? BASH : TOUCH_NAMES.throw;
    if (grab && grab.textContent !== does) grab.textContent = does;
    if (fighting) this.showAbilities(fight);
    for (const a of ['special', 'ultimate'] as const) this.buttons.get(a)?.classList.toggle('dim', !!ready && !ready[a]);
  }

  /** Each ability button: a shade that runs off while it recovers, dim without the energy, faint and with a lock while locked. */
  private showAbilities(fight: FightControls): void {
    for (let i = 0; i < 5; i++) {
      const slot = i < 4 ? fight.abilitySlot(i) : fight.swapSlot;
      const b = this.buttons.get(i < 4 ? ABILITY_ACTIONS[i] : 'swap');
      if (!slot || !b) continue;
      const wait = Math.ceil(slot.wait * 24) / 24;
      const now = `${slot.name} ${slot.state} ${wait}`;
      if (this.abilityShown[i] === now) continue;
      this.abilityShown[i] = now;
      const locked = slot.state === 'locked';
      const icon = i < 4 ? abilityIcon(slot.name) : ICON.swap; // under the swap sign: who comes in
      b.textContent = locked ? ICON.lock : (icon ?? slot.name);
      b.dataset.caption = !locked && icon ? slot.name : ''; // the name, small, under the sign
      b.dataset.state = slot.state;
      b.style.setProperty('--tint', slot.color);
      b.style.setProperty('--wait', `${wait * 360}deg`);
      b.classList.toggle('dim', slot.state !== 'ready' && slot.state !== 'executing');
      b.classList.toggle('current', slot.state === 'executing');
    }
  }

  private show(account: boolean, fighting: boolean, actions: Action[], keys: TouchKey[]): void {
    const body = document.body.classList;
    const wasFighting = this.root.classList.contains('fighting');
    body.toggle('is-touch', isTouch());
    body.toggle('is-account', account);
    this.root.classList.toggle('fighting', fighting);
    // Always there to go in or out, except in the middle of a fight: then only the way back in, beside the pause button.
    const full = isFullScreen();
    this.full.hidden = !document.fullscreenEnabled || (fighting && (full || !isTouch()));
    this.full.classList.toggle('in-fight', fighting);
    this.full.classList.toggle('is-full', full);
    this.full.setAttribute('aria-label', full ? 'leave full screen' : 'full screen');
    this.root.classList.toggle('tag', actions.includes('swap'));
    this.root.style.setProperty('--size', String(SCALE[buttonSize()]));
    if (wasFighting && !(fighting && isTouch())) this.letGo();
    for (const [a, b] of this.buttons) b.hidden = !actions.includes(a);
    this.bar.replaceChildren();
    for (const k of keys) {
      const b = div(`touch-key${k.main ? ' main' : ''}`, this.bar, k.label);
      b.dataset.code = k.code;
      // On release: only the end of a tap may start sound on every phone.
      b.addEventListener('pointerup', () => pressKey(k.code));
    }
  }
}

// ------------------------------------------------------------------ full screen

// iPhones only allow it for videos; there the button stays away, and "Add to Home Screen" does the same.
const isFullScreen = (): boolean => !!document.fullscreenElement;

/** Full screen is being left with the game's own button. */
let leaving = false;

async function toggleFullScreen(): Promise<void> {
  try {
    if (isFullScreen()) {
      leaving = true;
      return await document.exitFullscreen();
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Chrome and Edge can give Esc to the game; holding it down still leaves full screen.
    await (navigator as Navigator & { keyboard?: { lock?: (keys: string[]) => Promise<void> } }).keyboard?.lock?.(['Escape']).catch(() => {});
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape');
  } catch {
    // refused, or this device can't lock the screen: the game still works
  }
}

export function installTouchControls(game: Phaser.Game): void {
  new TouchControls(game);
}
