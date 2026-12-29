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
  // ------------------------------------------------------------------ 2: The River of Blades
  {
    id: 'mali', name: 'MALI, THE CAMP COOK', region: 1, spot: 0, x: 330, body: 'mira', build: 1.02, posture: 'easy', color: '#ffb7a0',
    look: { skin: '#d29a6e', skinShade: '#99653f', gi: '#c8506a', giShade: '#7e2a3e', pants: '#3c4a6a', pantsShade: '#222c44', trim: '#ffe0a8', belt: '#f0c050', beltShade: '#a07a24', accent: '#f0c050', accentShade: '#a07a24', hair: ['#0f0d14', '#26222e', '#4a4452'], hands: '#d29a6e', handsShade: '#99653f' },
    says: {
      'song:0': [
        ['me', 'Bowls are there, rice is there. Kru Somchai says half. I say he has never cooked.'],
        ['narrator', 'She hums while she stirs. It is a short tune, and it stops in the middle, like a step that is not there.'],
        ['kai', 'What is that?'],
        ['me', 'An old man taught it to me, two years ago. Grey guards on both sides of him. They stopped one night to eat. He asked THEM if they had had enough.'],
        ['me', 'He said it was one verse, and the next was for whoever fed him next. They went on by boat. Ask Mang Isko, down on the shore.'],
      ],
      'song:1?': [['me', 'Mang Isko, on the Boat Shore. He builds the boats, so they had to stop there. Hum it to him. You are flat, but he will know it.']],
      'song:done': [['me', 'So it was for his student. I have been singing it to the rice for two years. I shall go on. The rice likes it.']],
      idle: [['me', 'Sit down. Nobody has ever found anything out while hungry.']],
    },
  },
  {
    id: 'lungdam', name: 'LUNG DAM, THE DRUMMER', region: 1, spot: 0, x: 650, body: 'masterKarate', build: 0.94, posture: 'handsBehind', color: '#ffd27a',
    look: { skin: '#a86f48', skinShade: '#744628', gi: '#e8dcc0', giShade: '#a89a78', pants: '#5a3a6a', pantsShade: '#352042', trim: '#d8a03a', belt: '#b8402c', beltShade: '#6e2216', accent: '#e8dcc0', accentShade: '#a89a78', hair: ['#4c4a52', '#8c8a92', '#c8c6cc'] },
    extras: [{ k: 'moustache', color: '#c8c6cc' }],
    says: {
      'drum:0': [
        ['me', 'Forty years I have played for the fights. When they speed up, I speed up. When they are afraid, I am loud.'],
        ['me', 'You know what I am tired of? One fighter, one song. From the first bell to the last. I could do it asleep. I have done it asleep.'],
        ['kai', 'I have three teachers. Three songs, maybe.'],
        ['me', 'Then do not play them one after another! Change in the middle, while your hands are still landing. Twice in one fight. Then come and tell an old man about it.'],
      ],
      'drum:1?': [['me', 'In the MIDDLE of the combo. Hit, change, hit. Twice in one fight. If the drummer is not surprised, it does not count.']],
      'drum:2': [
        ['me', 'Say nothing. I had it from a boy who had it from a boatman. In the middle of the combo. Twice.'],
        ['kai', 'It felt like falling, and then the floor was there after all.'],
        ['me', 'That is the beat, young man. It is always there. You only have to dare to step where you cannot hear it yet.'],
        ['me', 'Tonight I play something new. They are going to hate it.'],
      ],
      'drum:done': [['me', 'They hated it. Kru Somchai asked for it again.']],
      idle: [['me', 'Listen before you hit. It is good advice for drums as well.']],
    },
  },
  {
    id: 'isko', name: 'MANG ISKO, THE BOATBUILDER', region: 1, spot: 1, x: 460, body: 'kaen', build: 1.04, posture: 'armsFolded', color: '#a8e0ff',
    look: { skin: '#a86f48', skinShade: '#744628', gi: '#3f7a8c', giShade: '#234854', pants: '#c8b48c', pantsShade: '#88785a', trim: '#f0e4c4', belt: '#8a5a34', beltShade: '#54341c', accent: '#8a5a34', accentShade: '#54341c', hair: ['#4c4a52', '#8c8a92', '#c8c6cc'], hands: '#a86f48', handsShade: '#744628' },
    extras: [{ k: 'brim', color: '#d8c088', band: '#7a5a34' }],
    says: {
      'song:1': [
        ['narrator', 'Kai hums what Mali taught him. The hammer stops.'],
        ['me', 'Where did you get the front of my song?'],
        ['kai', 'At the Riverside Camp. She only has the front.'],
        ['me', 'And I only have the middle. He sat on that hull for an hour. I was mending it and I was angry, because it was the Order\'s boat. He said: then mend it well, and be angry afterwards.'],
        ['me', 'It goes like this. ...There. After that he looked up at the hills. Ibu Ratna, on the Terraces. She has ears like a cat.'],
      ],
      'song:2?': [['me', 'Up to the Terraces, to Ibu Ratna. And do not whistle it on the water. You will get somebody else\'s wind.']],
      'song:done': [['me', 'A whole song. I shall have to build a longer boat, or I will be home before it is finished.']],
      idle: [['me', 'Ligaya hits things with sticks until they learn. I hit things with a hammer until they float.']],
    },
  },
  {
    id: 'ratna', name: 'IBU RATNA, THE RICE GROWER', region: 1, spot: 2, x: 320, body: 'mira', build: 1.06, posture: 'handsBehind', color: '#c8f0a0',
    look: { skin: '#a86f48', skinShade: '#744628', gi: '#5a7a3c', giShade: '#344a20', pants: '#7a4a2c', pantsShade: '#4a2a16', trim: '#f0d890', belt: '#e0a840', beltShade: '#94702c', accent: '#e0a840', accentShade: '#94702c', hair: ['#4c4a52', '#8c8a92', '#c8c6cc'], hands: '#a86f48', handsShade: '#744628' },
    extras: [{ k: 'brim', color: '#e0c880', band: '#8a6a3a' }],
    says: {
      'song:2': [
        ['me', 'Do not start at the beginning, I heard you coming up the hill. You want the third verse.'],
        ['kai', 'You have the ending?'],
        ['me', 'That is what I asked him. He laughed so hard that a guard had to hold him up. No. I have the third verse. It leans forward, listen.'],
        ['narrator', 'It does lean. It stops with one foot in the air.'],
        ['me', 'He said a boy would come for it. Thin, stubborn, always late. You are not him. But one like that went past this morning, toward the temple.'],
      ],
      'song:3?': [['me', 'The thin one. At the Drowned Temple, glaring at the water as if it owed him money.']],
      'water:0': [
        ['me', 'You see my terraces? They ought to be mirrors. Nine days, and they are mud.'],
        ['me', 'All our water comes down through the old temple. The Order shut the gate there. So the temple drowns and the rice dries, and nobody is served.'],
        ['kai', 'Who is guarding the gate?'],
        ['me', 'The one who speaks with two voices. If it opens, come back up and tell me. I would like to be sitting down.'],
      ],
      'water:1?': [['me', 'The gate is in the Drowned Temple. Rice does not shout, young man, but it does not wait either.']],
      'water:1': [
        ['me', 'Hush. Listen.'],
        ['narrator', 'It is a very small sound, and it comes from every step of the hill at once.'],
        ['kai', 'The gate is open.'],
        ['me', 'I know. It was the one with two voices who turned the wheel. Then sat down in the ditch, and cried, and asked me whose water it was.'],
        ['me', 'I said: whoever is next down the hill. Here. Take this. By the harvest you will be somewhere cold.'],
      ],
      'water:done': [['me', 'Look. The mountain is back in the water. Pak Surya is unbearable about it.']],
      idle: [['me', 'Water goes down the hill one neighbour at a time. It is the oldest agreement we have.']],
    },
  },
  {
    id: 'ren', name: 'REN', region: 1, spot: 3, x: 440, body: 'ren', posture: 'armsFolded', color: '#7fe3d8', look: { wayfinder: true, streak: '#2aa5b8' },
    says: {
      'song:3': [
        ['kai', 'Ren. Three people on this river asked me to give you something.'],
        ['narrator', 'Kai hums it. The first verse, then the second. At the third, Ren sits down on the wet stone.'],
        ['me', 'That is his. That is... They had guards on him. He was a prisoner, and he was giving LESSONS?'],
        ['kai', 'One verse at every stop. He said a boy would come for it.'],
        ['me', 'Two years. I looked for tracks and papers and names. I never thought to ask anybody what they were singing.'],
        ['me', 'It still has no ending. That is so like him. ...Once more. From the top. You were flat.'],
      ],
      'song:done': [['me', 'I am not humming.'], ['narrator', 'He is humming.']],
      idle: [['me', 'I count exits when I am nervous. This place has one, and it is under water.']],
    },
  },
];
