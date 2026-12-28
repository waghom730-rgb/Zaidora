// The Style Lab's 13 combos (production bible, section 4.4), as button presses per style.
// The training trials and the automated tests both use this list.
import { MOVES, type AttackButton, type MoveId } from '../combat/moves';
import { STYLES, STYLE_IDS, type StyleId } from '../combat/styles';
import { keyFor } from './bindings';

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
      const next: MoveId | undefined = last && b !== 'heavy' && b !== 'special' ? MOVES[last].chain[b] : own[b];
      if (!next) throw new Error(`${last} has no ${b} follow-up`);
      last = next;
      return next;
    });
  });
}

/** Which style key gets from one style to another: +1 next, -1 previous. */
export function styleStep(from: StyleId, to: StyleId): 1 | -1 {
  return (STYLE_IDS.indexOf(to) - STYLE_IDS.indexOf(from) + STYLE_IDS.length) % STYLE_IDS.length === 1 ? 1 : -1;
}

/** The keys to press, with the player's own layout: "J  J  K  ›  E  ›  J  U  I". */
export function routeKeys(r: StyleRoute): string {
  return r.parts
    .map((p, i) => {
      const keys = p.buttons.map(keyFor).join('  ');
      if (!i) return keys;
      return `${keyFor(styleStep(r.parts[i - 1].style, p.style) === 1 ? 'styleNext' : 'stylePrev')}  ›  ${keys}`;
    })
    .join('  ›  ');
}
