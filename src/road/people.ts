// Who lives along the road and what they say. Everyone and every line here is a proposal for the owner to change.
// To add someone: a line here, and for a side quest a line in QUESTS (shared/activities.js).
import type { SaveData } from '../../shared/progression.js';
import type { FighterLook } from '../entities/fighterDefs';
import type { Posture } from '../render/postures';
import type { Extra } from './extras';
import type { Body, Cue } from './types';

export type Voice = 'me' | 'kai' | 'narrator' | 'mira' | 'ren' | 'soren';
export type Words = readonly (readonly [Voice, string, Cue?])[];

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
  /** Whether they are there at all. Always, when missing. */
  when?(save: SaveData): boolean;
  /**
   * What they say. `quest:n` is said when the quest's step n (from 0) is theirs to finish, `quest:n?` while the player
   * is still at that step, and `quest:done` afterwards. `idle` is for everything else. A key that ends in
   * `=choice.option` is said instead once that was decided (see choices.ts).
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
  // ------------------------------------------------------------------ 3: The Long Measure
  {
    id: 'unni', name: 'UNNI', region: 2, spot: 0, x: 240, body: 'ren', build: 0.92, scale: 0.7, posture: 'armsFolded', color: '#ffc890',
    look: { skin: '#a86f48', skinShade: '#744628', gi: '#d8a04a', giShade: '#8c6424', pants: '#f0e2c4', pantsShade: '#b49c74', trim: '#a4301c', belt: '#a4301c', beltShade: '#641810', hair: ['#0f0d14', '#26222e', '#4a4452'], iris: '#4a2c18', accent: '#f0e2c4', accentShade: '#b49c74' },
    says: {
      'notice:0': [
        ['me', 'It says CLOSED. PENDING JUDGEMENT. I can read all of it. What is "pending"?'],
        ['kai', 'It means that somebody has not decided yet.'],
        ['me', 'Then why is it closed ALREADY? I had just learned the low one. The one like a boar.'],
        ['kai', 'I will go and ask the person who wrote it.'],
        ['me', 'Ask loudly. I will guard the door. Nobody has come to steal it so far.'],
      ],
      'notice:1?': [['me', 'I am still guarding. A goat came. I let it stay. It was not pending anything.']],
      'notice:1': [
        ['kai', 'It is decided. The Judge wrote one word: inconclusive.'],
        ['me', 'Is that good?'],
        ['kai', 'It means that he looked very carefully, for thirty years, and could not find a reason to close your door.'],
        ['me', 'I could have told him that. I was right here.'],
        ['narrator', 'Unni takes the notice down, folds it twice, and gives it to the goat.'],
      ],
      'notice:done': [['me', 'I can do the low one now. The goat can also do it. The goat is better.']],
      idle: [['me', 'I am small, but I am the guard.']],
    },
  },
  {
    id: 'devika', name: 'DEVIKA', region: 2, spot: 0, x: 690, body: 'mira', posture: 'handsBehind', color: '#ffb08a',
    look: { skin: '#a86f48', skinShade: '#744628', gi: '#a4301c', giShade: '#641810', pants: '#f0e2c4', pantsShade: '#b49c74', trim: '#ffd98a', belt: '#e8842a', beltShade: '#a4501a', accent: '#e8842a', accentShade: '#a4501a', hair: ['#0f0d14', '#26222e', '#4a4452'], streak: '#5a2a1c', iris: '#4a2c18', hands: '#f0e2c4', handsShade: '#b49c74' },
    says: {
      'evidence:0': [
        ['me', 'He stood where you are standing, with a ruler. He watched our third form, once. Then he wrote "old", and nailed the door shut.'],
        ['kai', 'Did he ask you anything?'],
        ['me', 'Which art is best. I said, best for whom? He wrote that down as "no answer".'],
        ['me', 'You carry three. So do not argue with him. Show it. One fight, and all three of them in it, each doing what the others cannot.'],
        ['me', 'He has a clerk who writes everything down. Give it to the clerk. Clerks still read what they write.'],
      ],
      'evidence:1?': [['me', 'All three arts in one fight, and each must land. Not to show off. Because each one is right at a different moment.']],
      'evidence:2?': [['me', 'I heard. The clerk sits in the Hall of Verdicts, after the Birch Hall. Speak slowly. Ink is slow.']],
      'evidence:done': [['me', '"For whom." On an official page. I am going to have it carved over the door, once we have a door again.']],
      idle: [['me', 'I keep the form as it was, and one turn that was not in it. Somebody has to keep both.']],
    },
  },
  {
    id: 'nadya', name: 'NADYA, THE ROOFER', region: 2, spot: 1, x: 420, body: 'mira', build: 1.08, posture: 'easy', color: '#a8d4ff',
    look: { skin: '#f0c8a8', skinShade: '#c08c6c', gi: '#6c7c94', giShade: '#404c60', pants: '#4a3e34', pantsShade: '#2a221c', trim: '#e8d8b8', belt: '#8a5a34', beltShade: '#54341c', accent: '#d8b070', accentShade: '#94723c', hair: ['#7a5a2c', '#c49a50', '#f0d090'], streak: '#f0d090', iris: '#6a9ac8', hands: '#8a6a4a', handsShade: '#54402c' },
    extras: [{ k: 'scarf', color: '#3f6ea8' }],
    says: {
      'grain:0': [
        ['me', 'Mind the loose tile. No, the other loose tile.'],
        ['kai', 'You stand on a roof like a wrestler.'],
        ['me', '...I was one. In the Birch Hall, for eleven years. Then I left for the city, and I did it at night, because I could not think of what to say.'],
        ['me', 'They tell me that Viktor throws a sack of grain now. A SACK. I cannot stop thinking about it.'],
        ['me', 'You are going there. Ask his mother, Baba Zoya, whether somebody who left like that may come back. Do not ask him. He will only make tea.'],
      ],
      'grain:1?': [['me', 'Baba Zoya, in the Birch Hall. Say it was a friend who asked. No. Say it was me.']],
      'grain:2': [
        ['me', 'You saw her. What did she say? Say it exactly.'],
        ['kai', '"The third bed from the stove. I change the sheets every Sunday."'],
        ['narrator', 'Nadya puts down her hammer. It slides all the way to the gutter, and neither of them moves to catch it.'],
        ['me', 'Every Sunday. That is four years of Sundays.'],
        ['me', 'I have this roof to finish first. I will not leave another thing at night. But then I am going home. And that sack had better run.'],
      ],
      'grain:done': [['me', 'Nine more rows of slate. I have told everybody that I am leaving. Everybody! It takes ages. Why did nobody warn me that it was so nice?']],
      idle: [['me', 'A roof is only a floor that somebody else needs.']],
    },
  },
  {
    id: 'zoya', name: 'BABA ZOYA', region: 2, spot: 2, x: 440, body: 'mira', build: 1.12, posture: 'handsBehind', color: '#ffd0d8',
    look: { skin: '#f0c8a8', skinShade: '#c08c6c', gi: '#8a3a4a', giShade: '#54202c', pants: '#3a3e52', pantsShade: '#20232f', trim: '#f0e4d0', belt: '#e8dcc8', beltShade: '#a4987e', accent: '#e8dcc8', accentShade: '#a4987e', hair: ['#8a8890', '#c8c6cc', '#f0eef2'], streak: '#f0eef2', iris: '#6a9ac8', hands: '#f0c8a8', handsShade: '#c08c6c' },
    extras: [{ k: 'scarf', color: '#e8dcc8' }],
    says: {
      'grain:1': [
        ['kai', 'I have a question from someone in the city. She wants to know whether she may come home.'],
        ['me', 'Nadya.'],
        ['kai', 'I had not said who.'],
        ['me', 'Eleven years she left her boots in the doorway. I fell over them every morning. Four years ago I stopped falling. It was terrible.'],
        ['me', 'Tell her this. The third bed from the stove. I change the sheets every Sunday. That is the whole message. She will know what to do with it.'],
      ],
      'grain:2?': [['me', 'The third bed from the stove. Do not make it prettier. She will not believe you if it is pretty.']],
      'grain:done': [['me', 'I have put a pair of boots in the doorway, for practice. Viktor fell over them, and he laughed for the first time since November.']],
      idle: [['me', 'You are thin. Everybody who comes to fight my son is thin. Sit.']],
    },
  },
  {
    id: 'clerk', name: 'THE CLERK, ELEVEN', region: 2, spot: 3, x: 400, body: 'ren', build: 0.94, posture: 'handsBehind', color: '#d8dce8',
    look: { skin: '#e8b890', skinShade: '#b47f5a', gi: '#5a5e6c', giShade: '#343742', pants: '#3a3c46', pantsShade: '#1e2028', trim: '#e8e4d8', belt: '#8c2f2a', beltShade: '#521816', hair: ['#2c1a10', '#5a3a22', '#8c6240'], iris: '#6a5a40', accent: '#e8e4d8', accentShade: '#a09c90', hands: '#2c2e38', handsShade: '#16171d' },
    says: {
      'evidence:2': [
        ['me', 'Evidence? For the defence? There is no form for that. Nobody has ever... Wait. There is a form. It is still in its wrapper.'],
        ['kai', 'One fight. Three arts, and each of them was right once. A teacher in the south asks: best for whom?'],
        ['narrator', 'The pen scratches for a long time. Then it stops.'],
        ['me', 'I have copied out nineteen verdicts. My grandfather taught one of them. I wrote "of no further use", in my best hand, and I did not even slow down.'],
        ['me', 'I shall file this on top. He always reads what is on top. And then, I think, I shall go and look for my grandfather\'s stick.'],
      ],
      'mask:2': [
        ['kai', 'The staff ledger. Is there a page missing?'],
        ['me', 'You must not... How did you know? It was cut with a ruler. Very neat. I have been afraid for a month that they would think it was me.'],
        ['me', 'There is a heading left. "Instructor." And whoever wrote the last entry leaned hard on the pen. If you hold the next page to the lamp...'],
        ['narrator', 'The clerk holds it to the lamp. Four words stand up out of the empty paper: THEY ARE ONLY CHILDREN.'],
        ['me', 'I came here at eleven years old. That is why they call me that. I had wondered whether anybody had noticed.'],
      ],
      'evidence:done': [['me', 'They called me Eleven. I wrote my own name in the margin today. Only small. Only once. It looked well there.']],
      idle: [['me', 'Please do not lean on the verdicts. They are not dry.']],
    },
  },
  {
    id: 'mira', name: 'MIRA', region: 2, spot: 3, x: 670, body: 'mira', posture: 'easy', color: '#f7b9d3', look: { streak: '#8a48e0' },
    says: {
      'mask:0': [
        ['me', 'There is one place in this hall that hums. There, by the staff ledger. Somebody stood on that stone for a whole night, not long ago, and could not decide something.'],
        ['kai', 'The one with the bone mask. They were at the Iron Pass before me, and on the Terraces.'],
        ['me', 'Then you are following someone who is trying very hard not to be followed. I could hear more, but you are too loud.'],
        ['kai', 'I have not said anything.'],
        ['me', 'You take every blow as if it were owed to you. Win once without being hurt so much. Listen first. Then come back, and ask the clerk what is missing.'],
      ],
      'mask:1?': [['me', 'A quieter fight. Guard, step away, wait. You will be surprised how much people say just before they swing.']],
      'mask:2?': [['me', 'Better. I can hear the floor again. Now ask the clerk about the staff ledger. Kindly. That is a frightened hand.']],
      'mask:3': [
        ['kai', 'A page was cut out. All that is left is a heading, "Instructor", and four words pressed through from the page before.'],
        ['me', 'Which four?'],
        ['kai', '"They are only children."'],
        ['narrator', 'Mira puts her palm on the stone. She leaves it there for some time.'],
        ['me', 'So that was the night. Somebody who belonged here stood on this stone, and stopped belonging.'],
        ['kai', 'I thought they had come to our village to take something.'],
        ['me', 'Perhaps they were looking for someone to give it back to. Do not chase them, Kai. Leave a lamp on.'],
      ],
      'mask:done': [['me', 'It still hums there. It is not an unhappy sound. It is somebody making up their mind.']],
      idle: [
        ['me', 'Put your hand on the floor. Do you feel it? No, you would not. There is nothing. It is the only place on this road that does not hum at all.'],
        ['kai', 'Is that bad?'],
        ['me', 'It is what "perfect" sounds like, I think. I would rather have the noise.'],
      ],
    },
  },
];
