// The Style Lab's 13 combos (production bible, section 4.4), as button presses per style.
// The training trials and the automated tests both use this list.
import { MOVES, type AttackButton, type MoveId } from '../combat/moves';
import { STYLES, STYLE_IDS, type StyleId } from '../combat/styles';
import { SLOT_ACTIONS, keyFor } from './bindings';
import { isTouch } from './touch';

export interface StyleRoute {
  parts: ReadonlyArray<{ style: StyleId; buttons: readonly AttackButton[] }>;
  /** Total damage with combo scaling. */
  damage: number;
}

const BUTTON = { J: 'punch', U: 'kick', K: 'heavy', I: 'heavyKick', L: 'special' } as const;
const STYLE = { ka: 'karate', ca: 'capoeira', kl: 'kalaripayattu' } as const;

/** "ka JJK > ca JUI": styles and buttons, named by the default keys. */
function route(text: string, damage: number): StyleRoute {
  const parts = text.split(' > ').map((p) => {
    const [style, keys] = p.split(' ') as [keyof typeof STYLE, string];
    return { style: STYLE[style], buttons: [...keys].map((k) => BUTTON[k as keyof typeof BUTTON]) };
  });
  return { parts, damage };
}

export const STYLE_ROUTES: readonly StyleRoute[] = [
  route('ka JJI', 25),
  route('ka JJKL', 37),
  route('ca JUI', 22),
  route('kl JJUI', 27),
  route('ka U > kl JJK', 27),
  route('ka JJ > ca JUK', 28),
  route('ka JK > kl UI', 35),
  route('kl JU > ca JUK', 27),
  route('ka JJK > ca JUI', 39),
  route('ca JUK > ka JJKL', 43),
  route('ka JJK > kl JJKL', 44),
  route('kl JJK > ca UK > ka JJI', 44),
  route('ka JJK > ca JUK > kl JJKL', 50),
];

/** The moves a route is made of, first hit to last. */
export function routeMoves(r: StyleRoute): MoveId[] {
  return r.parts.flatMap(({ style, buttons }) => {
    const own = STYLES[style].moves;
    let last: MoveId | null = null;
    return buttons.map((b) => {
      const next: MoveId | undefined = last && b !== 'heavy' && b !== 'special' ? (MOVES[last].chain[b] as MoveId | undefined) : own[b];
      if (!next) throw new Error(`${last} has no ${b} follow-up`);
      last = next;
      return next;
    });
  });
}

/** The keys to press, with the player's own layout and slots: "J  J  K  ›  2  ›  J  U  I". By touch, slots go by name. */
export function routeKeys(r: StyleRoute, loadout: readonly StyleId[] = STYLE_IDS): string {
  return r.parts
    .map((p, i) => {
      const keys = p.buttons.map(keyFor).join('  ');
      return i ? `${slotKey(p.style, loadout)}  ›  ${keys}` : keys;
    })
    .join('  ›  ');
}

/** What the player presses for a style. */
export const slotKey = (id: StyleId, loadout: readonly StyleId[]): string => (isTouch() ? STYLES[id].short : keyFor(SLOT_ACTIONS[loadout.indexOf(id)]));
