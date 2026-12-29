// Who lives along the road and what they say. Everyone and every line here is a proposal for the owner to change.
// To add someone: a line here, and for a side quest a line in QUESTS (shared/activities.js).
import type { FighterLook } from '../entities/fighterDefs';
import type { Posture } from '../render/postures';
import type { Extra } from './extras';
import type { Body } from './types';

export type Voice = 'me' | 'kai' | 'narrator';
export type Words = readonly (readonly [Voice, string])[];

export interface Person {
  id: string;
  name: string;
  region: number;
  /** Which of the region's four places, and how far along it. */
  spot: number;
  x: number;
  body: Body;
  build?: number;
  /** Children are smaller. */
  scale?: number;
  posture: Posture;
  look: Partial<FighterLook>;
  extras?: readonly Extra[];
  color: string;
  /**
   * What they say. `quest:n` is said when the quest's step n (from 0) is theirs to finish, `quest:n?` while the player
   * is still at that step, and `quest:done` afterwards. `idle` is for everything else.
   */
  says: Readonly<Record<string, Words>> & { idle: Words };
}

export const PEOPLE: readonly Person[] = [
  {
    id: 'tomo', name: 'TOMO, THE GARDENER', region: 0, spot: 0, x: 430, body: 'masterKarate', build: 0.92, posture: 'handsBehind', color: '#c9e8a0',
    look: { gi: '#6c7a4a', giShade: '#414a2a', pants: '#7a6a50', pantsShade: '#4a3f2e', trim: '#d8cfa8', belt: '#4a3f2e', beltShade: '#2c251a', hair: ['#8a8890', '#c8c6cc', '#f0eef2'] },
    extras: [{ k: 'brim', color: '#d8bf80', band: '#8a6a3a' }],
    says: {
      'letter:0': [
        ['me', 'You are going up to the Winter Hall? Then you have better knees than I do.'],
        ['me', 'My granddaughter Ji-woo teaches the small ones there. I have written to her four times. I have posted none of them.'],
        ['kai', 'Why not?'],
        ['me', 'The first three were advice. This one only says that the plum tree flowered. Will you take it?'],
        ['kai', 'I will put it in her hand.'],
      ],
      'letter:1?': [['me', 'The Winter Hall, two gates along. She is the one who laughs at her own students. Kindly.']],
      'letter:done': [['me', 'She wrote back. It is all advice. I have read it eleven times.']],
      idle: [['me', 'Master Arakawa bows to the floor. I am the one who sweeps it. We get along.']],
    },
  },
  {
    id: 'bo', name: 'LITTLE BO', region: 0, spot: 1, x: 650, body: 'ren', build: 0.92, scale: 0.72, posture: 'easy', color: '#ffc27a',
    look: { gi: '#d8783a', giShade: '#8c451c', pants: '#4a5a7a', pantsShade: '#2a3650', trim: '#ffe0a0', belt: '#7a2c24', beltShade: '#451510', hair: ['#0f0d14', '#26222e', '#4a4452'], iris: '#5a3a24', accent: '#ffe0a0', accentShade: '#b89a5c' },
    says: {
      'parry:0': [
        ['me', 'Are you the one who fought the man in the mask? Did you really turn his fist away? With your ARM?'],
        ['kai', 'Once or twice.'],
        ['me', 'Master Lin says nobody can do it on purpose. She says it to make us try.'],
        ['me', 'Do it twice in one fight. A real one! Then come back and tell me what it felt like.'],
      ],
      'parry:1?': [['me', 'Twice! In one fight! Tap the guard just as the hit lands. Or hit them while they are swinging. Master Lin counts both.']],
      'parry:2': [
        ['me', 'You did it! I can tell. You are standing differently.'],
        ['kai', 'It is quiet. For half a breath nobody is attacking anybody.'],
        ['me', 'Quiet. Huh. I thought it would be loud.'],
        ['me', 'I am going to be quiet all day. Starting... now.'],
      ],
      'parry:done': [['me', '...'], ['narrator', 'Bo is being quiet. It is clearly very difficult.']],
      idle: [['me', 'I am not allowed past the round gate until I can stand still. I have been here since breakfast.']],
    },
  },
  {
    id: 'jiwoo', name: 'JI-WOO', region: 0, spot: 2, x: 440, body: 'mira', posture: 'easy', color: '#bfe0ff',
    look: { gi: '#8fb2e2', giShade: '#5474a4', pants: '#f0ece2', pantsShade: '#a8a294', trim: '#3a62b8', belt: '#3a62b8', beltShade: '#1f3a74', accent: '#8fb4ec', accentShade: '#5476ac', hair: ['#2a160e', '#5c3622', '#94603c'], streak: '#94603c' },
    says: {
      'letter:1': [
        ['kai', 'Ji-woo? I have a letter from the Sunset Dojo.'],
        ['me', 'From Grandfather? He has never once written. What did I do wrong?'],
        ['narrator', 'She reads it. It takes a long time for a letter of one line.'],
        ['me', '"The plum tree flowered." That is all. That is... No, that is everything. He planted it the week I left.'],
        ['me', 'Thank you for carrying it carefully. You can tell a lot about a fighter from how they carry paper.'],
      ],
      'letter:done': [['me', 'I am writing back. I have filled three pages with advice about pruning.']],
      idle: [['me', 'Mind the ice by the door. Everyone who visits remembers this hall for the kicks or for the ice.']],
    },
  },
  {
    id: 'marta', name: 'MARTA, THE CARTER', region: 0, spot: 3, x: 470, body: 'mira', build: 1.08, posture: 'armsFolded', color: '#ffb0a0',
    look: { skin: '#d29a6e', skinShade: '#99653f', gi: '#8a4a3a', giShade: '#542a20', pants: '#4a4438', pantsShade: '#2a261e', trim: '#e8c890', belt: '#c89a3c', beltShade: '#7a5a1c', accent: '#6a5a40', accentShade: '#403622', hair: ['#3a2012', '#6a4226', '#a06c42'], streak: '#a06c42' },
    extras: [{ k: 'headband', color: '#e8c890' }],
    says: {
      'pass:0': [
        ['me', 'Eleven days! Eleven days I have sat in front of that gate with a cart full of onions.'],
        ['kai', 'Did you ask the Gatekeeper to let you through?'],
        ['me', 'Every morning. "Nothing passes." I said, they are onions. "Nothing passes." You cannot reason with a door.'],
        ['me', 'The village on the other side has had no market since. If you get that gate open, come and tell me first. I will be here. So will the onions.'],
      ],
      'pass:1?': [['me', 'Three seals first, they say. Well, go on. The onions are not getting younger.']],
      'pass:1': [
        ['me', 'I saw. The bar is lying in the grass like a stick.'],
        ['kai', 'The road is open. For everyone.'],
        ['me', 'You know who helped me turn the cart around? The Gatekeeper. Asked me what onions cost. Has not bought one in six years.'],
        ['me', 'Here. For the road. No, it is not an onion.'],
      ],
      'pass:done': [['me', 'First market tomorrow. The Gatekeeper is carrying the sacks. Badly.']],
      idle: [['me', 'Roads are for going along. It is the only thing they are for.']],
    },
  },
];
