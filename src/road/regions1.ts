// Regions 1 to 5. Names, places, looks and every line here are proposals for the owner to change.
import { KITS } from './kits';
import { KAI_SET, RAVI_SET } from '../combat/weapons';
import type { Foe, Pattern, Region } from './types';

const SKIN = {
  fair: { skin: '#f0c8a8', skinShade: '#c08c6c' },
  light: { skin: '#e8b890', skinShade: '#b47f5a' },
  tan: { skin: '#d29a6e', skinShade: '#99653f' },
  brown: { skin: '#a86f48', skinShade: '#744628' },
  deep: { skin: '#7a4a30', skinShade: '#4c2a1a' },
} as const;
const BLACK: [string, string, string] = ['#0f0d14', '#26222e', '#4a4452'];
const GREY: [string, string, string] = ['#4c4a52', '#8c8a92', '#c8c6cc'];
const BROWN: [string, string, string] = ['#2c1a10', '#5a3a22', '#8c6240'];
const FAIR: [string, string, string] = ['#7a5a2c', '#c49a50', '#f0d090'];

// The commanders' own attacks. Names are proposals. Each asks for a different answer, and none can come without its warning.
/** Slow and heavy, twice: guard both, then there is time to hit back. */
const BAR_FALLS: Pattern = { name: 'THE BAR FALLS', answer: 'GUARD, THEN STRIKE BACK', tell: 50, range: [90, 420], acts: ['heavy', 12, 'heavyKick'], rest: 48, every: 380 };
/** A rush into a throw: guarding is the wrong answer. */
const TURNED_AWAY: Pattern = { name: 'TURNED AWAY', answer: 'IT IS A THROW: JUMP, OR HIT FIRST', tell: 46, range: [130, 460], acts: ['dash', 'throw'], rest: 50, every: 360 };
/** In, out, and in again. */
const TWO_BITES: Pattern = { name: 'TWO BITES', answer: 'IT COMES TWICE: KEEP GUARDING', tell: 38, range: [90, 460], acts: ['dash', 'heavy', 'back', 'dash', 'heavyKick'], rest: 44, every: 340 };
/** From above, then along the floor. */
const CLOSING_JAW: Pattern = { name: 'THE JAW CLOSES', answer: 'FROM ABOVE, THEN BELOW: GUARD', tell: 36, range: [120, 330], acts: ['jump', 'low', 8, 'heavy'], rest: 46, every: 320 };
/** Three different blows with a wait between them: whoever swings back too early is caught by the next. */
const THREE_EXHIBITS: Pattern = { name: 'EXHIBITS ONE, TWO, THREE', answer: 'WAIT FOR THE THIRD, THEN ANSWER', tell: 44, range: [80, 380], acts: ['punch', 16, 'kick', 20, 'heavy'], rest: 46, every: 380 };
/** Steps in, steps out, and hits whatever was swung at the empty place. */
const LEADING_QUESTION: Pattern = { name: 'A LEADING QUESTION', answer: 'DO NOT SWING: GUARD', tell: 40, range: [80, 360], acts: ['dash', 'back', 6, 'dash', 'heavy'], rest: 52, every: 340 };
/** Two blows that teach you to guard, and a throw for having learned it. */
const LAST_WORD: Pattern = { name: 'THE LAST WORD', answer: 'GUARD TWO, THEN JUMP THE THROW', tell: 44, range: [90, 420], acts: ['heavy', 'kick', 10, 'throw'], rest: 54, every: 340 };

// The masters' own habits and announced attacks, one master at a time. Made of blows they already had; the names are the game's own.
/** Hideo Arakawa: one blow with everything in it. Whoever lets it pass has all the time in the world. */
const ONE_TRUE_BLOW: Pattern = { name: 'ONE TRUE BLOW', answer: 'LET IT MISS, THEN ANSWER', tell: 52, range: [90, 260], acts: ['heavy'], rest: 56, every: 420, first: 300 };

/** Lin Zhaoyu: the strike is only the way in. There is a door between the two, and it can be closed. */
const STRIKE_AND_THROW: Pattern = { name: 'KICK, STEP, THROW', answer: 'STRIKE BETWEEN THE TWO, OR JUMP', tell: 40, range: [90, 320], acts: ['kick', 14, 'throw'], rest: 50, every: 400, first: 260 };

/** Han Seo-yeon: through the air, out, and through the air again. The first is there to be guarded; the second can be met. */
const TEN_THOUSANDTH: Pattern = { name: 'THE TEN THOUSANDTH KICK', answer: 'GUARD ONE, MEET THE NEXT', tell: 42, range: [120, 330], acts: ['jump', 'back', 8, 'jump'], rest: 48, every: 400, first: 260 };

/** Kru Somchai: three steps forward on an even beat, and the elbow is the third. */
const WALK_INTO_IT: Pattern = { name: 'WALK INTO MY ELBOW', answer: 'GUARD TWO, STEP BACK FROM THE THIRD', tell: 42, range: [90, 340], acts: ['punch', 14, 'kick', 14, 'heavy'], rest: 52, every: 400, first: 260 };

/** Ligaya Santos: one beat, and each wait shorter than the last. */
const BEAT_GETS_FASTER: Pattern = { name: 'THE BEAT GETS FASTER', answer: 'KEEP GUARDING UNTIL IT STOPS', tell: 40, range: [90, 320], acts: ['punch', 20, 'punch', 13, 'punch', 6, 'kick', 'heavy'], rest: 54, every: 400, first: 260 };

/** Pak Surya: the one who steps away was only the reflection. */
const IN_THE_WATER: Pattern = { name: 'THE MOUNTAIN IN THE WATER', answer: 'DO NOT FOLLOW: GUARD, THEN ANSWER', tell: 40, range: [80, 300], acts: ['back', 18, 'dash', 'low', 'heavy'], rest: 52, every: 520, first: 260 };

/** Colette Marchand: two kicks to keep somebody where they are, and a step out of the answer. */
const POLITE_REFUSAL: Pattern = { name: 'A POLITE REFUSAL', answer: 'GUARD BOTH, THEN GO AFTER HER', tell: 38, range: [100, 340], acts: ['kick', 8, 'heavyKick', 'back'], rest: 50, every: 380, first: 260 };

/** Viktor Sokolov: straight in to take hold. A guard is no help at all. */
const SACK_OF_GRAIN: Pattern = { name: 'THE SACK OF GRAIN', answer: 'IT IS A THROW: JUMP, OR HIT FIRST', tell: 44, range: [120, 420], acts: ['dash', 'throw'], rest: 54, every: 400, first: 260 };

// Ravi Varma's weapon duel. The names of these attacks, Agni Vyuha among them, are the game's own; they are not
// taken from any lineage. Practitioners should look at the movements before anyone calls them authentic.
/** A step out, then the whole blade round at the height of the ribs: a crouch does not go under it. */
const TURNING_STEP: Pattern = { name: 'THE TURNING STEP', answer: 'STAY OUT, OR RAISE THE SHIELD', tell: 44, range: [90, 420], acts: ['back', 'dash', 'heavyKick'], rest: 50, every: 300, first: 100, shielded: true };
/** Low, then a leap with the blade coming down. */
const LION_LEAPS: Pattern = { name: 'THE LION LEAPS', answer: 'FROM ABOVE: SHIELD, OR STEP UNDER', tell: 42, range: [150, 400], acts: ['jump'], rest: 46, every: 300, first: 100 };
/** The final test: a level cut, a rising one, a step out behind the shield to catch the answer, in again, and one great diagonal. */
const AGNI_VYUHA: Pattern = { name: 'AGNI VYUHA', answer: 'SHIELD UP. PARRY OR STEP BACK FROM THE LAST CUT', tell: 66, range: [90, 440], acts: ['punch', 'kick', 'back', 'guard', 'dash', 'agni'], rest: 80, every: 240, first: 30, shielded: true };

const RAVI_DUEL: Pick<Foe, 'duel' | 'phases'> = {
  duel: { theirs: { id: 'valumParichayum', look: RAVI_SET }, ours: { id: 'valumParichayum', look: KAI_SET } },
  phases: [
    // He keeps the point of the sword between them, cuts once or twice, and waits to see what comes back.
    { at: 1, title: 'THE SPACE BETWEEN', rules: [], habits: { reach: 150, pause: 1.35, deflect: 0.25, combos: [['punch'], ['punch', 'punch'], ['kick'], ['punch', 'kick'], ['heavy']] } },
    // The shield begins to answer, and the cuts come from every side.
    { at: 0.66, title: 'SHIELD AND BLADE', says: 'Good. You have stopped looking at the sword. Now look at the shield.', rules: [], patterns: [TURNING_STEP, LION_LEAPS], habits: { reach: 140, pause: 1.1, deflect: 0.6, combos: [['punch', 'punch', 'kick'], ['kick'], ['throw', 'punch'], ['throw', 'heavy'], ['heavy'], ['punch', 'kick']] } },
    { at: 0.33, title: 'AGNI VYUHA', says: 'One lesson is left. You will see it coming. That is the lesson.', rules: [], patterns: [AGNI_VYUHA], habits: { reach: 145, pause: 1.2, deflect: 0.6, combos: [['punch', 'punch', 'kick'], ['throw', 'punch'], ['kick'], ['heavyKick'], ['punch', 'punch']] } },
  ],
};

export const REGIONS_1: readonly Region[] = [
  // ================================================================== 1
  {
    id: 'gates',
    title: 'THE THREE GATES',
    theme: 'Discipline',
    intro: [
      ['narrator', 'Beyond the mountains the road divides. Thirty seals, thirty masters, and somebody walking ahead of Kai, opening doors that were meant to stay closed.'],
      ['devran', 'You felt three arts answer you at the shrine. There are thirty masters out there. Do not go to take them. Go to be recognised.'],
      ['kai', 'And if they say no?'],
      ['devran', 'Then you listen to why. That will be worth more than the seal.'],
    ],
    masters: [
      {
        id: 'japan', name: 'HIDEO ARAKAWA', from: 'JAPAN', art: 'KARATE', place: 'The Sunset Dojo', power: 'Dragon Fist',
        body: 'masterKarate', look: { gi: '#f6f4ee', giShade: '#b4b4bc', pants: '#f6f4ee', pantsShade: '#b4b4bc', trim: '#dcdcdc', belt: '#1e1c22', beltShade: '#0c0b0e' },
        extras: [{ k: 'beard', color: '#9a9698', full: true }],
        ui: '#f1ead8', kit: KITS.straight,
        temper: { aggression: 0.7, dash: 0.5, punish: 1.3, jumpiness: 0.1, retreat: 0.4 }, hp: 100,
        rules: [{ k: 'punish', damage: 1.4 }],
        // He stands and lets it come: few blows, half of them heavy, and nearly all of them alone.
        habits: { reach: 132, advance: 0.35, pause: 1.6, combos: [['heavy'], ['heavy'], ['kick'], ['punch', 'punch'], ['heavyKick']] },
        patterns: [ONE_TRUE_BLOW],
        before: [
          ['foe', 'You bowed to the floor before you bowed to me. Good. The floor has taught more people than I have.'],
          ['kai', 'I came about the seal.'],
          ['foe', 'Everyone does. I will stand here. I will not chase you. Show me one attack you truly mean.'],
        ],
        after: [
          ['foe', 'You stopped swinging the moment you started looking. That is the whole art.'],
          ['kai', 'You could have ended it three times.'],
          ['foe', 'Four. The seal knows you now. Men in grey came last month and asked it nothing. They only stood close, and listened.'],
        ],
        rematch: 'The floor is swept, and I have thought about the last time. Come. One attack that you mean.',
        lost: 'You attack because waiting frightens you. Wait. Let me miss, and then answer.',
        lesson: 'One blow you mean is worth ten you do not.',
      },
      {
        id: 'china', name: 'LIN ZHAOYU', from: 'CHINA', art: 'SANDA', place: 'The Moon Gate Courtyard', power: 'Lightning Strike',
        signature: { damage: 13, lunge: 7 },
        body: 'mira', look: { ...SKIN.light, outfit: 'sanda', hairdo: 'ponytail', gi: '#c8342c', giShade: '#7c1a18', pants: '#22242e', pantsShade: '#12131a', trim: '#f0c860', belt: '#22242e', beltShade: '#101118', accent: '#8c1f1c', accentShade: '#541010', hair: BLACK, streak: '#c8342c', hands: '#22242e', handsShade: '#12131a' },
        ui: '#ff9a7a', kit: KITS.boxer, temper: { aggression: 0.7, dash: 1.5, throws: 1.3, retreat: 0.6 }, hp: 100,
        rules: [{ k: 'charged', rate: 1.8 }],
        // Never one thing alone: every strike is the start of the next one, and the last of them is a throw.
        habits: { reach: 100, pause: 1.4, link: 0.65, follow: 0.5, combos: [['kick', 'heavyKick'], ['punch', 'kick'], ['punch', 'punch', 'kick'], ['kick', 'heavy'], ['punch', 'punch', 'heavy']] },
        patterns: [STRIKE_AND_THROW],
        before: [
          ['foe', 'You are late. The lesson began when you came through the gate.'],
          ['kai', 'I have not done anything yet.'],
          ['foe', 'Exactly. Kick, catch, throw, breathe. If you need a moment between them, somebody will take it from you.'],
        ],
        after: [
          ['foe', 'Better! You stopped finishing one thought before you began the next.'],
          ['foe', 'The grey men asked my students what the seal sounds like. I told them it sounds like a door being shut in their faces.'],
          ['kai', 'Sounds like? They are not trying to break them, then.'],
        ],
        rematch: 'On time today. Good. Then there is nothing to talk about. Begin.',
        lost: 'My energy fills quickly. Guard when you see me gather, then hit me while I recover.',
        lesson: 'Between two moves there is a door. Close it yourself.',
      },
      {
        id: 'korea', name: 'HAN SEO-YEON', from: 'SOUTH KOREA', art: 'TAEKWONDO', place: 'The Winter Hall', power: 'Sky Breaker',
        signature: { damage: 14, knockback: 10 },
        body: 'mira', look: { ...SKIN.fair, outfit: 'dobok', hairdo: 'ponytail', gi: '#f4f6fa', giShade: '#aeb6c6', pants: '#f0f2f8', pantsShade: '#a8b0c2', trim: '#1c2030', belt: '#16181f', beltShade: '#08090c', accent: '#3a62b8', accentShade: '#213c78', hair: BLACK, streak: '#5a86e0', hands: '#f0f2f8', handsShade: '#a8b0c2' },
        ui: '#a9c8ff', kit: KITS.kicker, temper: { aggression: 1.6, jumpiness: 2.4, evade: 1.3, retreat: 1.1, throws: 0.3 }, hp: 100,
        rules: [{ k: 'seen' }],
        // Long kicks from outside, never begun the same way twice, and gone again before the answer comes.
        habits: { reach: 142, pause: 0.3, leave: 0.7, varies: true, combos: [['kick'], ['kick', 'heavyKick'], ['heavyKick'], ['kick', 'heavy'], ['kick', 'kick']] },
        patterns: [TEN_THOUSANDTH],
        before: [
          ['foe', 'I have won eleven championships. Do you know what I remember? The one kick that did not land.'],
          ['kai', 'What did you do about it?'],
          ['foe', 'I threw it ten thousand more times, and then I never threw it twice in a row again. Come. I learn quickly.'],
        ],
        after: [
          ['foe', 'You changed before I could name it. Nobody has made me guess in years.'],
          ['foe', 'Take the seal\'s greeting with you. And be careful at the pass. The person guarding it was a student here, once.'],
          ['kai', 'Here? What happened?'],
          ['foe', 'They saw what one stolen technique can do. They decided that nobody should learn anything again.'],
        ],
        rematch: 'I have been practising against what you did. You will have to do something else.',
        lost: 'I saw that attack coming because I had just seen it twice. Change it.',
        lesson: 'Practise it ten thousand times. Then do something else.',
      },
    ],
    boss: {
      id: 'gatekeeper', name: 'THE GATEKEEPER', from: 'COMMANDER OF THE ORDER', art: 'THE CLOSED GATE', place: 'The Iron Pass', power: 'Barred Door',
      signature: { damage: 15, guardDamage: 45 },
      body: 'stranger', build: 1.18, look: { gi: '#3a4250', giShade: '#1e2430', pants: '#2c323e', pantsShade: '#171b24', trim: '#d8b45a', belt: '#8a6a2c', beltShade: '#4e3a16', accent: '#2f4a5a', accentShade: '#182a34', mask: '#cfd6da', iris: '#7fe0ff', hands: '#4a4038', handsShade: '#2a2420' },
      extras: [{ k: 'circlet', color: '#c89a3c', gem: '#7fe0ff' }],
      ui: '#9fd8ea', kit: KITS.straight, temper: { aggression: 0.7, dash: 0.4, punish: 1.3, jumpiness: 0.1, retreat: 0.3, blockChance: 1.2 }, hp: 160,
      rules: [],
      phases: [
        { at: 1, title: 'THE CLOSED GATE', rules: [{ k: 'gate', every: 420, hold: 200 }], patterns: [BAR_FALLS] },
        { at: 0.67, title: 'THE GROUND REMEMBERS', says: 'The ground here has carried a hundred thieves. It remembers their feet.', rules: [{ k: 'pulse', every: 330, damage: 8 }], patterns: [TURNED_AWAY] },
        { at: 0.34, title: 'THE WARD', says: 'I buried them myself. I will not dig again!', rules: [{ k: 'ward' }, { k: 'pulse', every: 420, damage: 8 }], patterns: [BAR_FALLS, TURNED_AWAY] },
      ],
      before: [
        ['narrator', 'The three seals tremble together. In the pass ahead, a figure stands where the road should be.'],
        ['foe', 'Turn back. I am not your enemy. I am the last door between you and what you are carrying.'],
        ['kai', 'You were a student in the Winter Hall.'],
        ['foe', 'I was. A friend of mine learned one thing too many there, and sold it. I buried the people it was used on.'],
        ['kai', 'So you close every door?'],
        ['foe', 'Knowledge kills. A closed gate never hurt anyone. Come and try to open me.'],
      ],
      after: [
        ['foe', 'You threw me when you could not break me. You found another way through.'],
        ['kai', 'A gate opens too. That is the difference between a gate and a wall.'],
        ['foe', 'Then hear this. The Order is not stealing seals. We sit beside them and learn who they answer to. They have started answering to you.'],
        ['foe', 'You are the second to come this week. The first wore a face of bone, and did not ask me to open. They asked whether I was tired.'],
        ['kai', 'What did you say?'],
        ['foe', 'That a door is not tired. ...I have been thinking about it ever since.'],
      ],
      rematch: 'The road stays open. This is only to find out whether I would lose again.',
      lost: 'Strikes will not open a closed gate. Take hold of me and throw me.',
      lesson: 'A gate is a wall that trusts someone.',
    },
    outro: [
      ['narrator', 'The Gatekeeper lifts the bar from the pass and does not put it back.'],
      ['kai', 'They are listening to who the seals answer to. Why would they want to know that?'],
    ],
    closing: [
      {
        panel: 'order',
        lines: [
          ['narrator', 'Far away, in front of a sealed gate, three lamps out of thirty begin to burn a different colour.'],
          ['messenger', 'The pass is open. The Gatekeeper lifted the bar with their own hands.'],
          ['sovereign', 'And the three seals? He has taken them?'],
          ['messenger', 'No. They answered him, and he left them where they were.'],
          ['sovereign', 'Then he is not a thief, and we do not know what he is. Send the Twin Fang.'],
        ],
      },
      {
        panel: 'road',
        lines: [
          ['kai', 'Three masters. I came to beat them, and I spent most of it finding out what I was doing wrong.'],
          ['kai', 'Twenty-seven to go. And somebody has been following me since the pass, whistling.'],
        ],
      },
    ],
  },
  // ================================================================== 2
  {
    id: 'rhythm',
    title: 'THE RIVER OF BLADES',
    theme: 'Rhythm',
    intro: [
      ['narrator', 'South, where the air is warm and wet and every village has its own drum.'],
      ['ren', 'You are the one the grey men keep asking about. I expected somebody taller.'],
      ['kai', 'And you are?'],
      ['ren', 'Ren. My teacher vanished the night the Order visited. I have been following them ever since. You are louder than they are, but you are going the same way.'],
    ],
    masters: [
      {
        id: 'thailand', name: 'KRU SOMCHAI', from: 'THAILAND', art: 'MUAY THAI', place: 'The Riverside Camp', power: 'Thunder Elbow',
        signature: { guardDamage: 55, damage: 14 },
        body: 'kaen', build: 1.06, look: { ...SKIN.tan, outfit: 'muayThai', hairdo: 'spiky', gi: '#c9925f', giShade: '#94603a', pants: '#c22a34', pantsShade: '#7a1620', trim: '#f4d060', belt: '#f4d060', beltShade: '#b08a28', hair: BLACK, iris: '#5a3a20', accent: '#f4d060', accentShade: '#b08a28', hands: '#f2ece0', handsShade: '#b4aa98' },
        extras: [{ k: 'headband', color: '#f0c448', mark: '#c22a34' }],
        ui: '#ffcf6a', kit: KITS.boxer, temper: { aggression: 1.3, dash: 1.1, throws: 1.4, retreat: 0.3 }, hp: 105,
        rules: [{ k: 'armour' }],
        // Always coming forward on the same even beat, and straight through whatever is small.
        habits: { reach: 88, pause: 1.5, through: 0.3, combos: [['punch', 'heavy'], ['punch'], ['kick', 'heavy'], ['punch'], ['heavy'], ['punch', 'kick'], ['kick']] },
        patterns: [WALK_INTO_IT],
        before: [
          ['foe', 'Eat first. You cannot learn on an empty stomach, and you cannot be hit on a full one. So eat half.'],
          ['kai', 'You are not going to ask why I am here?'],
          ['foe', 'You are here to walk into my elbow. Everybody is. I do not step back from small things. Remember that.'],
        ],
        after: [
          ['foe', 'You stopped tickling and started hitting. Good! Eat the other half.'],
          ['foe', 'They took a boy from the next camp. He could copy anything he saw. They were pleased about that. I was not.'],
        ],
        rematch: 'You have eaten? Half? Good. Then come and walk into my elbow again.',
        lost: 'Light blows do not move me. Hit me with something heavy, or throw me.',
        lesson: 'Do not step back from small things.',
      },
      {
        id: 'philippines', name: 'LIGAYA SANTOS', from: 'THE PHILIPPINES', art: 'ARNIS', place: 'The Boat Shore', power: 'Phantom Blades',
        body: 'mira', look: { ...SKIN.tan, outfit: 'arnis', hairdo: 'ponytail', gi: '#f0e4c4', giShade: '#b49c70', pants: '#6e2434', pantsShade: '#40121e', trim: '#e0a840', belt: '#c83a2c', beltShade: '#7c1e18', accent: '#e8842a', accentShade: '#964c10', hair: BLACK, streak: '#a87838', hands: '#7a3a28', handsShade: '#4a2016' },
        extras: [{ k: 'headband', color: '#c83a2c' }],
        ui: '#ffd9a0', kit: KITS.staff, temper: { aggression: 1.35, dash: 1.2, evade: 1.2, retreat: 0.8 }, hp: 100,
        rules: [{ k: 'rage', at: 0.5, damage: 1.2 }],
        // Many light strikes that run into each other, and less and less time between them.
        habits: { reach: 112, pause: 1.9, quicken: 0.3, link: 0.85, combos: [['punch', 'punch', 'kick'], ['punch', 'kick'], ['kick', 'kick'], ['punch', 'punch', 'heavy'], ['kick', 'kick']] },
        patterns: [BEAT_GETS_FASTER],
        before: [
          ['foe', 'My grandmother taught this with fishing poles, because soldiers had taken the sticks. The hand remembers the pattern, whatever it is holding.'],
          ['kai', 'You are not holding anything.'],
          ['foe', 'You will not feel any difference. Listen for the beat. It gets faster.'],
        ],
        after: [
          ['foe', 'You heard it change! Most people only hear it when they are already on the sand.'],
          ['foe', 'Two of the Order\'s people came by boat. They finished each other\'s sentences. I did not like it.'],
          ['ren', 'The Twin Fang. They were in my teacher\'s village too.'],
        ],
        rematch: 'The tide is right and my hands are bored. Listen for the beat. I have changed it.',
        lost: 'I speed up when I am tired. Keep something in hand for the second half.',
        lesson: 'The pattern lives in the hand, not in the weapon.',
      },
      {
        id: 'indonesia', name: 'PAK SURYA', from: 'INDONESIA', art: 'PENCAK SILAT', place: 'The Terraces', power: 'Shadow Dance',
        body: 'masterKarate', look: { ...SKIN.tan, outfit: 'pangsi', hairdo: 'cropped', gi: '#22242c', giShade: '#0f1016', pants: '#1c1e26', pantsShade: '#0c0d12', trim: '#c89a3c', belt: '#8c5a2c', beltShade: '#543214', accent: '#22242c', accentShade: '#0f1016', hair: GREY },
        extras: [{ k: 'headcloth', color: '#7a4424', print: '#d8a860' }, { k: 'beard', color: '#a8a6ac', full: true }],
        ui: '#d8c090', kit: KITS.serpent, temper: { aggression: 0.9, bait: 2, evade: 0.6, punish: 1.2, retreat: 1.2 }, hp: 100,
        rules: [{ k: 'ghost' }],
        // Not there when the blow arrives, and straight back in along the floor.
        habits: { reach: 118, advance: 0.7, pause: 0.9, slip: 0.3, combos: [['low'], ['low', 'heavy'], ['punch', 'kick'], ['low'], ['kick']] },
        patterns: [IN_THE_WATER],
        before: [
          ['foe', 'Sit. Look at the water in the terraces. Tell me where the mountain is.'],
          ['kai', 'Behind me. That is only its reflection.'],
          ['foe', 'And yet you looked at the water. When I am far away I am a reflection too. Come close, and I am a man.'],
        ],
        after: [
          ['foe', 'You walked through the reflection. Good. Few people trust their feet more than their eyes.'],
          ['foe', 'Someone with a face of bone stood here at the new moon. They looked into my water for an hour, and then they apologised to it.'],
          ['foe', 'The seal here has been restless. It leans, like a plant toward a window. Tonight it leans toward you.'],
        ],
        rematch: 'The mountain is back in the water. Come and look for me beside it.',
        lost: 'I fade when I am far away. Stay close to me, and you will see everything.',
        lesson: 'Trust your feet before your eyes.',
      },
    ],
    boss: {
      id: 'twinfang', name: 'THE TWIN FANG', from: 'COMMANDER OF THE ORDER', art: 'TWO BLADES, ONE MIND', place: 'The Drowned Temple', power: 'Second Bite',
      body: 'yoru', look: { ...SKIN.tan, gi: '#1e5a54', giShade: '#0e322e', pants: '#17403c', pantsShade: '#0a2220', trim: '#b8f04a', belt: '#b8f04a', beltShade: '#6a9420', hair: ['#1c3a2c', '#3c7a52', '#b8f04a'], iris: '#d8ff6a', accent: '#6a9420', accentShade: '#3a5410', mask: '#0e2a28' },
      ui: '#c8f07a', kit: KITS.shade, styles: ['kalaripayattu', 'capoeira'], temper: { aggression: 1.25, dash: 1.5, evade: 1.4, retreat: 0.9 }, hp: 160,
      rules: [],
      phases: [
        { at: 1, title: 'THE FIRST FANG', rules: [{ k: 'shift', every: 300 }], patterns: [TWO_BITES] },
        { at: 0.5, title: 'THE SECOND FANG', says: 'My turn, sister. No. Mine. Ours.', rules: [{ k: 'shift', every: 200 }, { k: 'rage', at: 1, damage: 1.15 }], patterns: [CLOSING_JAW, TWO_BITES] },
      ],
      before: [
        ['foe', 'We were two. Sister and brother. We finished each other\'s attacks.'],
        ['foe', 'Then one of us died, and the Order taught the other how to be both. It does not hurt any more. Nothing does.'],
        ['ren', 'My teacher. An old man with a wooden flute. Where is he?'],
        ['foe', 'He would not teach us his rhythm. We learned it anyway, by listening to him ask us to stop.'],
        ['kai', 'Ren. Let me take this one. You are shaking.'],
      ],
      after: [
        ['foe', 'It went quiet. For a moment there was only one of us in here.'],
        ['ren', 'Where is he?'],
        ['foe', 'Alive. In the north, with the Marshal. He still plays. The guards pretend they cannot hear it.'],
      ],
      rematch: 'It is quieter in here now. We would like to fight you once without being angry.',
      lost: 'We change every few breaths. Watch the feet: low is one of us, swaying is the other.',
      lesson: 'Grief can learn to fight. It cannot learn to rest.',
    },
    outro: [
      ['ren', 'He is alive. All right. All right.'],
      ['ren', 'I am coming with you. Do not make a speech about it.'],
      ['kai', 'I was not going to.'],
      ['ren', 'You were breathing in.'],
    ],
    closing: [
      {
        panel: 'north',
        lines: [
          ['narrator', 'Far to the north stands a fortress the colour of ash. One of its windows has a light in it.'],
          ['narrator', 'Somebody in there is playing a flute. The guards have stopped walking, so that their boots do not get in the way.'],
          ['messenger', 'The Twin Fang will not come back. And he does not walk alone any more.'],
          ['sovereign', 'How many seals?'],
          ['messenger', 'Six have answered him. He leaves every one where it is. People have begun to stand in their doors when he goes by.'],
          ['sovereign', 'Then blades are the wrong tool. Let the law have him. Wake the Judge.'],
        ],
      },
      {
        panel: 'river',
        lines: [
          ['ren', 'North is the other way. You know that.'],
          ['kai', 'I know. The seals go west first. We will get to him, Ren.'],
          ['ren', 'You said "we".'],
          ['kai', 'You said not to make a speech about it.'],
          ['narrator', 'Lamps come out along the river, one after another. Neither of them says anything for a long time. It is not that kind of quiet.'],
        ],
      },
    ],
  },
  // ================================================================== 3
  {
    id: 'measure',
    title: 'THE LONG MEASURE',
    theme: 'Judgement',
    intro: [
      ['narrator', 'West, along roads that armies used. In every town there is a notice on the door of the training hall: CLOSED, PENDING JUDGEMENT.'],
      ['mira', 'You are Kai. The seal in our training ground said so. Well, it hummed. I have been told I read too much into it.'],
      ['kai', 'You can hear them?'],
      ['mira', 'I can hear when they are out of balance. Since you started walking, they have all been humming the same note. I am Mira, and that worries me.'],
    ],
    masters: [
      {
        id: 'india', name: 'RAVI VARMA', from: 'INDIA', art: 'KALARIPAYATTU', place: 'The Dawn Kalari', power: 'Serpent Combination',
        body: 'masterKarate', look: { ...SKIN.brown, outfit: 'kalari', hairdo: 'tied', gi: '#b9591f', giShade: '#6e2f14', pants: '#b9591f', pantsShade: '#6e2f14', trim: '#33292a', belt: '#2f2a2e', beltShade: '#151216', accent: '#b9591f', accentShade: '#6e2f14', hair: ['#17151b', '#34323a', '#77757f'], iris: '#5a3a20', hands: '#6a4228', handsShade: '#3c2414' },
        extras: [{ k: 'beard', color: '#b8b4b6', long: true }, { k: 'moustache', color: '#d0ccce' }],
        ui: '#ffc27a', kit: KITS.serpent, temper: { aggression: 0.85, punish: 1.25, bait: 1.5, retreat: 0.9, blockChance: 1.4 }, hp: 105,
        rules: [{ k: 'mend' }],
        ...RAVI_DUEL,
        before: [
          ['foe', 'You step in with the right foot, touch the earth, touch your brow. Somebody taught you well.'],
          ['kai', 'My teacher, Devran. He said the ground is the first master.'],
          ['foe', 'Then he was also taught well. In this kalari we learn to heal a body before we learn to strike one. The sword comes last of all.'],
          ['narrator', 'He takes a second sword and a second shield from the wall, weighs them against his own, and holds them out to Kai.'],
          ['kai', 'I have never held one of these.'],
          ['foe', 'It is the twin of mine: no longer, and no sharper. First learn the space between us. It belongs to neither. Whoever forgets that is cut.'],
        ],
        after: [
          ['foe', 'You did not let me rest. That was not cruelty. It was attention.'],
          ['foe', 'The sword goes back on the wall. What it taught you about distance goes with you, into your open hand.'],
          ['foe', 'Kalaripayattu answered you once, under the shrine. It answers again, and more gladly. Mira, go with this one. They will need someone who listens.'],
          ['mira', 'I had already packed, Gurukkal.'],
        ],
        rematch: 'You are walking well. Let us see what needs mending today, and which of us needs it.',
        lost: 'Left alone, I recover. Stay near me, turn the slow cut aside with your shield, and answer it at once.',
        lesson: 'Learn to mend what you are able to break.',
      },
      {
        id: 'france', name: 'COLETTE MARCHAND', from: 'FRANCE', art: 'SAVATE', place: 'The Rooftop Salle', power: 'Flash Kick',
        signature: { damage: 14 },
        body: 'mira', look: { ...SKIN.fair, outfit: 'savate', hairdo: 'ponytail', gi: '#22305c', giShade: '#121a36', pants: '#e8e4dc', pantsShade: '#a8a298', trim: '#e8e4dc', belt: '#c8343c', beltShade: '#7a1a20', accent: '#c8343c', accentShade: '#7a1a20', hair: ['#5a2414', '#a84a24', '#e88a4a'], streak: '#e88a4a', iris: '#4a7a5a', hands: '#c8343c', handsShade: '#7a1a20' },
        ui: '#a8b8f0', kit: KITS.kicker, temper: { aggression: 1.1, evade: 1.6, bait: 1.8, throws: 0.2, retreat: 1.4 }, hp: 100,
        rules: [{ k: 'hourglass', seconds: 60 }],
        // Keeps a leg's length between them: whoever walks in is met on the way, and she gives ground, not blows.
        habits: { reach: 160, keep: 175, pause: 1.7, stop: 0.35, combos: [['kick'], ['kick', 'heavyKick'], ['kick'], ['heavyKick']] },
        patterns: [POLITE_REFUSAL],
        before: [
          ['foe', 'You have one minute. I am teaching at six, and I am never late.'],
          ['kai', 'You would settle a seal in one minute?'],
          ['foe', 'My dear, I would settle it in thirty seconds, but it is polite to let a guest speak. Shoes on, please. This is a rooftop, not a beach.'],
        ],
        after: [
          ['foe', 'Fifty-something seconds. You see? Hesitation was the only thing in your way.'],
          ['foe', 'A man who calls himself a judge measured my kick with a ruler. He wrote down "acceptable". I have never been so insulted.'],
        ],
        rematch: 'One minute, as always. I have a class at six, as always. You may keep your shoes on.',
        lost: 'I only need to last one minute. You need to catch me. Come forward!',
        lesson: 'Elegance is what is left when you stop hesitating.',
      },
      {
        id: 'russia', name: 'VIKTOR SOKOLOV', from: 'RUSSIA', art: 'SAMBO', place: 'The Birch Hall', power: 'Iron Grip',
        signature: { damage: 14, knockback: 4 },
        body: 'kaen', build: 1.2, look: { ...SKIN.fair, outfit: 'sambo', hairdo: 'short', gi: '#2f5ab0', giShade: '#1a3470', pants: '#23262e', pantsShade: '#121419', trim: '#f0f0f0', belt: '#d8dce4', beltShade: '#8c94a4', hair: ['#7a5a24', '#cda550', '#f4dc8c'], iris: '#6a9ac8', accent: '#d8dce4', accentShade: '#8c94a4', hands: '#d8dce4', handsShade: '#8c94a4' },
        extras: [{ k: 'beard', color: '#d0a850', full: true }],
        ui: '#9ac0f0', kit: KITS.wrestler, temper: { aggression: 1, dash: 1.2, throws: 2.4, retreat: 0.3, jumpiness: 0.2 }, hp: 110,
        rules: [{ k: 'grip', damage: 1.5 }],
        // Hands first: runs in to take hold, whatever is in the way.
        habits: { reach: 90, pause: 1.6, seize: 0.6, combos: [['heavy'], ['punch'], ['punch', 'kick'], ['kick']] },
        patterns: [SACK_OF_GRAIN],
        before: [
          ['foe', 'Long journey. Cold hands. Tea, then we fight, then more tea.'],
          ['kai', 'You are the first one who seems happy to see me.'],
          ['foe', 'My students are gone to the cities. I have been throwing a sack of grain since November. The grain does not even try to escape. You will try, yes?'],
        ],
        after: [
          ['foe', 'You slipped out! Twice! The grain could learn from you.'],
          ['foe', 'The judge will ask you which art is best. Do not answer. It is a trap, and also a stupid question.'],
        ],
        rematch: 'You came back! The tea is hot. First we fight, so that we have earned it.',
        lost: 'When I take hold of you, press throw at once and break free. Or do not let me come so close.',
        lesson: 'To hold someone, first let them come.',
      },
    ],
    boss: {
      id: 'judge', name: 'THE IRON JUDGE', from: 'COMMANDER OF THE ORDER', art: 'THE LEDGER', place: 'The Hall of Verdicts', power: 'Final Sentence',
      signature: { damage: 17 },
      body: 'stranger', look: { gi: '#5a5c66', giShade: '#30323a', pants: '#3c3e48', pantsShade: '#1f2028', trim: '#e8e4d8', belt: '#c8ccd4', beltShade: '#7c808a', accent: '#4a4e5c', accentShade: '#262934', mask: '#8c929e', iris: '#ff6a4a', hands: '#c8ccd4', handsShade: '#7c808a' },
      extras: [{ k: 'circlet', color: '#e8e4d8', gem: '#ff6a4a' }],
      ui: '#d0d4de', kit: KITS.straight, temper: { aggression: 0.9, punish: 1.4, blockChance: 1.2, retreat: 0.6 }, hp: 170,
      rules: [],
      phases: [
        { at: 1, title: 'EVIDENCE', rules: [{ k: 'seen' }], patterns: [THREE_EXHIBITS] },
        { at: 0.6, title: 'CROSS-EXAMINATION', says: 'You answer quickly. Guilty people do.', rules: [{ k: 'punish', damage: 1.4 }], patterns: [LEADING_QUESTION] },
        { at: 0.28, title: 'SENTENCE', says: 'I have never needed a second page before.', rules: [{ k: 'seen' }, { k: 'charged', rate: 2 }], patterns: [LAST_WORD, THREE_EXHIBITS] },
      ],
      before: [
        ['foe', 'Savate: acceptable. Sambo: useful. Kalaripayattu: old. I have weighed nineteen arts, and I will strike out all but one.'],
        ['mira', 'You cannot weigh them against each other. They were made for different ground.'],
        ['foe', 'Ground can be levelled. Which is the best, boy? You carry several. You must have a favourite.'],
        ['kai', 'I was warned about that question.'],
      ],
      after: [
        ['foe', 'Inconclusive. In thirty years I have never written that word.'],
        ['kai', 'What happens to the arts you strike out?'],
        ['foe', 'They are forgotten. That is the design. One perfect style, held by one person. I only keep the ledger. The one who asked for it is sealed, and is patient.'],
      ],
      rematch: 'I have opened a new page. It has no verdict on it. Help me leave it that way.',
      lost: 'I admit no evidence twice. Never show me the same attack three times.',
      lesson: 'The question "which is best" has already forgotten "for whom".',
    },
    outro: [
      ['mira', 'The ledger has a column at the end. It is headed "Recognises". The same name is written on every line.'],
      ['kai', 'Mine.'],
      ['ren', 'Well. At least they spelled it correctly.'],
    ],
    closing: [
      {
        panel: 'lighthouse',
        lines: [
          ['narrator', 'On the edge of a warm sea stands a lighthouse. Its lamp has not turned for nine years, and the ships have learned to stay away.'],
          ['messenger', 'Nine seals have answered him. The Judge has given a verdict. It was "inconclusive".'],
          ['sovereign', 'Thirty years of weighing, and that is what he weighed?'],
          ['messenger', 'There are three of them now. They argue about supper. It is... They do not walk like people who are afraid.'],
          ['sovereign', 'They have promised each other something, then. Good. Send them to the one who knows what a promise costs.'],
        ],
      },
      {
        panel: 'camp',
        lines: [
          ['mira', 'You both sleep with your shoes on. I noticed. I have started doing it too.'],
          ['ren', 'It is not a rule. It is only sensible.'],
          ['kai', 'What are they humming tonight, Mira?'],
          ['mira', 'The same note as every night. But I have been hearing it wrongly. I thought it was a warning.'],
          ['kai', 'And what is it?'],
          ['mira', 'It is what people do when they are waiting for somebody, and they have just heard the gate.'],
        ],
      },
    ],
  },
  // ================================================================== 4
  {
    id: 'answers',
    title: 'THE SEA OF ANSWERS',
    theme: 'Reply',
    intro: [
      ['narrator', 'Warm stone, olive trees, and a sea that has watched every kind of war and remembers all of them.'],
      ['mira', 'Everyone here fights second. They let you begin, and then they finish.'],
      ['ren', 'So we do not begin. We stand very still, and we all grow old together.'],
    ],
    masters: [
      {
        id: 'israel', name: 'NOA BEN-AMI', from: 'ISRAEL', art: 'KRAV MAGA', place: 'The Hill Terrace', power: 'Counter Force',
        signature: { damage: 14, hitstun: 0 },
        body: 'mira', look: { ...SKIN.light, outfit: 'kravMaga', hairdo: 'ponytail', gi: '#5c6448', giShade: '#343a26', pants: '#3a3e34', pantsShade: '#1f221b', trim: '#d8d0b0', belt: '#2a2c26', beltShade: '#141511', accent: '#3a3e34', accentShade: '#1f221b', hair: BROWN, streak: '#8c6240', iris: '#5a7a4a', hands: '#2a2c26', handsShade: '#141511' },
        ui: '#d4dca8', kit: KITS.boxer, temper: { aggression: 0.95, punish: 1.5, blockChance: 1.2, parry: 1.8, retreat: 0.6 }, hp: 105,
        rules: [{ k: 'punish', damage: 1.5 }],
        before: [
          ['foe', 'I teach people how to get home. Not how to win. If you can walk away, walk away.'],
          ['kai', 'I cannot walk away from this.'],
          ['foe', 'Then be simple. I will not dance with you. You start something, I end it.'],
        ],
        after: [
          ['foe', 'You waited until I had nothing to interrupt. Good. You would get home.'],
          ['foe', 'There was a teacher on this coast who swore to guard their seal with their life. Then it cost someone else\'s life. Go gently with that one.'],
        ],
        lost: 'I hit hardest when I interrupt you. Do not swing first when I am ready for you.',
        lesson: 'Winning is a luxury. Getting home is the point.',
      },
      {
        id: 'greece', name: 'THERON KALLIAS', from: 'GREECE', art: 'PANKRATION', place: 'The Broken Stadium', power: 'Titan\'s Wrath',
        signature: { damage: 17, guardDamage: 45 },
        body: 'kaen', build: 1.22, look: { ...SKIN.tan, outfit: 'pankration', hairdo: 'curly', gi: '#c08a60', giShade: '#8a5836', pants: '#f0ead8', pantsShade: '#aca48c', trim: '#d8a840', belt: '#7a4a2c', beltShade: '#482a16', hair: ['#241812', '#4a3222', '#7c5a3c'], iris: '#5a7a9a', accent: '#d8a840', accentShade: '#94701f', hands: '#8a6040', handsShade: '#523622' },
        extras: [{ k: 'headband', color: '#b07a34', mark: '#e0b050' }, { k: 'beard', color: '#4a3020', full: true }],
        ui: '#f0d8a0', kit: KITS.wrestler, temper: { aggression: 1.15, throws: 1.8, retreat: 0.2, jumpiness: 0.2 }, hp: 115,
        rules: [{ k: 'rage', at: 0.4, damage: 1.35 }],
        before: [
          ['foe', 'On this sand there were two rules. No biting, no gouging. Everything else was called "conversation".'],
          ['kai', 'And who won?'],
          ['foe', 'Read the stones. The names are gone. The holes they dug for the starting line are still here. So. Begin!'],
        ],
        after: [
          ['foe', 'Ha! When I got angry, you got calm. The old ones would have carved that somewhere.'],
          ['foe', 'You want to know what lasts? Not the winner. The place where people stood ready.'],
        ],
        lost: 'When I am hurt I become dangerous. Keep your guard for the end, and finish it quickly.',
        lesson: 'What lasts is not the winner but the starting line.',
      },
      {
        id: 'turkey', name: 'CEMAL ÇELİK', from: 'TURKEY', art: 'YAĞLI GÜREŞ', place: 'The Festival Meadow', power: 'Iron Fortress',
        signature: { damage: 14, knockback: 11 },
        body: 'masterKarate', build: 1.28, look: { ...SKIN.tan, outfit: 'kispet', hairdo: 'cropped', gi: '#cc966a', giShade: '#94623e', pants: '#2b2628', pantsShade: '#121013', trim: '#c89a40', belt: '#4a3a2c', beltShade: '#261c14', accent: '#cc966a', accentShade: '#94623e', hair: BLACK, hands: '#cc966a', handsShade: '#94623e' },
        extras: [{ k: 'beard', color: '#1c1614' }, { k: 'moustache', color: '#2a2220', full: true }],
        ui: '#e8c89a', kit: KITS.wrestler, temper: { aggression: 0.8, dash: 0.6, throws: 2, blockChance: 1.4, retreat: 0.2, jumpiness: 0.1 }, hp: 95,
        rules: [{ k: 'fortress', open: 420 }],
        before: [
          ['foe', 'Before the match I pour oil on your back, and you pour it on mine. You help your opponent become harder to hold. Do you understand why?'],
          ['kai', 'Because an easy win is not worth having?'],
          ['foe', 'Because he is a guest. Now push. Push! You are pushing a wall. How do you open a wall?'],
        ],
        after: [
          ['foe', 'You found the door! Now I kiss your forehead, that is the custom, and you say nothing about my knee.'],
          ['foe', 'The Oathbreaker wrestled here as a child. Lost every year, came back every year. That is not a person who gives up an oath for nothing.'],
        ],
        lost: 'Blows slide off me until something opens me up. Break my guard, parry me or throw me. Then strike.',
        lesson: 'Make your opponent stronger. Then deserve the win.',
      },
    ],
    boss: {
      id: 'oathbreaker', name: 'THE OATHBREAKER', from: 'COMMANDER OF THE ORDER', art: 'A VOW UNDONE', place: 'The Empty Lighthouse', power: 'Broken Word',
      signature: { damage: 15 },
      body: 'stranger', look: { ...SKIN.tan, gi: '#6a2c3c', giShade: '#3a1420', pants: '#4a2430', pantsShade: '#281218', trim: '#e8c8a0', belt: '#d8d0c0', beltShade: '#8c8474', accent: '#7a3040', accentShade: '#44161f', mask: '#d8c0a8', iris: '#ffb06a' },
      extras: [{ k: 'scar', color: '#7a3040' }],
      ui: '#f0a8a0', kit: KITS.serpent, temper: { aggression: 0.9, punish: 1.5, bait: 1.8, parry: 1.5, retreat: 0.9 }, hp: 170,
      rules: [],
      phases: [
        { at: 1, title: 'THE OATH', rules: [{ k: 'punish', damage: 1.4 }] },
        { at: 0.62, title: 'THE PRICE', rules: [{ k: 'drain', amount: 14 }] },
        { at: 0.3, title: 'THE SILENCE', rules: [{ k: 'fortress', open: 480 }] },
      ],
      before: [
        ['foe', 'I had a seal, a student and an oath. The Order said: open the seal, or the student. I kept my oath.'],
        ['mira', 'I am sorry.'],
        ['foe', 'Do not be. I learned what an oath weighs. It weighs exactly one child. So I broke the next one before it could be tested.'],
        ['kai', 'They took your student, and you joined them?'],
        ['foe', 'I joined the only people who would never again ask me to choose. Strike, or go home.'],
      ],
      after: [
        ['foe', 'You did not hate me. I could feel it in your hands. It made them harder to stop.'],
        ['kai', 'You were made to choose between two right things. That is not breaking an oath. That is being broken by one.'],
        ['foe', 'There were two of us who left the old path that year. The other one wears a bone mask, and still thinks it can be mended. If you see them, say the lighthouse is lit.'],
      ],
      lost: 'I take your strength with every blow. Guard, wait, and answer once.',
      lesson: 'A promise should never weigh more than a person.',
    },
    outro: [
      ['narrator', 'That night, for the first time in nine years, the lamp in the lighthouse turns.'],
      ['ren', 'A bone mask. That is your stranger, is it not?'],
      ['kai', 'The first person who beat me. I would like to hear the rest of that story.'],
    ],
  },
  // ================================================================== 5
  {
    id: 'drums',
    title: 'THE DRUM PLAINS',
    theme: 'Strength',
    intro: [
      ['narrator', 'The seals hum, and now the ground hums with them. A slow beat, out past the horizon, never stopping.'],
      ['mira', 'It is the same beat in every village. People are walking in time to it. I do not think they know.'],
      ['kai', 'Then we ask the strongest people here how they stay on their feet.'],
    ],
    masters: [
      {
        id: 'mongolia', name: 'BAATAR', from: 'MONGOLIA', art: 'BÖKH', place: 'The Open Steppe', power: 'Earthquake',
        signature: { damage: 14, knockback: 12 },
        body: 'kaen', build: 1.32, look: { ...SKIN.tan, outfit: 'bokh', hairdo: 'cropped', gi: '#2f5fae', giShade: '#1a386e', pants: '#2a52a0', pantsShade: '#173268', trim: '#e8c860', belt: '#e8c860', beltShade: '#a08430', hair: BLACK, iris: '#4a3220', accent: '#a83038', accentShade: '#661a20', hands: '#5a3a26', handsShade: '#301c10' },
        extras: [{ k: 'moustache', color: '#1a1512' }],
        hat: { k: 'cap', color: '#a83038', band: '#2c2420' },
        ui: '#a8c8f8', kit: KITS.wrestler, temper: { aggression: 0.85, dash: 0.6, throws: 2.2, retreat: 0.1, jumpiness: 0.1 }, hp: 120,
        rules: [{ k: 'armour' }, { k: 'grip', damage: 1.25 }],
        before: [
          ['foe', 'You walked here? From where? From the mountains? Then you have already done the difficult part.'],
          ['kai', 'You are smiling.'],
          ['foe', 'When I win, I dance like an eagle. When I lose, I walk under the winner\'s arm. Either way there is a feast. Why would I not smile?'],
        ],
        after: [
          ['foe', 'Lift your arm. Higher! There. Now I have walked under it, and everyone has seen.'],
          ['foe', 'That drum out there never feasts and never rests. That is how I know it is not one of ours.'],
        ],
        lost: 'Small blows do not move a mountain. Strike heavily, and jump away when I reach for you.',
        lesson: 'Lose well, and there is still a feast.',
      },
      {
        id: 'senegal', name: 'MOUSSA DIOP', from: 'SENEGAL', art: 'LAAMB', place: 'The Baobab Sands', power: 'Lion\'s Charge',
        signature: { damage: 16, lunge: 9 },
        body: 'ren', build: 1.26, look: { ...SKIN.deep, outfit: 'laamb', hairdo: 'buzz', gi: '#7a4a30', giShade: '#4c2a1a', pants: '#f0ece0', pantsShade: '#aca690', trim: '#f0c040', belt: '#2f9a5a', beltShade: '#1a5c34', hair: ['#0c0a0c', '#1c181c', '#38323a'], iris: '#3a2414', accent: '#d83a34', accentShade: '#861f1c', hands: '#f0c040', handsShade: '#a88424' },
        ui: '#ffd070', kit: KITS.boxer, temper: { aggression: 1.4, dash: 2, throws: 1.5, retreat: 0.2 }, hp: 115,
        rules: [{ k: 'charged', rate: 1.7 }],
        before: [
          ['foe', 'You hear them singing? They are singing about me. Do not worry, my aunt has written a verse for you too. It is shorter.'],
          ['kai', 'What does it say?'],
          ['foe', 'That you came a long way to fall on soft sand. Let us see if we must change it!'],
        ],
        after: [
          ['foe', 'Auntie! Write the longer one!'],
          ['foe', 'Listen to me. I know drums. A drum calls you to dance as yourself. The one on the plain calls everybody to be the same. Break it.'],
        ],
        lost: 'I come like a lion: straight, and early. Guard the charge, then hit me while I am still turning.',
        lesson: 'A good drum asks you to dance as yourself.',
      },
      {
        id: 'myanmar', name: 'SAYA KO HTET', from: 'MYANMAR', art: 'LETHWEI', place: 'The Thousand Shrines', power: 'Berserker',
        signature: { damage: 17 },
        body: 'yoru', build: 1.05, look: { ...SKIN.tan, outfit: 'lethwei', hairdo: 'swept', gi: '#c08a62', giShade: '#8a5838', pants: '#8c2434', pantsShade: '#54121e', trim: '#e8b850', belt: '#e8b850', beltShade: '#a07a24', hair: ['#1c1a20', '#4a484e', '#9a989e'], iris: '#4a2c18', accent: '#8c2434', accentShade: '#54121e', hands: '#e8dcc0', handsShade: '#a89c80', mask: undefined },
        extras: [{ k: 'scar', color: '#8c4a38' }],
        ui: '#ffb090', kit: KITS.boxer, temper: { aggression: 1.35, dash: 1.2, evade: 0.4, blockChance: 0.7, retreat: 0.1 }, hp: 110,
        rules: [{ k: 'mend' }, { k: 'rage', at: 0.35, damage: 1.3 }],
        before: [
          ['foe', 'No gloves. If somebody falls, he is allowed two minutes, and then he may stand again. In other countries they stop the fight.'],
          ['kai', 'Why do you not stop?'],
          ['foe', 'Because a man may decide for himself whether he is finished. Nobody decides it for him. Are you finished?'],
          ['kai', 'I have not started.'],
        ],
        after: [
          ['foe', 'I stood up, and you were still there. Good. It is lonely otherwise.'],
          ['foe', 'The Drummer beats for people who have given up deciding. Do not fight the drum. Fight the reason they are listening.'],
        ],
        lost: 'If you let me breathe, I come back. When I am nearly done I am at my worst. Guard then.',
        lesson: 'Nobody else may decide that you are finished.',
      },
    ],
    boss: {
      id: 'drummer', name: 'THE WAR DRUMMER', from: 'COMMANDER OF THE ORDER', art: 'THE MARCH', place: 'The Drum Ground', power: 'Marching Order',
      signature: { damage: 17, guardDamage: 50 },
      body: 'kaen', build: 1.34, look: { ...SKIN.deep, gi: '#8c1f1c', giShade: '#50100e', pants: '#2a1c1c', pantsShade: '#150d0d', trim: '#ffb040', belt: '#c8a040', beltShade: '#80641e', hair: ['#1c0a0a', '#5a1414', '#c83020'], iris: '#ff9a3a', accent: '#c8a040', accentShade: '#80641e', hands: '#2a1c1c', handsShade: '#150d0d' },
      extras: [{ k: 'headband', color: '#c8a040', mark: '#c83020' }, { k: 'paint', color: '#ffb040' }],
      ui: '#ff9a6a', kit: KITS.boxer, temper: { aggression: 1.2, dash: 0.9, retreat: 0.2, jumpiness: 0.2 }, hp: 185,
      rules: [],
      phases: [
        { at: 1, title: 'SLOW MARCH', rules: [{ k: 'pulse', every: 330, damage: 8 }] },
        { at: 0.66, title: 'QUICK MARCH', rules: [{ k: 'pulse', every: 230, damage: 8 }] },
        { at: 0.33, title: 'NO MORE MARCHING', rules: [{ k: 'pulse', every: 300, damage: 10 }, { k: 'armour' }] },
      ],
      before: [
        ['foe', 'Hear that? Four hundred people, one heartbeat. No quarrels. No hunger. No choosing. I gave them that.'],
        ['ren', 'You gave them a drum and took everything else.'],
        ['foe', 'They came to me! After the floods, after the fires. They said: tell us what to do. Do you know how heavy that is? A drum is lighter.'],
        ['kai', 'Whose heartbeat is it?'],
        ['foe', 'Ah. You noticed that it is not mine.'],
      ],
      after: [
        ['narrator', 'The drum stops. For a moment nobody on the plain knows how to stand. Then, one at a time, they sit down and look at each other.'],
        ['foe', 'The beat comes from below. From under the last seal. It got stronger every time a master bowed to you.'],
        ['kai', 'To me?'],
        ['foe', 'I only pass it on, boy. You are the one who is winding it up.'],
      ],
      lost: 'When the ground lights up, jump. The beat is steady. You can learn it.',
      lesson: 'People who are told what to do are not resting. They are waiting.',
    },
    outro: [
      ['mira', 'The seals are not thirty separate voices any more. Listen. They are becoming a chord. And you are the root note.'],
      ['kai', 'Every seal that recognises me makes it stronger.'],
      ['ren', 'So. We stop?'],
      ['kai', 'If we stop, they will find somebody who does not ask questions. We keep walking. But I want answers.'],
    ],
  },
];
export { SKIN, BLACK, GREY, FAIR };
