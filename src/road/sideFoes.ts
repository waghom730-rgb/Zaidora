// Opponents off the road: Devran's lessons and the hidden shrine of Chapter 1. Every line is a proposal for the owner to change.
import { INSTRUCTOR } from '../entities/fighterDefs';
import { KITS } from './kits';
import type { Foe } from './types';

const devran = { name: 'DEVRAN', from: 'THE VILLAGE', art: 'A LESSON', place: 'The Sunset Dojo', body: 'masterKarate', look: INSTRUCTOR.look, ui: '#a9c4ea' } as const;

const echo = {
  name: 'THE ECHO', from: 'THE HIDDEN SHRINE', art: 'JOINED PATHS', place: 'Under the Old Shrine', power: 'What Was Left Here', body: 'stranger', ui: '#bfe8ff',
  look: { gi: '#9fc4d4', giShade: '#5c8296', pants: '#86aabb', pantsShade: '#4c6f80', trim: '#e8fbff', belt: '#d8f4ff', beltShade: '#8fb4c4', accent: '#b8e4f2', accentShade: '#6a98aa', mask: '#eafcff', iris: '#ffffff', hands: '#c4e4ee', handsShade: '#7ea4b4' },
} as const;

export const SIDE_FOES: readonly Foe[] = [
  {
    ...devran, id: 'devranChange', power: 'Dragon Fist', kit: KITS.straight, temper: { aggression: 0.7, jumpiness: 0.1 }, hp: 90,
    rules: [{ k: 'ward' }],
    before: [['foe', 'Three arts answered you, and you still walk as if you had one. Hit me the same way for long enough and I will stop feeling it.']],
    after: [['foe', 'There. You changed before I made you.']],
    lost: 'You stayed in one art. When my ward lights up, switch and hit me with another.',
    lesson: 'An art is a tool. Put it down when the work changes.',
  },
  {
    ...devran, id: 'devranHold', power: 'Dragon Fist', kit: KITS.wrestler, temper: { aggression: 0.6, retreat: 0.4 }, hp: 90,
    rules: [{ k: 'gate', every: 360, hold: 200 }],
    before: [['foe', 'A closed guard is not the end of a talk. When I close, come closer, and take hold.']],
    after: [['foe', 'Good. You did not knock harder. You opened it.']],
    lost: 'Blows slide off a closed stance. Step in and throw me.',
    lesson: 'What cannot be struck can be held.',
  },
  {
    ...devran, id: 'devranAnswer', power: 'Dragon Fist', kit: KITS.straight, temper: { aggression: 0.9, punish: 1.4 }, hp: 100,
    rules: [{ k: 'punish', damage: 1.4 }],
    before: [['foe', 'Last one. I will punish every blow you begin in anger. Let me speak first, then answer.']],
    after: [
      ['foe', 'I have nothing more to teach you in this yard. There is a stair behind the old shrine. I never told you, because you never asked who carved it.'],
    ],
    lost: 'You struck while I was striking. Guard, or parry, and then it is your turn.',
    lesson: 'The second word is often the stronger one.',
  },
  {
    ...echo, id: 'echoDragon', kit: KITS.straight, hp: 110, temper: { aggression: 0.8, evade: 0.8 },
    rules: [{ k: 'bound', by: 'coiledDragon', open: 420, energy: 0.16 }],
    before: [['foe', 'You joined two arts once, and thought it was an accident. Do it again. Nothing else will reach me here.']],
    after: [['foe', 'The coil, and then the fist. Now it is yours, and not your luck.']],
    lost: 'One art slides off me. Land a blow, change art in the middle of it, and strike before the change is over.',
    lesson: 'What you did once by chance, do again on purpose.',
  },
  {
    ...echo, id: 'echoWheel', kit: KITS.serpent, hp: 125, temper: { aggression: 0.8, evade: 0.8 },
    rules: [{ k: 'bound', by: 'monsoonWheel', open: 420, energy: 0.16 }],
    before: [['foe', 'The rain does not choose between falling and turning. Show me both in one breath, or go home dry.']],
    after: [['foe', 'Yes. That is how the season comes: all at once.']],
    lost: 'Land a blow, turn from one art into the other, and leap before the turn is over.',
    lesson: 'Two movements become one when neither waits for the other.',
  },
  {
    ...echo, id: 'echoTempest', from: 'THE THIRTY SEALS', kit: KITS.straight, hp: 110, temper: { aggression: 0.95, evade: 0.8, punish: 1.1 },
    rules: [{ k: 'bound', by: 'dragonTempest', open: 420, energy: 0.32 }],
    before: [['foe', 'Two masters stand in you, and each is waiting for the other to go first. Let neither. Let the storm.']],
    after: [['foe', 'It burned, and you put it out yourself. That was the trial. The fire was only the door.']],
    lost: 'Fill your energy, land a heavy blow, change between Karate and Kalaripayattu, and let go of everything at once.',
    lesson: 'A storm is not strong because it is loud. It is strong because it ends.',
  },
  {
    ...echo, id: 'echo', art: 'ALL THREE ARTS', kit: KITS.serpent, styles: ['kalaripayattu', 'karate', 'capoeira'], temper: { aggression: 1, evade: 1.3, retreat: 1.1 }, hp: 130,
    rules: [],
    phases: [
      { at: 1, title: 'THE ECHO', rules: [{ k: 'shift', every: 420 }] },
      { at: 0.5, title: 'IT FORGETS ITS SHAPE', rules: [{ k: 'ghost' }, { k: 'shift', every: 300 }] },
    ],
    before: [['foe', 'Everyone who ever trained here left a little of it in the stone. Come and see how much of you is already ours.']],
    after: [['foe', 'That last step was not ours. Keep it. Nobody else has walked it.']],
    lost: 'You looked for me where I was. I change when the drum turns: watch how I stand.',
    lesson: 'You are made of your teachers, and of one thing more.',
  },
];
