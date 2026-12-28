import Phaser from 'phaser';
import type { FightScene } from '../scenes/FightScene';
import { firstPad, padMenus, type MenuKey, type PadContext } from './gamepad';

const KEY_CODES: Record<MenuKey, number> = {
  ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, KeyQ: 81, KeyU: 85, KeyC: 67, Tab: 9,
};

function press(code: MenuKey): void {
  for (const type of ['keydown', 'keyup']) {
    const e = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
    Object.defineProperty(e, 'keyCode', { value: KEY_CODES[code] }); // Phaser reads the old property
    window.dispatchEvent(e);
  }
}

function contextOf(game: Phaser.Game): PadContext {
  // The sign-in form needs a keyboard and mouse.
  if (game.scene.isActive('AccountScene')) return 'off';
  if (game.scene.isActive('FightScene')) return (game.scene.getScene('FightScene') as FightScene).takesPad ? 'fight' : 'paused';
  if (game.scene.isActive('DojoScene')) return 'dojo';
  return game.scene.isActive('ResultScene') ? 'result' : 'menu';
}

/** Lets a controller work every menu and the pause screen, by pressing the keys they already use. */
export function installPadMenus(game: Phaser.Game): void {
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    const pad = firstPad();
    for (const key of padMenus.update(pad, pad ? contextOf(game) : 'off')) press(key);
  });
}
