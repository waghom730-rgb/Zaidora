// Aethera, the Kingdom of Forgotten Echoes: who is fought there. When each of them can be fought is in shared/aethera.js.
// The owner gave the names, the story and the guardian's words; the other lines are proposals.
// What stays unknown here on purpose: who gave the order before the Sovereign, and what was buried under the seals.
import { AETHERA_MASTERS } from '../../shared/progression.js';
import { KITS } from './kits';
import type { PlateState } from '../render/plateArt';
import type { Foe, Line, Pattern, Wear } from './types';

export const AETHERA_TITLE = 'THE KINGDOM OF FORGOTTEN ECHOES';

const BLACK: [string, string, string] = ['#0f0d14', '#26222e', '#4a4452'];
const GREY: [string, string, string] = ['#4c4a52', '#8c8a92', '#c8c6cc'];

/** Out of the snow and gone again. */
const OUT_OF_THE_SNOW: Pattern = { name: 'OUT OF THE SNOW', answer: 'ONE BLOW, THEN GONE: GUARD IT', tell: 44, range: [150, 460], acts: ['dash', 'heavyKick', 'back'], rest: 46, every: 380, first: 220 };

/** Amara: two sticks, one rhythm. The gap between the beats never changes, and that is the lesson. */
const TWIN_SERPENT: Pattern = { name: 'TWIN SERPENT', answer: 'ONE, TWO, A BREATH, ONE: ANSWER THE BREATH', tell: 40, range: [80, 330], acts: ['punch', 'kick', 22, 'punch'], rest: 44, every: 280, first: 160 };
/** The same beginning, and then it goes on. Whoever answers too early finds out. */
const THOUSAND_BRANCHES: Pattern = { name: 'THOUSAND BRANCHES', answer: 'THE SAME START, A LONGER END: KEEP GUARDING', tell: 46, range: [80, 360], acts: ['punch', 'kick', 22, 'punch', 'kick', 'heavy'], rest: 60, every: 320 };

/** Kiran: slow enough to see, too heavy to stand under. */
const MOUNTAIN_BREAKER: Pattern = { name: 'MOUNTAIN BREAKER', answer: 'DO NOT STAND THERE: STEP BACK OR JUMP', tell: 58, range: [70, 260], acts: ['heavy'], rest: 62, every: 300, first: 200 };
/** Eight weapons, one after another: fists, shins, knees and elbows in fours. */
const EIGHTFOLD_STORM: Pattern = { name: 'EIGHTFOLD STORM', answer: 'FOUR, A PAUSE, FOUR: GUARD, THEN GET OUT', tell: 54, range: [70, 300], acts: ['punch', 'low', 'punch', 'kick', 18, 'punch', 'low', 'kick', 'heavy'], rest: 76, every: 420 };

/** Suriya: gone from where the blow was going to land. */
const FLOWING_SHADOW: Pattern = { name: 'FLOWING SHADOW', answer: 'LOW, THEN A HOLD: JUMP', tell: 38, range: [80, 320], acts: ['back', 'dash', 'low', 8, 'throw'], rest: 48, every: 340, first: 240 };
/** Stands still, asks to be struck, and answers whoever does. */
const SILENT_RIVER: Pattern = { name: 'SILENT RIVER', answer: 'IT WAITS FOR YOU: DO NOTHING, THEN STRIKE', tell: 40, range: [60, 220], acts: ['guard', 'heavy'], rest: 54, every: 360 };

/** Veyr, first: from behind the shield. */
const GATE_AND_BLADE: Pattern = { name: 'GATE AND BLADE', answer: 'BEHIND A SHIELD: GUARD, THEN THROW', tell: 50, range: [80, 360], acts: ['punch', 14, 'heavy'], rest: 56, every: 320, first: 180, shielded: true };
const SEALED_ROAD: Pattern = { name: 'THE SEALED ROAD', answer: 'A LONG STEP AND A SWEEP: JUMP', tell: 46, range: [160, 480], acts: ['dash', 'low', 10, 'heavyKick'], rest: 50, every: 320 };
/** Third: no pause between one thing and the next. */
const ERASE: Pattern = { name: 'ERASE', answer: 'TWICE, FAST: KEEP GUARDING', tell: 32, range: [80, 440], acts: ['dash', 'punch', 'kick', 'back', 'dash', 'heavy'], rest: 50, every: 260, first: 150 };
/** The end: everything that is left in one blow, seen coming from a long way off. */
const LAST_MEMORY: Pattern = { name: 'THE LAST MEMORY', answer: 'EVERYTHING AT ONCE: GUARD ALL OF IT, THEN END IT', tell: 96, range: [60, 560], acts: ['dash', 'heavy', 10, 'heavyKick', 14, 'jump', 8, 'heavy'], rest: 150, every: 260, first: 40, shielded: true };

const RIDER: Foe = {
  id: 'ashRider', name: 'THE ASH RIDER', from: 'THE MOUNTAIN ROAD', art: 'BORROWED BLOWS', place: 'The Pass Above Aethera', power: 'White Silence',
  body: 'yoru', look: { gi: '#6c6a70', giShade: '#3c3a42', pants: '#2c2a32', pantsShade: '#16151a', trim: '#c8c4bc', belt: '#8c8a90', beltShade: '#4c4a50', accent: '#5c5a62', accentShade: '#302e36', hair: GREY, iris: '#c8d8e0', mask: '#3a383e' },
  hat: { k: 'brim', color: '#4c4a50', band: '#c8c4bc' },
  ui: '#d8d8e0', kit: KITS.shade, temper: { aggression: 1.0, dash: 1.4, evade: 1.3, retreat: 1.1, punish: 1.4, parry: 1.4 }, hp: 112,
  habits: { reach: 120, leave: 0.6, pause: 1.1, combos: [['heavyKick'], ['kick'], ['punch', 'heavyKick']] },
  patterns: [OUT_OF_THE_SNOW],
  rules: [{ k: 'wind', force: 0.8, every: 420 }],
  before: [
    ['narrator', 'Snow on the pass. A rider stands across the road, and the snow has not settled on them. They have not been standing there long. Or they have been standing there always.'],
    ['foe', 'There is nothing this way. I was told to say that.'],
    ['ren', 'By whom?'],
    ['foe', 'I... had it a moment ago. It does not matter. There is nothing this way.', { face: 'worried' }],
    ['kai', 'Then you will not mind if we look.'],
  ],
  after: [
    ['foe', 'Somebody paid me. I have the coins. I have no face to go with them.', { face: 'worried' }],
    ['mira', 'They are not lying. There is a hole in the sound of them, just there, where the name should be.', { face: 'thoughtful' }],
    ['foe', 'Go down, then. If you find out who I am working for, come back and tell me.'],
  ],
  rematch: 'I am still here. I remember you, at least. That is new.',
  lost: 'There is nothing this way. Please. It is the only thing I am sure of.',
  lesson: 'Whoever guards a secret may not know they have one.',
};

const AMARA: Foe = {
  id: 'amara', name: 'AMARA', from: 'FIRST PATH', art: 'ARNIS', place: 'The Courtyard of Repeating Steps', power: 'Thousand Branches',
  signature: { damage: 12 },
  body: 'mira', look: { skin: '#a86f48', skinShade: '#744628', gi: '#e8dcc0', giShade: '#a8987a', pants: '#2f5a4c', pantsShade: '#18342c', trim: '#d8704a', belt: '#d8704a', beltShade: '#8a3e24', accent: '#2f5a4c', accentShade: '#18342c', hair: BLACK, streak: '#6a4030', iris: '#4a2c18', hands: '#d8b888', handsShade: '#94784e' },
  extras: [{ k: 'headband', color: '#d8704a' }],
  ui: '#ffc49a', kit: KITS.staff, temper: { aggression: 1.25, dash: 0.8, evade: 0.7, retreat: 0.5, jumpiness: 0.2 }, hp: 118,
  // Steps in, beats her rhythm, and never begins the same way twice: except when she announces it.
  habits: { reach: 105, pause: 0.85, link: 0.8, varies: true, combos: [['punch', 'kick'], ['punch', 'punch', 'kick'], ['kick', 'heavy'], ['punch', 'kick', 'heavy']] },
  patterns: [TWIN_SERPENT, THOUSAND_BRANCHES],
  rules: [{ k: 'seen' }],
  before: [
    ['narrator', 'Chalk marks cover the courtyard, step after step after step. Most of them are the same step.'],
    ['foe', 'I wake up and I do not know what I taught yesterday. So I write it on the floor, and in the morning the floor teaches me.', { face: 'thoughtful' }],
    ['mira', 'Every day?', { face: 'worried' }],
    ['foe', 'I have counted the layers of chalk. Nine years. Come here. Two sticks, one rhythm. If you hear it, you can answer it.'],
    ['kai', 'And if we do not?'],
    ['foe', 'Then you will learn it the way the floor did.'],
  ],
  after: [
    ['foe', 'You answered on the breath. Nobody has done that in... I would have to look at the floor.', { face: 'glad' }],
    ['foe', 'This was under the oldest chalk. It hums when I forget something. Take it. I think it belongs to whatever is doing the forgetting.', { face: 'thoughtful', does: 'offer' }],
    ['ren', 'An Echo Fragment. It is warm.', { face: 'thoughtful' }],
  ],
  rematch: 'The floor says you have been here. It says you were good. Shall we give it another line?',
  lost: 'You answered the blow. Answer the pause. It is always the same length.',
  lesson: 'A pattern is a promise. Listen until you know when it will be kept.',
};

const KIRAN: Foe = {
  id: 'kiran', name: 'KIRAN', from: 'SECOND PATH', art: 'MUAY THAI', place: 'The Fallen District', power: 'Mountain Breaker',
  signature: { damage: 17, knockback: 11 },
  body: 'kaen', build: 1.16, look: { skin: '#8a5636', skinShade: '#58331e', gi: '#8a5636', giShade: '#58331e', pants: '#d0a030', pantsShade: '#866014', trim: '#2c2a3a', belt: '#2c2a3a', beltShade: '#15141c', hair: BLACK, iris: '#3a2214', accent: '#2c2a3a', accentShade: '#15141c', hands: '#e8e0d0', handsShade: '#a89e8c' },
  extras: [{ k: 'headband', color: '#d0a030' }, { k: 'scar', color: '#e0a888' }],
  ui: '#ffd060', kit: KITS.boxer, temper: { aggression: 1.35, dash: 0.6, evade: 0.2, throws: 1.5, retreat: 0.1, jumpiness: 0.05 }, hp: 118,
  // Walks forward. Everything that touches is followed by a hold.
  habits: { reach: 82, pause: 1.05, advance: 1, follow: 0.5, link: 0.45, combos: [['heavy'], ['punch', 'kick'], ['kick'], ['heavyKick']] },
  patterns: [MOUNTAIN_BREAKER, EIGHTFOLD_STORM],
  rules: [{ k: 'armour' }, { k: 'grip', damage: 1.2 }],
  before: [
    ['narrator', 'A whole quarter of the palace city, empty. Cups on the tables. Shoes by the doors. No dust on any of it.'],
    ['foe', 'I guard this street. Four hundred people lived here. Ask anyone in the market and they will tell you it was always empty.'],
    ['ren', 'You remember them?'],
    ['foe', 'I remember being hit by them. I trained here. My ribs remember forty names. My head has none.', { face: 'thoughtful' }],
    ['foe', 'So I will not take your word for who you are. I will ask my ribs. Do not step back too late.'],
  ],
  after: [
    ['foe', 'There. That one I will still have tomorrow.', { face: 'glad' }],
    ['foe', 'I found this in the last house. The door was locked from outside. Whoever emptied this street was tidy about it.', { face: 'worried', does: 'offer' }],
    ['kai', 'We will find out where they went.'],
    ['foe', 'Find out who counted them. Somebody wrote down four hundred names, or they could not have crossed them out.'],
  ],
  rematch: 'My ribs remember you. Good. Let us add to that.',
  lost: 'You stood and looked at it. When a mountain falls, you do not look. You leave.',
  lesson: 'The body keeps what the head is told to lose.',
};

const SURIYA: Foe = {
  id: 'suriya', name: 'SURIYA', from: 'THIRD PATH', art: 'SILAT', place: 'The Forest That Moves', power: 'Flowing Shadow',
  body: 'ren', build: 0.96, look: { skin: '#b87c50', skinShade: '#7c4e2e', gi: '#2a3c34', giShade: '#14211b', pants: '#20302a', pantsShade: '#0e1814', trim: '#b8c878', belt: '#8a4a5c', beltShade: '#542a38', accent: '#8a4a5c', accentShade: '#542a38', hair: BLACK, iris: '#7c9a54', hands: '#20302a', handsShade: '#0e1814' },
  extras: [{ k: 'scarf', color: '#8a4a5c' }],
  ui: '#cfe08a', kit: KITS.serpent, temper: { aggression: 0.9, bait: 2.2, evade: 1.6, punish: 1.5, parry: 1.5, retreat: 1.4, dash: 0.8 }, hp: 108,
  // Hardly ever begins. Waits at the edge of reach, answers, and is away again.
  habits: { reach: 140, pause: 1.2, advance: 0.6, leave: 0.6, combos: [['kick'], ['punch', 'heavy'], ['heavy']] },
  patterns: [FLOWING_SHADOW, SILENT_RIVER],
  rules: [{ k: 'ghost' }, { k: 'fall', every: 330, damage: 8, width: 210 }],
  before: [
    ['narrator', 'The path through the trees is not where it was a minute ago. Somebody laughs, quite kindly, from the wrong direction.'],
    ['foe', 'You walk loudly for people with a secret. The ground here is hollow. Stand still too long and it will notice you.'],
    ['mira', 'You know what is happening in this kingdom.'],
    ['foe', 'I know that the records change, and that nobody comes in through the door to do it. I went looking for whoever does. Since then I live in a forest.'],
    ['foe', 'I will tell you more if you can touch me. That is not a riddle.'],
  ],
  after: [
    ['foe', 'You waited. Everyone hurries in a forest.', { face: 'glad' }],
    ['foe', 'Here is the third. And here is what I know: the archive under the palace writes by itself. A hand moves the pen, and the hand is very far away.', { face: 'worried', does: 'offer' }],
    ['kai', 'Whose hand?'],
    ['foe', 'If I knew that, I expect I would have forgotten it. Put the three together where the paths meet.'],
  ],
  rematch: 'You came back without being lost. I am a little offended. Shall we?',
  lost: 'You hit where I was. I am seldom there.',
  lesson: 'Still water is not asleep.',
};

/** What is left of the guardian's armour. The helm goes with it; there was never a face. */
const armour = (state: PlateState, color = '#a88c50', light = '#8ff0dc'): Wear => ({
  plates: { state, color, trim: '#5c6a64', light },
  extras: [{ k: 'helm', color, light, ...(state === 'whole' ? {} : { broken: state === 'cracked' ? 1 : 2 }) }],
});

const VEYR: Foe = {
  id: 'veyr', name: 'VEYR', from: 'GUARDIAN OF THE LAST RECORD', art: 'SENTINEL OF FORGOTTEN TRUTHS', place: 'The Chamber of Echoes', power: 'Last Record',
  signature: { damage: 17 },
  body: 'kaen', build: 1.38, look: { skin: '#b89a5c', skinShade: '#6a5228', gi: '#7c6a40', giShade: '#443818', pants: '#4c5450', pantsShade: '#262c2a', trim: '#8ff0dc', belt: '#8ff0dc', beltShade: '#3c8c7c', accent: '#5c6a64', accentShade: '#303a36', hair: ['#262c2a', '#4c5450', '#7c8a84'], iris: '#8ffff0', hairdo: 'cropped', hands: '#5c6a64', handsShade: '#303a36' },
  extras: [{ k: 'helm', color: '#a88c50', light: '#8ff0dc' }],
  ui: '#9ff0e0', kit: KITS.straight, temper: { aggression: 0.95, dash: 0.7, evade: 0.2, blockChance: 1.3, retreat: 0.3, jumpiness: 0.1 }, hp: 190,
  rules: [],
  phases: [
    // Slow, straight and shut.
    { at: 1, title: 'THE GUARDIAN', rules: [{ k: 'fortress', open: 260 }], patterns: [GATE_AND_BLADE, SEALED_ROAD], habits: { reach: 120, pause: 1.35, combos: [['punch', 'heavy'], ['heavyKick'], ['kick']] }, wear: armour('whole') },
    // Three of them, and only one is there.
    { at: 0.72, title: 'BROKEN RECORDS', says: 'You are not in the record. Therefore you are not here.', rules: [{ k: 'echoes', every: 300, hold: 260 }], habits: { reach: 130, pause: 1.2, leave: 0.4, combos: [['heavy'], ['punch', 'kick']] }, wear: armour('cracked'), light: { color: 0x06363a, alpha: 0.42 } },
    // The floor turns, and goes, and so does the waiting.
    { at: 0.42, title: 'THE ERASURE PROTOCOL', says: 'Correction. Everything in this room is to be removed.', rules: [{ k: 'fall', every: 230, damage: 9, width: 250 }, { k: 'turn', force: 1.3, every: 330 }], patterns: [ERASE], habits: { reach: 100, pause: 0.7, link: 0.7, combos: [['punch', 'punch', 'kick'], ['punch', 'kick', 'heavy'], ['kick', 'heavyKick']] }, wear: armour('broken'), light: { color: 0x5a1208, alpha: 0.4 } },
    // One thing left to say.
    { at: 0.14, title: 'THE LAST MEMORY', says: 'I was asked... to keep it safe. I was never asked... to keep it quiet.', rules: [], patterns: [LAST_MEMORY], habits: { reach: 140, pause: 2, advance: 0.3 }, wear: armour('open'), light: { color: 0x020608, alpha: 0.66 } },
  ],
  before: [
    ['narrator', 'A round room under the mountain. The walls hold every sound that was ever made here, and all of them are whispering.'],
    ['foe', 'The record must remain sealed.'],
    ['kai', 'Who are you protecting?'],
    ['foe', 'The truth.'],
    ['mira', 'Then why are you hiding it?', { face: 'worried' }],
    ['foe', 'Because the truth... was ordered to be forgotten.'],
    ['ren', 'Who gave that order?'],
    ['foe', 'The one who came before the Sovereign.'],
  ],
  after: [
    ['foe', 'Order... withdrawn. There is nobody left to withdraw it. I withdraw it.'],
    ['mira', 'It kept count. All this time. Every name it took, it kept.', { face: 'worried' }],
    ['foe', 'Four thousand and eleven. They are in the walls. You may... have them back.'],
    ['kai', 'Rest now. We will carry it from here.', { face: 'glad', does: 'kneel' }],
  ],
  rematch: 'The record is open. I have nothing to guard. I find that I would like to stand, all the same.',
  lost: 'The record remains sealed. You were not here. Try to remember that.',
  lesson: 'A truth that is guarded from everyone is only another way of losing it.',
};

/** The guardian once more, after the story: nothing to guard, mended with gold, and holding nothing back. Every line is a proposal. */
const mended = (state: PlateState): Wear => ({ ...armour(state, '#4c5a58', '#ffcf6a'), look: { trim: '#ffcf6a', belt: '#ffcf6a', beltShade: '#946c24', iris: '#ffe6a8' } });
export const UNBROKEN: Foe = {
  ...VEYR, id: 'veyrUnbroken', name: 'THE UNBROKEN RECORD', from: 'VEYR, AFTER THE SEAL', ui: '#ffd98a', power: 'Whole Record', hp: 190,
  phases: [
    { at: 1, title: 'THE UNBROKEN RECORD', rules: [{ k: 'fortress', open: 240 }, { k: 'turn', force: 1.2, every: 360 }], patterns: [GATE_AND_BLADE, SEALED_ROAD, ERASE], habits: { reach: 115, pause: 1.05, link: 0.5, combos: [['punch', 'heavy'], ['heavyKick'], ['punch', 'kick']] }, wear: mended('cracked'), light: { color: 0x2a1c04, alpha: 0.3 } },
    { at: 0.62, title: 'EVERY PAGE AT ONCE', says: 'I remember all of you now. That is the difference.', rules: [{ k: 'echoes', every: 270, hold: 260 }, { k: 'charged', rate: 1.4 }], patterns: [SEALED_ROAD], habits: { reach: 125, pause: 1, leave: 0.4, combos: [['heavy'], ['punch', 'kick'], ['kick', 'heavyKick']] }, wear: mended('broken'), light: { color: 0x06363a, alpha: 0.45 } },
    { at: 0.28, title: 'KEPT, NOT GUARDED', says: 'Once more. Not because I was told to.', rules: [{ k: 'fall', every: 240, damage: 9, width: 240 }, { k: 'turn', force: 1.5, every: 280 }], patterns: [ERASE, LAST_MEMORY], habits: { reach: 105, pause: 0.8, link: 0.7, combos: [['punch', 'punch', 'kick'], ['punch', 'kick', 'heavy'], ['kick', 'heavyKick']] }, wear: mended('open'), light: { color: 0x3a2404, alpha: 0.5 } },
  ],
  before: [
    ['narrator', 'The walls are quiet now. They hold only what people chose to leave in them. In the middle of the room, somebody has mended the armour with gold.'],
    ['foe', 'You fought an order. I would like you to fight me.'],
  ],
  after: [['foe', 'Good. Write that one down. I will not need reminding, but I would like to see it written.']],
  rematch: undefined,
  lost: 'You fought what I was. Look again. The floor, then the shadow, then the floor.',
  lesson: 'What is mended does not have to pretend that it was never broken.',
};

export const AETHERA_FOES: readonly Foe[] = [RIDER, AMARA, KIRAN, SURIYA, VEYR];
export const aetheraFoe = (id: string): Foe | undefined => (id === UNBROKEN.id ? UNBROKEN : AETHERA_FOES.find((f) => f.id === id));
export const inAethera = (id: string): boolean => !!aetheraFoe(id);
export const isEchoMaster = (id: string): boolean => AETHERA_MASTERS.includes(id);

/** The way there: a messenger, and what they were carrying. */
export const AETHERA_INTRO: readonly Line[] = [
  ['narrator', 'Three days after the Hall of Verdicts, a messenger walks into the camp. Their coat is burned through at the shoulder. They look at Mira, and hold out a cylinder of dull metal.'],
  ['mira', 'For me? Who sent you?', { face: 'worried' }],
  ['narrator', 'The messenger opens their mouth, and stops. They seem to be looking for a word that was there this morning.'],
  ['record', 'If you have reached the fourth kingdom, then they have already started forgetting.'],
  ['record', 'We made the Thirty Seals to protect the world. That much is true. One of us betrayed it. That is also true.'],
  ['record', 'But his betrayal was not the beginning. Something was wrong before he touched it. We divided the first records, so that no one hand could change them all. One part is in Aethera.'],
  ['ren', 'I have carried maps of that range since I was nine. There is no Aethera on any of them.', { face: 'thoughtful' }],
  ['mira', 'There is a hole in the humming. I thought it was a quiet place. It is a place that has been made quiet.', { face: 'worried' }],
  ['kai', 'Then we go and make some noise.', { face: 'glad' }],
];

/** Who the player can be. All three are always there; this is only whose hands the fight is in. */
export const WALKER_LINE: Record<'kai' | 'mira' | 'ren', string> = { kai: 'Patient. Listens, then answers', mira: 'Hears what is missing', ren: 'Finds what was moved' };
