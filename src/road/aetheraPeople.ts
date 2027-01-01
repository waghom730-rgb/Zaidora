// Who lives in Aethera, and what can be examined there. The quests they belong to are in shared/aethera.js.
// The names Soren, Elira and Tavi, and the words of the fourth record, are the owner's; the other lines are proposals.
import { ECHOES, QUESTS, beaten, type SaveData } from '../../shared/progression.js';
import type { Person, Voice, Words } from './people';

/** Something to look at rather than somebody to talk to. It says things the same way. */
export interface Thing {
  id: string;
  name: string;
  /** The place it is in, by id (see grounds.ts). */
  at: string;
  x: number;
  kind: 'stone' | 'broken' | 'bell' | 'shelf' | 'mark' | 'door' | 'device' | 'post' | 'flower' | 'sash';
  color: string;
  /** Goes through to a hidden place, or back from it. */
  leads?: string;
  /** Can be put on and taken off again. */
  sash?: string;
  /** Asks for a decision once it has been heard (see choices.ts). */
  decides?: string;
  when?(save: SaveData): boolean;
  says: Person['says'];
}
export type Dweller = Omit<Person, 'region' | 'spot'> & { at: string };

const LIGHT = { skin: '#e8b890', skinShade: '#b47f5a' };
const TAN = { skin: '#d29a6e', skinShade: '#99653f' };
const BROWN = { skin: '#a86f48', skinShade: '#744628' };
const DEEP = { skin: '#7a4a30', skinShade: '#4c2a1a' };
const BLACK: [string, string, string] = ['#0f0d14', '#26222e', '#4a4452'];
const GREY: [string, string, string] = ['#4c4a52', '#8c8a92', '#c8c6cc'];
const WHITE: [string, string, string] = ['#8a8890', '#c8c6cc', '#f0eef2'];

const FOURTH: Words = [
  ['narrator', 'The walls stop whispering. One voice is left. It has been waiting its turn for a very long time.'],
  ['me', 'The alliance believed the seals would protect the world.'],
  ['me', 'The messenger believed he could control them.'],
  ['me', 'But both misunderstood what was buried beneath them.'],
  ['mira', 'Who is that?'],
  ['soren', "I don't know."],
  ['ren', 'You said you had studied the original records.'],
  ['soren', 'I studied what survived.'],
  ['me', 'When the fourth record is found, the first betrayal will finally be understood.'],
  ['kai', 'Then we find the fourth record.'],
  ['soren', 'Be careful. The last people who searched for it never returned.'],
  ['narrator', 'Far above, for the first time in nine years, somebody in the market calls somebody else by name.'],
];

/** When someone is there, or something can be found. */
const over = (quest: string) => (s: SaveData): boolean => (s.quests[quest] ?? 0) >= QUESTS.find((q) => q.id === quest)!.steps.length;
const told = over(ECHOES.id);
const chose = (choice: string, ...options: string[]) => (s: SaveData): boolean => options.includes(s.choices[choice]);

export const DWELLERS: readonly Dweller[] = [
  {
    id: 'aldric', name: 'ALDRIC, GATE GUARD', at: 'gate', x: 900, body: 'masterKarate', posture: 'armsFolded', color: '#c8d4e8',
    look: { ...LIGHT, gi: '#4a5a78', giShade: '#28344a', pants: '#34383f', pantsShade: '#1c1f24', trim: '#c8d4e8', belt: '#8a7a4c', beltShade: '#4e4428', hair: GREY },
    says: {
      'echoes:0': [
        ['me', 'Names? No. No. You are not in the book. Nobody is coming today. Nobody has come for... Is it autumn?'],
        ['kai', 'It is nearly spring.'],
        ['me', 'Is it. Well. Rules are rules, you cannot... Teren? Teren, is that you? You have grown a...'],
        ['kai', 'My name is Kai. Who is Teren?'],
        ['me', 'Who is who? You are not in the book, sir. But I do not think I am in it either. Go in. Ask for the man who writes things down.'],
      ],
      'echoes:1?': [['me', 'The market is straight ahead. Ask for the man who writes things down. I forget why.']],
      'deliveries:1': [
        ['me', 'A parcel? For me? It is gloves. My size. There is a note. "You said your hands were cold."'],
        ['me', 'I do not know who I said that to. Thank the boy. Tell him my hands are warm.'],
      ],
      'echoes:done': [['me', 'Teren was my son. He is a grown man now, and he lives four streets away. I have been saluting him every morning for nine years.']],
      idle: [['me', 'Good day. Have we met? Do not be offended. I ask my wife the same thing.']],
    },
  },
  {
    id: 'soren', name: 'ELDER SOREN', at: 'market', x: 930, body: 'masterKarate', build: 0.9, posture: 'handsBehind', color: '#e8dcb8',
    look: { ...TAN, gi: '#6c5a78', giShade: '#40344a', pants: '#4a4450', pantsShade: '#28242c', trim: '#e8dcb8', belt: '#b89a5c', beltShade: '#6e5830', hair: WHITE },
    extras: [{ k: 'beard', color: '#e0dee4', long: true }],
    says: {
      'echoes:1': [
        ['me', 'I am the last historian of Aethera, and I am busy. Whoever sent you, tell them I have already forgotten it.'],
        ['ren', 'Then why is your sleeve covered in writing?'],
        ['me', 'Because paper can be corrected. Every night the books change. I wake, and a street has always been empty. A sleeve they have not thought of yet.'],
        ['mira', 'We were sent a voice, in a cylinder. It said they have already started forgetting.'],
        ['me', 'Then it is older than I am, and it was right. Three people here still hold on to something. One by habit, one by bruises, one by hiding.'],
        ['me', 'Follow the paths to them. I do not trust you. I have simply run out of people I do.'],
      ],
      'keeping:0': [
        ['me', 'You are looking at the floor. Nobody looks at the floor. What do you see?'],
        ['ren', 'Footprints. When I stop looking directly at them.'],
        ['me', 'Books forget, because somebody makes them. But nobody has thought of the floors! Four places, then. The courtyard, the district, the palace, the archive. See what each of them has kept, and tell me before I sleep.'],
      ],
      'keeping:1?': [['me', 'The courtyard first. Something was taught there, in some order. Shut your eyes a little.']],
      'keeping:2?': [['me', 'The Fallen District. Somebody walked in, and four hundred people walked out.']],
      'keeping:3?': [['me', 'The palace, when they let you in. That hall is far too large for one captain.']],
      'keeping:4?': [['me', 'The archive. If they wrote their lie there, then they stood there while they wrote it.']],
      'keeping:5': [
        ['kai', 'A pupil. An order. A child. And a captain who said no.'],
        ['me', 'Four rooms, and in each of them one person missing. Always cut out along the edge, always by the same steady hand.'],
        ['mira', 'We never saw a face.'],
        ['me', 'No. But now we know that there is one. I have it all on my sleeve. Both sleeves. My wife will be delighted.'],
      ],
      'echoes:2?': [['me', 'The waystone, where the paths part. Read all of it. People never read all of it.']],
      'echoes:3?': [['me', 'The courtyard, the fallen district, the forest. In any order you like. They will not remember which was first.']],
      'echoes:4?': [['me', 'The captain of the guard keeps the palace. She is not a wicked woman. She has only been told that everything is in order.']],
      'warrior:1?': [['me', 'A crescent and one stroke? That is a warrior\'s mark, from before the city. There was a shrine to such people in the forest, off the path.']],
      'echoes:done=record.read': [['me', 'They played it three times. Now they queue at my door and bring me things they remember. I have run out of sleeves, and I have never been so happy.']],
      'echoes:done=record.keep': [['me', 'Which record? I have no record. You see? I told you that I should be terrible at this. It is under the flour.']],
      'echoes:done': [['me', 'I have bought new paper. A great deal of it. My wife says I may have the sleeve washed.']],
      idle: [['me', 'If I ask who you are, answer slowly. I am writing it on my arm.']],
    },
  },
  {
    id: 'ilsa', name: 'ILSA', at: 'market', x: 330, body: 'mira', posture: 'easy', color: '#ffc8b0',
    look: { ...LIGHT, gi: '#a85a4c', giShade: '#683028', pants: '#5a4a44', pantsShade: '#322824', trim: '#f0d8b0', belt: '#5a4a44', beltShade: '#322824', accent: '#a85a4c', accentShade: '#683028', hair: ['#5a2a14', '#944a24', '#c87c48'], streak: '#c87c48' },
    says: {
      'brother:0': [
        ['me', 'Please. I set the table for two this morning. I live alone. I have always lived alone.'],
        ['mira', 'But you set it for two.'],
        ['me', 'And there is a coat that does not fit me. I think I have a brother. I think he went to the empty district to look at something, and I think I let him.'],
        ['kai', 'We will look for him.'],
        ['me', 'You do not know his name. I am so sorry. Neither do I.'],
      ],
      'brother:0@mira': [
        ['me', 'Please. I set the table for two this morning. I live alone. I have always lived alone.'],
        ['mira', 'Hum something. Anything you hum when you cook.'],
        ['narrator', 'Ilsa hums. It is half of a tune: every second line is missing, with a space left where it should be.'],
        ['mira', 'You are leaving room for somebody. You have been singing with a brother, and you have not stopped.'],
        ['me', 'A brother. Yes. He went to the empty district. Oh, I let him go.'],
      ],
      'brother:1?': [['me', 'The empty district, past the three paths. He would be tall. I think I had to look up.']],
      'brother:2': [
        ['me', 'A wooden bird. The wing is on crooked. He always put the... DARO! His name is Daro!'],
        ['narrator', 'She says it eleven times, to be certain. Then she writes it over the door, where it cannot be tidied away.'],
      ],
      'brother:done': [['me', 'He burned the soup. I have never been so happy to eat anything.']],
      idle: [['me', 'Bread, still warm. I baked for two again. I do not know why I do that.']],
    },
  },
  {
    id: 'bram', name: 'BRAM, RETIRED SOLDIER', at: 'market', x: 590, body: 'kaen', build: 1.1, posture: 'armsFolded', color: '#d8c49a',
    look: { ...TAN, gi: '#5c6448', giShade: '#343a26', pants: '#4a4438', pantsShade: '#2a261e', trim: '#d8c49a', belt: '#6a4a30', beltShade: '#3c2818', hair: GREY, hands: '#6a4a30', handsShade: '#3c2818' },
    extras: [{ k: 'moustache', color: '#a8a6ac' }, { k: 'scar', color: '#e0a888' }],
    says: {
      'oldSoldier:0': [
        ['me', 'Thirty years a soldier, and I cannot tell you one battle. But throw something at me.'],
        ['ren', 'I would rather not.'],
        ['me', 'Ha! The hands still know. Wait until you see the blow leave, then meet it. Do that three times in one fight, and come and tell me what it felt like.'],
      ],
      'oldSoldier:1?': [['me', 'Three, in one fight. Do not guess. See it leave.']],
      'oldSoldier:2': [
        ['me', 'I can see it on you. You stopped being in a hurry.'],
        ['me', 'I taught that to a boy at the south wall, in the rain. There. THERE. That is one battle. That one is mine.'],
      ],
      'southWall:0': [
        ['me', 'It comes back in pieces, now that it has started. A wall. Rain. A boy. And then nothing at all, like a page torn out.'],
        ['ren', 'Where was the wall?'],
        ['me', 'Under your feet. They pulled it down and put a market on it. But a place is stubborn. Shut your eyes here and see whether it says anything to you.'],
      ],
      'southWall:1?': [['me', 'The wall ran right through here. If you can see things that are not there any more, now would be the time.']],
      'southWall:done=bram.tell': [['me', 'I went. He is taller than I am. I said I was sorry about the rain, and he said, "You are late, sergeant," and put the kettle on.']],
      'southWall:done=bram.send': [['me', 'He told me himself. All of it. He was not even angry. That was worse. We are building a wall together, a small one. For tomatoes.']],
      'southWall:done=bram.keep': [['me', 'The south wall. In the rain. A fine boy. I do wonder what became of him. It is odd: you always look away when I say that.']],
      'oldSoldier:done': [['me', 'The south wall. In the rain. I tell it to everyone. Sit down, I shall tell it to you.']],
      idle: [['me', 'Do not ask me about the war. Not because it hurts. Because I would like to know as well.']],
    },
  },
  {
    id: 'tavi', name: 'TAVI', at: 'market', x: 1110, body: 'ren', scale: 0.8, posture: 'easy', color: '#ffe08a',
    look: { ...BROWN, gi: '#c8843c', giShade: '#7e4e1c', pants: '#3c5a64', pantsShade: '#20343c', trim: '#ffe08a', belt: '#3c5a64', beltShade: '#20343c', accent: '#c8843c', accentShade: '#7e4e1c', hair: BLACK },
    extras: [{ k: 'cap', color: '#3c5a64', band: '#ffe08a' }],
    says: {
      'deliveries:0': [
        ['me', 'Are you fast? You look fast. I have three parcels and everybody keeps forgetting they ordered them.'],
        ['ren', 'Then how do you know where they go?'],
        ['me', 'I do not read the labels. The labels change. I remember the DOORS. Take the gate guard\'s, and Nessa\'s at the three paths. I will do the third.'],
      ],
      'deliveries:1?': [['me', 'The gate first! He complains about his hands and then forgets that he did.']],
      'deliveries:2?': [['me', 'Nessa is at the three paths. She weaves. It is the soft parcel.']],
      'deliveries:3': [
        ['kai', 'You said there were three parcels.'],
        ['me', 'The third is for the Fallen District. Number nine. I go every day. Nobody is ever in, so I bring it back.'],
        ['mira', 'What is in it?'],
        ['me', 'I opened it once. It is a cap like mine. There is a note, and it says "for Tavi". I think I used to live there.'],
        ['narrator', 'Nobody finds anything to say. Ren sits down on the step beside him. After a while they are both eating the same apple.'],
      ],
      'deliveries:done': [['me', 'I put number nine\'s key on a string. Ren showed me the knot. It does not come undone.']],
      idle: [['me', 'Mind your backs! Oh, it is only you. Mind your backs anyway!']],
    },
  },
  {
    id: 'nessa', name: 'NESSA, THE WEAVER', at: 'paths', x: 340, body: 'mira', build: 1.04, posture: 'handsBehind', color: '#b8e0c8',
    look: { ...DEEP, gi: '#3c7464', giShade: '#1e4238', pants: '#e0d4b8', pantsShade: '#9c9074', trim: '#e8c878', belt: '#a84c5c', beltShade: '#662a36', accent: '#3c7464', accentShade: '#1e4238', hair: GREY, streak: '#e8c878' },
    says: {
      'deliveries:2': [
        ['me', 'Wool! I have been waiting for this. Have I? The loom has been. It stopped in the middle of a row.'],
        ['me', 'I weave what I see each day, you know. So that I can look. There are nine years of cloth in that hut, and every day of it says the same thing.'],
      ],
      'echoes:done': [['me', 'I started a new cloth. It has all of you in it. Your friend with the coat was difficult. He would not stand still.']],
      idle: [['me', 'Courtyard, district, forest. The paths have not moved. It is people who end up somewhere else.']],
    },
  },
  {
    id: 'daro', name: 'A MAN AT A WINDOW', at: 'kiran', x: 400, when: (s) => !over('brother')(s), body: 'kaen', posture: 'easy', color: '#ffc8b0',
    look: { ...LIGHT, gi: '#6a7a8c', giShade: '#3c4854', pants: '#5a4a44', pantsShade: '#322824', trim: '#d8d0c0', belt: '#5a4a44', beltShade: '#322824', hair: ['#5a2a14', '#944a24', '#c87c48'], hands: '#e8b890', handsShade: '#b47f5a' },
    says: {
      'brother:1': [
        ['me', 'You can see me? You are the first this week. I came to look at the houses. I wanted to go home afterwards. I could not think where I would go.'],
        ['mira', 'Your sister sets the table for you every morning.'],
        ['me', 'I have a sister.'],
        ['me', 'I made this while I was waiting. I do not know who it is for. Take it to her. If she knows it, tell me my name.'],
      ],
      'brother:2?': [['me', 'I will wait here. I am good at that. Give her the bird.']],
      idle: [['me', 'Mind the third step. I do not know how I know that.']],
    },
  },
  // ------------------------------------------------------------------ who comes back
  {
    id: 'daroHome', name: 'DARO', at: 'market', x: 460, when: over('brother'), body: 'kaen', posture: 'easy', color: '#ffc8b0',
    look: { ...LIGHT, gi: '#6a7a8c', giShade: '#3c4854', pants: '#5a4a44', pantsShade: '#322824', trim: '#d8d0c0', belt: '#a85a4c', beltShade: '#683028', hair: ['#5a2a14', '#944a24', '#c87c48'], hands: '#e8b890', handsShade: '#b47f5a' },
    says: {
      'brother:done': [
        ['me', 'Daro. I say it whenever I turn a corner. I have been put in charge of the soup.'],
        ['narrator', 'Behind him, without turning round, Ilsa takes the salt out of his hand.'],
      ],
      idle: [['me', 'Daro. That is me.']],
    },
  },
  {
    id: 'oda', name: 'ODA, WITH A KEY', at: 'kiran', x: 1090, when: (s) => beaten(s, 'kiran'), body: 'mira', build: 1.06, posture: 'handsBehind', color: '#d8c8f0',
    look: { ...BROWN, gi: '#6c5c88', giShade: '#40344e', pants: '#4a4438', pantsShade: '#2a261e', trim: '#d8c8f0', belt: '#c89a48', beltShade: '#7a5c24', accent: '#6c5c88', accentShade: '#40344e', hair: WHITE, streak: '#f0eef2' },
    says: {
      'echoes:done': [['me', 'Sixty-one lamps now. The boy with the parcels has a door on this street, did you know? He knocks at it first. Then he uses his key.']],
      idle: [
        ['me', 'I have had this key in my apron for nine years, and I was always cross that it fitted nothing. This morning I walked past a door, and my hand knew.'],
        ['me', 'It is only the one lamp so far. But I have hung it where the whole street can see it.'],
      ],
    },
  },
  {
    id: 'teren', name: 'TEREN', at: 'gate', x: 1070, when: (s) => told(s) || chose('bram', 'tell', 'send')(s), body: 'masterKarate', build: 1.04, posture: 'easy', color: '#a8d8c8',
    look: { ...LIGHT, gi: '#4c7468', giShade: '#28443c', pants: '#34383f', pantsShade: '#1c1f24', trim: '#d8e8e0', belt: '#8a7a4c', beltShade: '#4e4428', hair: ['#3a2a20', '#6a4a34', '#9c7450'] },
    says: {
      'idle=bram.tell': [
        ['me', 'An old man knocked, with rain on his coat, and it was not raining. "Teren," he said. "I am late." He had practised it.'],
        ['me', 'I was never angry about it. I only wanted somebody to say that it had happened.'],
      ],
      'idle=bram.send': [
        ['me', 'You sent him without telling him why. He sat in my kitchen and asked me what he had done. So I told him.'],
        ['me', 'I had always thought that I would shout. We ended up talking about tomatoes.'],
      ],
      'idle=bram.keep': [
        ['me', 'There is a sergeant in the market who tells a story about a boy at a wall. A good story. He always stops at the same place.'],
        ['me', 'I buy my bread there every day. One day I shall ask him what happened next. Perhaps he will ask me.'],
      ],
      idle: [['me', 'He salutes me every morning, you know. My father. This morning he used my name.']],
    },
  },
  {
    id: 'sena', name: 'SENA, THE PUPIL', at: 'amara', x: 1090, when: told, body: 'mira', scale: 0.92, posture: 'handsBehind', color: '#ffc49a',
    look: { ...TAN, gi: '#e8e0d0', giShade: '#a89c84', pants: '#a8483c', pantsShade: '#662a24', trim: '#a8483c', belt: '#5a4a44', beltShade: '#322824', accent: '#e8e0d0', accentShade: '#a89c84', hair: BLACK, streak: '#5a3a30' },
    says: {
      'echoes:done': [
        ['me', 'I teach it now myself, two valleys away. Strike, sweep, kick. My pupils asked me who had taught it to me, and I could not say. It was like biting on nothing.'],
        ['me', 'Then last week I could. So I walked here. She corrected my elbow before she said hello.'],
      ],
      idle: [['me', 'It is the elbow. It was always the elbow.']],
    },
  },
  {
    id: 'wrenHere', name: 'WREN', at: 'palace', x: 1070, when: told, body: 'mira', scale: 0.74, posture: 'easy', color: '#ffe0b8',
    look: { ...TAN, gi: '#4c8494', giShade: '#28505c', pants: '#5a4a44', pantsShade: '#322824', trim: '#e8c070', belt: '#e8c070', beltShade: '#94723a', accent: '#4c8494', accentShade: '#28505c', hair: BLACK, streak: '#5a3a30' },
    says: {
      'echoes:done=elira.show': [
        ['me', 'She told me all of it. The bad part as well. She said that somebody ought to know who would ask her about it if she ever forgets again.'],
        ['me', 'So that is me. I ask her every Thursday.'],
      ],
      'echoes:done=elira.hide': [
        ['me', 'She says there is something in the book that she is supposed to ask about, and she keeps putting it off. I wrote "Thursday" beside it.'],
      ],
      'echoes:done': [['me', 'This is where she swings me. I am a bit too tall for it now. We did it anyway, and a vase broke, and she WROTE A REPORT about the vase.']],
      idle: [['me', 'I am eleven. That is nearly twelve.']],
    },
  },
  {
    id: 'elira', name: 'CAPTAIN ELIRA', at: 'palace', x: 900, body: 'mira', build: 1.08, posture: 'armsFolded', color: '#ffd0a0',
    look: { ...TAN, gi: '#7c2c34', giShade: '#48161c', pants: '#2c3040', pantsShade: '#161822', trim: '#e8c070', belt: '#e8c070', beltShade: '#94723a', accent: '#5a6070', accentShade: '#323642', hair: BLACK, streak: '#5a3a30', hands: '#5a6070', handsShade: '#323642' },
    says: {
      'echoes:4': [
        ['me', 'Halt. The archive is closed. It has always been closed. Everything in this kingdom is in order.'],
        ['ren', 'There is a district with four hundred empty beds in it.'],
        ['me', 'It was always empty. I have the report. I wrote the report. It is... it is in my own hand.'],
        ['mira', 'What is the thing on your wrist?'],
        ['me', 'A cord. A child\'s cord, plaited. I do not have a child. I have never taken it off. I have never asked myself why.'],
        ['me', 'I am going to walk to the end of this hall and look out of the window. It will take some time. I will not hear a door.'],
      ],
      'echoes:4@kai': [
        ['me', 'Halt. Another step and I draw. The archive is closed. Everything in this kingdom is in order.'],
        ['narrator', 'Kai sits down on the floor, in the middle of the hall, and puts both hands where they can be seen.'],
        ['kai', 'Then we will wait until you have time. How many people live in the fallen district, captain?'],
        ['me', 'None. It was always empty. I wrote the report. It is in my own hand. Why did I write a report about an empty street?'],
        ['me', 'I am going to walk to the end of this hall and look out of the window. It will take some time. I will not hear a door.'],
      ],
      'herReport:done=elira.show': [['me', 'I refused. I keep saying it, to hear how it sounds. The stair is behind the third shelf. Mind your head: I had it built low, so that nobody would hurry.']],
      'herReport:done=elira.hide': [['me', '"Ask again." It is still in the book. I look at it each evening. I find that I am not afraid of it.']],
      'echoes:5?': [['me', 'I am looking out of the window. It is a very interesting window. The stairs are behind you.']],
      'echoes:done': [['me', 'Her name is Wren. She is eleven. She was with my sister all along. She plaited me another cord, because the first was "for somebody who forgot".']],
      idle: [['me', 'State your business. Then state it again, please, so that I can compare the two.']],
    },
  },
];

const look = (...words: Words): Words => words;

export const THINGS: readonly Thing[] = [
  // ------------------------------------------------------------------ the gate
  {
    id: 'monument', name: 'A broken monument', at: 'gate', x: 420, kind: 'broken', color: '#bfe8ff',
    says: {
      'monument:0': look(['narrator', 'THIRTY STOOD HERE AND SWORE. The rest has been broken off, and not by weather. Two pieces are missing.'], ['ren', 'Chisel marks. Careful ones. Somebody was sorry about this.']),
      'monument:3': look(['narrator', 'The two pieces fit. THIRTY STOOD HERE AND SWORE TO KEEP WHAT THEY HAD FOUND, AND TO TELL NO ONE WHAT IT WAS.'], ['mira', 'Not "to keep the world safe". "To keep what they had found".'], ['kai', 'So it was there before the seals were.']),
      'monument:done': look(['narrator', 'THIRTY STOOD HERE AND SWORE TO KEEP WHAT THEY HAD FOUND, AND TO TELL NO ONE WHAT IT WAS.']),
      idle: look(['narrator', 'THIRTY STOOD HERE AND SWORE. The rest is missing.']),
    },
  },
  // ------------------------------------------------------------------ the market
  {
    id: 'symbolSun', name: 'A mark under a stall', at: 'market', x: 190, kind: 'mark', color: '#ffd98a',
    says: {
      'symbols:0': look(['narrator', 'A small sun, scratched under a table where a child would sit. Three rays point the same way.'], ['ren', 'It is a key. Or a third of one. There will be others.']),
      idle: look(['narrator', 'A small sun, scratched into the wood. Three of its rays are longer than the rest.']),
    },
  },
  // ------------------------------------------------------------------ the paths
  {
    id: 'waystone', name: 'The waystone', at: 'paths', x: 900, kind: 'stone', color: '#9ff0e0',
    says: {
      'echoes:2': look(
        ['narrator', 'ONE KEEPS IT IN HER FEET. ONE KEEPS IT IN HIS BONES. ONE KEEPS IT BY NOT BEING FOUND. BRING WHAT EACH OF THEM HOLDS, AND I WILL SAY THE REST.'],
        ['ren', 'Three hollows in the top. It is not a signpost. It is a lock.', { face: 'thoughtful', does: 'kneel' }],
        ['kai', 'Then we go and ask. All three.', { does: 'point' }],
      ),
      'echoes:3?': look(['narrator', 'Three hollows, waiting. THE FEET. THE BONES. THE ONE WHO IS NOT FOUND.']),
      'echoes:3': look(
        ['narrator', 'The three fragments settle into the stone, and the humming in them becomes one voice. It is reading a list. It has been reading it for nine years.'],
        ['mira', 'Those are names. It is reading out everybody who was taken.', { face: 'worried', does: 'point' }],
        ['ren', 'And it says where it is reading from. The archive, under the palace. Three safeguards: a voice, a hand and a name.', { face: 'thoughtful', does: 'kneel' }],
        ['kai', 'Nobody was forgotten, then. Somebody is holding on to them.', { face: 'glad' }],
      ),
      idle: look(['narrator', 'The stone is quiet. It has the look of something that is listening.']),
    },
  },
  { id: 'toWaterfall', name: 'Water, and a draught behind it', at: 'paths', x: 610, kind: 'door', color: '#a8d8ff', leads: 'waterfall', says: { idle: look(['narrator', 'The water falls a little too far from the rock. There is a way through.']) } },
  // ------------------------------------------------------------------ the masters' grounds
  {
    id: 'trainingPost', name: 'A training post', at: 'amara', x: 470, kind: 'post', color: '#ffc49a',
    says: {
      'silentGround:0': look(['narrator', 'A wooden post, worn thin by years of blows. Every student who passed a silent test cut a mark in it. The test: win, and be hardly touched.']),
      'silentGround:2': look(['narrator', 'There is room for one more mark. It goes in between two others, both of them very old. Standing there, you find your breath has slowed to match somebody else\'s.']),
      idle: look(['narrator', 'Two hundred small marks, and room for one more. WIN, AND BE HARDLY TOUCHED.']),
    },
  },
  {
    id: 'pieceOne', name: 'A carved piece of stone', at: 'amara', x: 270, kind: 'broken', color: '#bfe8ff',
    says: { 'monument:1': look(['narrator', 'It holds a door open. On the underside: TO KEEP WHAT THEY HAD FOUND.']), idle: look(['narrator', 'A piece of carved stone that holds a door open.']) },
  },
  {
    id: 'symbolMountain', name: 'A mark on a door frame', at: 'kiran', x: 200, kind: 'mark', color: '#ffd98a',
    says: {
      'symbols:2': look(['narrator', 'A small mountain, at the height of a child\'s hand, beside a row of lines that measured somebody\'s growing. The lines stop.'], ['kai', 'That is the third.']),
      idle: look(['narrator', 'Lines on a door frame, where somebody measured a child every spring. They stop.']),
    },
  },
  { id: 'toShrine', name: 'A path that is not on the path', at: 'suriya', x: 320, kind: 'door', color: '#cfe08a', leads: 'shrine', says: { idle: look(['narrator', 'The ferns are bent, all in one direction. Somebody still comes here.']) } },
  // ------------------------------------------------------------------ hidden
  {
    id: 'symbolRiver', name: 'A mark in the wet rock', at: 'waterfall', x: 480, kind: 'mark', color: '#ffd98a',
    says: { 'symbols:1': look(['narrator', 'A small river, cut where the water would hide it from anyone who did not come close.'], ['ren', 'Sun. River. The last one will be a mountain. It is always a mountain.']), idle: look(['narrator', 'A small river, cut into the rock.']) },
  },
  {
    id: 'grave', name: 'A grave without a name', at: 'waterfall', x: 900, kind: 'stone', color: '#d8d0ff',
    says: {
      'warrior:0': look(['narrator', 'A crescent and one stroke. Under it, instead of a name: SHE CAME BACK FOR US. There are fresh flowers.'], ['mira', 'Nobody remembers her. And somebody still brings flowers.']),
      'warrior:1?': look(['narrator', 'A crescent and one stroke. SHE CAME BACK FOR US.']),
      'warrior:2': look(['kai', 'Ysolde. Her name was Ysolde.'], ['narrator', 'Mira says it, and then Ren. It is not a long ceremony. The water sounds a little different afterwards, like a room when somebody has sat down.']),
      'warrior:done': look(['narrator', 'YSOLDE. SHE CAME BACK FOR US. The letters are uneven. Three different hands cut them.']),
      idle: look(['narrator', 'A crescent and one stroke. SHE CAME BACK FOR US.']),
    },
  },
  { id: 'fromWaterfall', name: 'Back through the water', at: 'waterfall', x: 130, kind: 'door', color: '#a8d8ff', leads: 'paths', says: { idle: look(['narrator', 'Daylight, on the other side of the water.']) } },
  {
    id: 'shrine', name: 'A forgotten shrine', at: 'shrine', x: 800, kind: 'flower', color: '#d8d0ff',
    says: {
      'warrior:1': look(
        ['narrator', 'Crescent and stroke. YSOLDE, WHO WENT DOWN TO SEE WHAT THE SEALS WERE LAID OVER, AND CAME BACK, AND WAS ASKED NOT TO SAY.'],
        ['ren', 'Went down where?'],
        ['narrator', 'The next line has been cut away. Whoever did it left her name.'],
      ),
      idle: look(['narrator', 'Moss, candle ends, and a crescent with one stroke through it.']),
    },
  },
  { id: 'fromShrine', name: 'Back to the forest', at: 'shrine', x: 130, kind: 'door', color: '#cfe08a', leads: 'suriya', says: { idle: look(['narrator', 'The ferns are bent the other way now.']) } },
  // ------------------------------------------------------------------ the palace
  {
    id: 'pieceTwo', name: 'A stone used as a paperweight', at: 'palace', x: 290, kind: 'broken', color: '#bfe8ff',
    says: { 'monument:2': look(['narrator', 'It sits on a stack of blank forms. AND TO TELL NO ONE WHAT IT WAS.'], ['ren', 'Hidden on a desk, under everybody\'s nose. I respect that.']), idle: look(['narrator', 'A heavy stone, on a stack of blank forms.']) },
  },
  {
    id: 'bell', name: 'The last bell', at: 'palace', x: 560, kind: 'bell', color: '#ffe0a0',
    says: {
      'lastBell:0': look(['narrator', 'It has been wrapped in cloth, so that it cannot sound. The cloth comes away in one piece. Kai pushes. The note goes out over the valley, and does not come back.'], ['mira', 'Wait. Do not move. Listen.']),
      'lastBell:1': look(
        ['narrator', 'From a very long way off, from a mountain with no road on it, another bell answers. Once.'],
        ['mira', 'That is the same note. Somebody was waiting to hear it.'],
        ['ren', 'Or waiting not to.'],
        ['kai', 'Either way. Now they know we are here.'],
      ),
      'lastBell:done': look(['narrator', 'The bell hangs unwrapped. On clear evenings they ring it. So far, it has been answered every time.']),
      idle: look(['narrator', 'A great bell, wrapped tightly in cloth. A label: NOT TO BE SOUNDED. No name, no date.']),
    },
  },
  // ------------------------------------------------------------------ the archive
  {
    id: 'lockVoice', name: 'The first safeguard: a voice', at: 'archive', x: 230, kind: 'device', color: '#9ff0e0',
    says: {
      'echoes:5': look(['narrator', 'A brass horn, and a question scratched around its rim: WHO IS MISSING?'], ['mira', 'All of them. Daro. Teren. Forty names that Kiran only has in his ribs.'], ['narrator', 'She sings it the list from the waystone, all of it. Somewhere in the wall, a bolt slides back.']),
      idle: look(['narrator', 'The horn is warm, as if somebody had just been speaking into it.']),
    },
  },
  {
    id: 'lockHand', name: 'The second safeguard: a hand', at: 'archive', x: 410, kind: 'device', color: '#9ff0e0',
    says: {
      'echoes:6': look(['narrator', 'A bronze palm, held out flat. It closes on whatever strikes it. The marks of many fists are on it, and none of them opened it.'], ['kai', 'It is not asking for a blow.'], ['narrator', 'He lays his own hand in it, and waits. It takes a long time. Then the bronze fingers open.']),
      idle: look(['narrator', 'A bronze palm, held out flat.']),
    },
  },
  {
    id: 'lockName', name: 'The third safeguard: a name', at: 'archive', x: 590, kind: 'device', color: '#9ff0e0',
    says: {
      'echoes:7': look(['narrator', 'A book with one line on each page: SIGN, AND BE LET IN. Every page is signed. Every name has been scraped out.'], ['ren', 'It does not want ours. It takes the name of whoever signs. That is how they did it. That is the whole trick.'], ['narrator', 'Ren closes the book without signing it, and turns it over. The way in is under it.']),
      idle: look(['narrator', 'SIGN, AND BE LET IN. Best not to.']),
    },
  },
  {
    id: 'lockedShelf', name: 'A shelf behind a grille', at: 'archive', x: 760, kind: 'shelf', color: '#ffd98a',
    says: {
      'symbols:3': look(['narrator', 'Sun, river, mountain. The grille swings open. One folder: MAP OF THE THIRTY, WITH WHAT LIES UNDER THEM. Thirty places are marked. Under all of them, the same thing is drawn, and it is one shape.'], ['ren', 'Not thirty things. One thing. With thirty lids on it.']),
      'symbols:done': look(['narrator', 'The map is still there. One shape, thirty lids. Ren has copied it, twice.']),
      idle: look(['narrator', 'A grille with three small hollows in it. A sun would fit the first.']),
    },
  },
  {
    id: 'falseRecord', name: 'The open record', at: 'archive', x: 960, kind: 'shelf', color: '#9ff0e0',
    says: {
      'echoes:8': look(
        ['narrator', 'THE SOVEREIGN BETRAYED THE ALLIANCE, AND THAT WAS THE BEGINNING OF ALL HARM. It is beautifully written.'],
        ['ren', 'It is false. Not the words. The ink. It says this is older than the palace, and it is not dry.'],
        ['narrator', 'As they watch, a line appears at the bottom of the page. Nobody is holding the pen.'],
        ['mira', 'It is being written now. From somewhere else.'],
        ['kai', 'He did betray them. But somebody very much wants that to be the first page. The real one is through there.'],
      ),
      idle: look(['narrator', 'The ink is wet. Nobody is holding the pen.']),
    },
  },
  { id: 'toStair', name: 'A gap behind the third shelf', at: 'archive', x: 1110, when: chose('elira', 'show'), kind: 'door', color: '#ffd0a0', leads: 'stair', says: { idle: look(['narrator', 'Fresh plaster dust. Behind it are steps, going down, and very low.']) } },
  {
    id: 'herRefusal', name: 'A page on the wall', at: 'stair', x: 820, kind: 'mark', color: '#ffd0a0',
    says: {
      idle: look(
        ['narrator', 'One page, nailed up at the height of a tall woman\'s eyes. I, ELIRA, CAPTAIN OF THE GUARD, HAVE NOT AGREED TO THIS. IF I SAY LATER THAT I HAVE, ASK ME WHAT IS ON MY WRIST.'],
        ['mira', 'She wrote to herself. She knew what they were going to do.'],
        ['ren', 'And underneath, in a very different hand: "Seen." No name. Somebody read this, and left it hanging.'],
        ['kai', 'Then not everybody down here was on the same side.'],
      ),
    },
  },
  { id: 'fromStair', name: 'Back up to the archive', at: 'stair', x: 130, kind: 'door', color: '#9ff0e0', leads: 'archive', says: { idle: look(['narrator', 'The smell of books, from above.']) } },
  // ------------------------------------------------------------------ the chamber
  {
    id: 'fourthRecord', name: 'The last record', at: 'veyr', x: 560, kind: 'device', color: '#9ff0e0',
    decides: 'record',
    says: { 'echoes:9': FOURTH, 'echoes:done': FOURTH, idle: look(['narrator', 'A cylinder like the one Mira was given, set into the floor. It is locked for as long as its guardian stands.']) },
  },
  { id: 'echoSash', name: 'A folded sash', at: 'veyr', x: 330, kind: 'sash', color: '#9ff0e0', sash: 'echo', says: { idle: look(['narrator', 'A sash the colour of old copper, folded very neatly. It seems to be waiting for the last record to be heard.']) } },
];

export const AETHERA_VOICES: Partial<Record<Voice, readonly [string, string]>> = { kai: ['KAI', '#ffd98a'], mira: ['MIRA', '#f7b9d3'], ren: ['REN', '#7fe3d8'], soren: ['ELDER SOREN', '#e8dcb8'] };
