// What the player is told about each rule: its name, what it does and what to do about it.
import { FUSIONS } from '../../shared/progression.js';
import { RECIPES } from '../combat/fusion';
import { TEMPEST } from '../combat/tempest';
import { STYLES } from '../combat/styles';
import type { Action } from '../systems/bindings';
import type { Trial } from './Trial';
import type { Rule, RuleId } from './types';

type Key = (a: Action) => string;
interface RuleText {
  name: string;
  about(key: Key, rule: Rule): string;
}

export const RULE_TEXT: Record<RuleId, RuleText> = {
  ward: { name: 'THE WARD', about: (k) => `Three hits in one martial art and it is halved. Switch:  ${k('stylePrev')} / ${k('styleNext')}` },
  seen: { name: 'ALREADY SEEN', about: () => 'The same attack three times running does nothing. Mix them up' },
  armour: { name: 'IMMOVABLE', about: (k) => `Light attacks don't stagger. Use heavies  ${k('heavy')} ${k('heavyKick')}  or a throw` },
  pulse: { name: 'THE GROUND STRIKES', about: (k) => `When the ground lights up, jump:  ${k('up')}` },
  rage: { name: 'SECOND WIND', about: () => 'More dangerous when hurt. Save your guard for the end' },
  mend: { name: 'RECOVERY', about: () => 'Gets health back when left alone. Keep the pressure on' },
  gate: { name: 'THE CLOSED GATE', about: (k) => `Strikes can't open the stance. Get close and throw:  ${k('throw')}` },
  grip: { name: 'IRON GRIP', about: (k) => `Throws hurt more. Press  ${k('throw')}  at once to break free` },
  hourglass: { name: 'ONE MINUTE', about: () => 'Win before the time runs out' },
  punish: { name: 'THE ANSWER', about: (k) => `Interrupted attacks hurt more. Guard  ${k('block')}  first, then strike` },
  shift: { name: 'CHANGING STYLE', about: () => 'Changes martial art as the fight goes on. Watch the stance' },
  charged: { name: 'GATHERING POWER', about: (k) => `Energy fills fast. Guard the special:  ${k('block')}` },
  drain: { name: 'STOLEN BREATH', about: () => 'Every hit you take costs you energy. Spend it before it goes' },
  wind: { name: 'TURNING WIND', about: () => 'The wind pushes you, then turns. Attack with it behind you' },
  seal: { name: 'SEALED STYLE', about: (k) => `The art you leaned on is sealed. Switch:  ${k('stylePrev')} / ${k('styleNext')}` },
  fortress: { name: 'FORTRESS', about: (k) => `Hardly hurt until opened: throw  ${k('throw')}, parry, or break the guard` },
  bound: {
    name: 'JOINED PATHS',
    about: (k, r) => {
      const { by } = r as Extract<Rule, { k: 'bound' }>;
      if (by === 'dragonTempest') return `Only ${TEMPEST.name} opens the way. Energy full: land  ${k('heavy')},  switch ${TEMPEST.styles.map((s) => STYLES[s].name).join(' / ')}, then at once  ${k('ultimate')}`;
      const { styles } = FUSIONS[by];
      return `Only ${RECIPES[by].name} opens the way: land a blow, switch ${styles.map((s) => STYLES[s].name).join(' / ')}, then at once  ${k('special')}`;
    },
  },
  fall: { name: 'THE GROUND GIVES WAY', about: () => 'Where the ground cracks it falls. Step off the crack before it goes' },
  echoes: { name: 'BROKEN RECORDS', about: () => 'Three stand there and one is true. Only the true one has a shadow' },
  turn: { name: 'THE FLOOR TURNS', about: (k) => `The floor carries you both, then turns back. Jump and it cannot:  ${k('up')}` },
  ghost: { name: 'FADING', about: () => 'Hard to see from far away. Stay close' },
};

/** Which rule needs saying most, when there are two. */
const URGENT: readonly RuleId[] = ['gate', 'bound', 'fortress', 'seal', 'ward', 'echoes', 'fall', 'turn', 'pulse', 'seen', 'wind', 'grip', 'armour', 'ghost', 'punish', 'drain', 'charged', 'mend', 'shift', 'rage', 'hourglass'];
export const byUrgency = (rules: readonly Rule[]): Rule[] => [...rules].sort((a, b) => URGENT.indexOf(a.k) - URGENT.indexOf(b.k));

/** What the banner says now: null when there is nothing to add to the rule itself. */
export function alertFor(t: Trial, key: Key): string | null {
  const { stage, now } = t.piece;
  if (now && stage === 'tell') return `${now.name}  ·  ${now.answer}`;
  if (stage === 'rest') return 'OPEN  ·  STRIKE NOW';
  if (t.gateClosed) return `CLOSED  ·  THROW  ${key('throw')}`;
  if (t.crack?.left) return 'THE GROUND CRACKS  ·  STEP AWAY';
  if (t.echoes.length) return 'ONE HAS A SHADOW  ·  STRIKE THAT ONE';
  if (t.glow > 0) return `JUMP  ${key('up')}`;
  if (t.turning) return `THE FLOOR TURNS  ${t.floorDir > 0 ? '◀' : '▶'}`;
  if (t.warded) return `${STYLES[t.warded].name.toUpperCase()} IS WARDED  ·  SWITCH`;
  if (t.sealed) return `${STYLES[t.sealed].name.toUpperCase()} IS SEALED`;
  if (t.open > 0) return 'OPEN  ·  STRIKE NOW';
  return null;
}
