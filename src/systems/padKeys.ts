import Phaser from 'phaser';
import { activeFight } from './activeFight';
import { firstPad, padMenus, type PadContext } from './gamepad';
import { pressKey } from './pressKey';

function contextOf(game: Phaser.Game): PadContext {
  // The sign-in form needs a keyboard and mouse.
  if (game.scene.isActive('AccountScene')) return 'off';
  const fight = activeFight(game);
  if (fight) return fight.takesPad ? 'fight' : 'paused';
  if (game.scene.isActive('DojoScene')) return 'dojo';
  return game.scene.isActive('ResultScene') ? 'result' : 'menu';
}

/** Lets a controller work every menu and the pause screen, by pressing the keys they already use. */
export function installPadMenus(game: Phaser.Game): void {
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    const pad = firstPad();
    for (const key of padMenus.update(pad, pad ? contextOf(game) : 'off')) pressKey(key);
  });
}
