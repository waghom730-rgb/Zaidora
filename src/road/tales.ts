// Mira's and Ren's own stories. Names, places, looks and every line here are proposals for the owner to change.
// They agree with the road: Ren's teacher has been gone for two years when he meets Kai, and he does not yet know
// that the old man is alive; Mira hears the seals, and leaves home when they all begin to hum one note.
import { KAI } from '../entities/fighterDefs';
import { KITS } from './kits';
import type { Tale } from './types';

const LIGHT = { skin: '#e8b890', skinShade: '#b47f5a' };
const TAN = { skin: '#d29a6e', skinShade: '#99653f' };
const BROWN = { skin: '#a86f48', skinShade: '#744628' };
const BLACK: [string, string, string] = ['#0f0d14', '#26222e', '#4a4452'];
const GREY: [string, string, string] = ['#4c4a52', '#8c8a92', '#c8c6cc'];

const MIRA: Tale = {
  id: 'mira',
  title: 'THE THIRTY-FIRST NOTE',
  about: 'Mira hears the seals before anyone else does. Nobody at home believes her.',
  waits: 'Finish Kai\'s road to open the last chapter',
  intro: [
    ['narrator', 'A year before Kai takes the road. In the dawn kalari, before the lamps are lit, Mira sits with her palm on the earth.'],
    ['mira', 'It is humming again. A little flat. As if somebody were leaning on it.'],
    ['narrator', 'There are twenty students in the kalari. Not one of them can hear it.'],
  ],
  parts: [
    {
      id: 'miraDevika', name: 'DEVIKA', from: 'THE FIRST STUDENT', art: 'THE FORM AS IT WAS', place: 'The Rain Courtyard', power: 'Unbroken Form',
      body: 'mira', look: { ...BROWN, gi: '#a4301c', giShade: '#641810', pants: '#f0e2c4', pantsShade: '#b49c74', trim: '#ffd98a', belt: '#e8842a', beltShade: '#a4501a', accent: '#e8842a', accentShade: '#a4501a', hair: BLACK, streak: '#5a2a1c', iris: '#4a2c18', hands: '#f0e2c4', handsShade: '#b49c74' },
      ui: '#ffb08a', kit: KITS.serpent, temper: { aggression: 0.8, punish: 1.3, retreat: 0.8, jumpiness: 0.4 }, hp: 100,
      rules: [{ k: 'punish', damage: 1.35 }],
      before: [
        ['foe', 'You added a turn to the third form. Again.'],
        ['mira', 'It wanted one. The step before it was holding its breath.'],
        ['foe', 'Forms do not want things, Mira. Forty teachers handed that one down without changing a finger. Who are you to improve it?'],
        ['mira', 'I am not improving it. I am listening to it.'],
        ['foe', 'Then listen to this. Show me your turn against the form as it was.'],
      ],
      after: [
        ['foe', 'It worked. That turn. I was where it said I would be.'],
        ['mira', 'You are better at the form than I am, Devika. You always will be.'],
        ['foe', 'I have spent nine years learning not to drop it. It never came to me that it might be alive. Go and find out what your humming is. I will keep the turn.'],
      ],
      lost: 'You begin before you have finished listening. Guard first, then answer me.',
      lesson: 'What is handed down was new once.',
    },
    {
      id: 'miraBell', name: 'SONAM', from: 'THE BELL FOUNDER', art: 'HAMMER AND BRONZE', place: 'The Cloud Foundry', power: 'Struck Bronze',
      signature: { damage: 14, knockback: 10 },
      body: 'kaen', build: 1.16, look: { ...TAN, gi: '#8c2f2a', giShade: '#521816', pants: '#4a3a32', pantsShade: '#2a201c', trim: '#e0a848', belt: '#c88a3a', beltShade: '#7c5220', accent: '#c88a3a', accentShade: '#7c5220', hair: BLACK, iris: '#4a3020', hands: '#5c4030', handsShade: '#36241a' },
      extras: [{ k: 'headband', color: '#c88a3a' }, { k: 'beard', color: '#26222e' }],
      ui: '#ffcf7a', kit: KITS.wrestler, temper: { aggression: 0.8, dash: 0.5, throws: 1.2, jumpiness: 0.1 }, hp: 115,
      rules: [{ k: 'pulse', every: 360, damage: 7 }],
      before: [
        ['narrator', 'High in the mountains a founder has cast the same bell eleven times, and broken it eleven times.'],
        ['foe', 'They all come out sour! Same bronze, same mould, same prayers. Listen to that. It is an insult.'],
        ['mira', 'The bell is true. It is the mountain that has gone flat. There is a seal under your floor.'],
        ['foe', 'You climbed four days to tell me that my mountain is out of tune?'],
        ['foe', 'Ha! Then come up on the casting floor. When I strike the great bell, it comes up through the stone. If you can hear it coming, I will believe you.'],
      ],
      after: [
        ['foe', 'You jumped before I had finished the swing! You did hear it.'],
        ['foe', 'A grey fellow was here in spring. Very polite. He asked to see what was under the floor, and packed wax all around it. For the damp, he said.'],
        ['mira', 'Wax. He was not mending it. He was muffling it.'],
      ],
      lost: 'The stone glows before it strikes. Jump, girl! Bells do not wait for you.',
      lesson: 'If everything sounds wrong, listen to the floor.',
    },
    {
      id: 'miraTuner', name: 'THE TUNER', from: 'THE ORDER OF SHADOWS', art: 'THE ART OF SILENCE', place: 'The Muffled Hall', power: 'Dead Note',
      signature: { damage: 13, guardDamage: 35 },
      body: 'yoru', look: { ...LIGHT, gi: '#6c6e78', giShade: '#3c3e48', pants: '#4a4c56', pantsShade: '#282a32', trim: '#d8d4c4', belt: '#2a2c34', beltShade: '#14151a', accent: '#b8b4a4', accentShade: '#78746a', hair: GREY, iris: '#9ab0c0', hands: '#d8d4c4', handsShade: '#98948a' },
      ui: '#c8d4dc', kit: KITS.shade, temper: { aggression: 1, dash: 1.2, evade: 1.4, punish: 1.1 }, hp: 115,
      rules: [{ k: 'drain', amount: 12 }],
      before: [
        ['narrator', 'A concert hall, with felt nailed over every wall. In the middle of it a seal is wrapped like something sick.'],
        ['foe', 'Softly, please. You are the first visitor who has not asked me what I am doing.'],
        ['mira', 'You are putting them to sleep. Why?'],
        ['foe', 'I tuned instruments for forty years. Then I began to hear the seals. Thirty of them, never in agreement, day and night. Have you slept well lately?'],
        ['mira', 'No.'],
        ['foe', 'Then you understand. The Order promised me one note. Just one. Imagine how quiet it would be.'],
      ],
      after: [
        ['mira', 'They were never meant to agree. You were hearing thirty people talking, and waiting for them to stop.'],
        ['foe', 'And you? What do you hear?'],
        ['mira', 'Company.'],
        ['foe', '...Take down the felt, would you? I cannot reach the top any more. And be careful. Something in that seal has been listening to you as well.'],
      ],
      lost: 'Every blow takes a little of your breath. Spend it, or I shall have it.',
      lesson: 'Harmony needs more than one voice.',
    },
    {
      id: 'miraEcho', name: 'THE ECHO', from: 'WHAT THE SEAL REMEMBERS', art: 'HER OWN', place: 'The Still Water', power: 'Returning Wave',
      body: 'mira', look: { skin: '#cfe0f4', skinShade: '#8ea6cc', gi: '#e4ecfa', giShade: '#94a4c8', pants: '#5a6a94', pantsShade: '#36426a', trim: '#c8dcff', belt: '#7a9ae0', beltShade: '#4860a0', accent: '#a0b8f0', accentShade: '#6078b8', hair: ['#4a5a8c', '#8ca4dc', '#dceaff'], streak: '#ffffff', iris: '#e8f4ff', hands: '#7a8ab8', handsShade: '#4c5a88' },
      ui: '#b8d4ff', kit: KITS.serpent, abilities: { hero: 'mira', open: [true, true, false, false] }, styles: ['kalaripayattu', 'karate', 'capoeira'], temper: { aggression: 1.05, evade: 1.4, bait: 1.3, punish: 1.1 }, hp: 125,
      rules: [{ k: 'shift', every: 280 }, { k: 'ward' }],
      before: [
        ['narrator', 'Under the hall there is water, and it has no ripples. When Mira leans over it, her reflection does not lean back.'],
        ['mira', 'You are what it heard. All those mornings, with my hand on the floor.'],
        ['foe', 'Keep the balance. Keep the peace. Keep still. Is that not what you wanted?'],
        ['mira', 'I wanted somebody to believe me.'],
        ['foe', 'So you made yourself quiet, until they would. Come. Let us see which of us is the echo.'],
      ],
      after: [
        ['foe', 'You stopped trying to match me.'],
        ['mira', 'Balance is not standing still. It is falling, and changing your mind, all the time. I was so careful not to be too much.'],
        ['narrator', 'The water moves at last. One ring, then thirty, and petals on every one of them. For a moment every art she has ever learned opens at once.'],
        ['mira', 'Oh. So that is what the turn was for.'],
      ],
      lost: 'You are guarding one path so well that you forgot the others. Change, and I must change too.',
      lesson: 'Balance is a thing you do, not a thing you have.',
    },
    {
      id: 'miraKai', name: 'KAI', from: 'A FRIEND', art: 'THREE PATHS', place: 'The Kalari in Bloom', power: 'Dragon Fist',
      body: 'kai', look: { streak: KAI.look.streak },
      ui: '#ffd98a', kit: KITS.straight, abilities: { hero: 'kai', open: [true, true, true, true], ultimate: true }, styles: ['karate', 'capoeira', 'kalaripayattu'], temper: { aggression: 1.25, dash: 1.2, punish: 1.1, retreat: 0.6 }, hp: 140,
      rules: [{ k: 'shift', every: 320 }, { k: 'rage', at: 0.4, damage: 1.15 }],
      before: [
        ['narrator', 'After the road. The kalari has a new roof, forty new students, and a third form with a turn in it.'],
        ['foe', 'Your first student told me she has been teaching it wrong on purpose for a week, to see who notices.'],
        ['mira', 'Devika made a joke? I have been away too long.'],
        ['foe', 'You walked the whole road beside me. You told me every time I was out of balance. And you never once asked me for a match.'],
        ['mira', 'You had enough people trying to hit you.'],
        ['foe', 'Nobody is trying now. It is terrible. Please?'],
      ],
      after: [
        ['foe', 'I did not see that coming. I never saw any of it coming.'],
        ['mira', 'You lean on your front foot when you are happy. I have been saving that for a year.'],
        ['foe', 'What do they sound like now? The seals?'],
        ['mira', 'Like a village at breakfast. Everybody talking, nobody listening, and nobody leaving.'],
      ],
      lost: 'You went easy on me! I could tell. Again, and mean it this time.',
      lesson: 'A friend is someone you can stop being careful with.',
    },
  ],
  outro: [
    ['narrator', 'The next morning, before the lamps are lit, a small girl is sitting in the kalari with her palm on the earth.'],
    ['mira', 'What do you hear?'],
    ['narrator', '"You will say I am making it up," says the girl. Mira sits down beside her, and puts her own hand on the floor.'],
    ['mira', 'Tell me anyway.'],
  ],
};

const REN: Tale = {
  id: 'ren',
  title: 'A SONG WITHOUT AN ENDING',
  about: 'Ren\'s teacher is gone, and so is the last verse of the song he was teaching.',
  waits: 'Defeat the Ashen Marshal on Kai\'s road to open the last chapter',
  intro: [
    ['narrator', 'Two years before Kai takes the road. A hill village, late at night. Ren is coming home from somewhere he was told not to go.'],
    ['ren', 'He is going to ask where I was. I will say "practising". He will say "practising what?" and I will...'],
    ['narrator', 'There is smoke over the school. For the first time in Ren\'s life, nobody is playing the flute.'],
  ],
  parts: [
    {
      id: 'renScout', name: 'SCOUT NINE', from: 'THE ORDER OF SHADOWS', art: 'SMOKE AND ORDERS', place: 'The School at Night', power: 'Smoke Step',
      body: 'yoru', build: 0.88, look: { ...LIGHT, gi: '#4c4e58', giShade: '#282a32', pants: '#3a3c46', pantsShade: '#1e2028', trim: '#9a9ca8', belt: '#6a2a2a', beltShade: '#3c1414', accent: '#5a5c68', accentShade: '#34363e', hair: BLACK, iris: '#c0a070', mask: '#2a2c34', hands: '#5a5c68', handsShade: '#34363e' },
      ui: '#b8bccc', kit: KITS.shade, temper: { aggression: 0.95, evade: 1.4, retreat: 1.4, dash: 1.2, throws: 0.4 }, hp: 90,
      rules: [{ k: 'ghost' }],
      before: [
        ['foe', 'You are not on the list. Go home.'],
        ['ren', 'This is home. Where is he?'],
        ['foe', 'I was told to stay until the papers had burned. Nobody told me that anyone would come back.'],
        ['ren', 'You are shaking. How old are you?'],
        ['foe', 'That is not on the list either!'],
      ],
      after: [
        ['foe', 'The one with the two blades walked him down to the river. He was not even hurt. He asked them whether they had eaten.'],
        ['ren', 'That is him.'],
        ['foe', 'He asked me my name. I said Nine. He said that was a number, and that he would wait. Then they walked him away.'],
        ['ren', 'Then get out of here, and find something to answer him with.'],
      ],
      lost: 'The smoke is on my side. Come close, or you will never see me.',
      lesson: 'Some of the grey ones are only cold.',
    },
    {
      id: 'renFerry', name: 'CAPTAIN TALA', from: 'THE NIGHT FERRY', art: 'DECK FIGHTING', place: 'The Night Ferry', power: 'Swinging Boom',
      signature: { damage: 13, knockback: 11 },
      body: 'mira', build: 1.04, look: { ...BROWN, gi: '#1f5a6c', giShade: '#103440', pants: '#d8c8a4', pantsShade: '#988868', trim: '#ffb050', belt: '#d8583a', beltShade: '#84301c', accent: '#d8583a', accentShade: '#84301c', hair: ['#1a1210', '#42302a', '#7c5c4c'], streak: '#ffb050', iris: '#3a5a4a', hands: '#e0d0b0', handsShade: '#9c8c70' },
      extras: [{ k: 'headband', color: '#d8583a' }],
      ui: '#7fe0e0', kit: KITS.staff, temper: { aggression: 1.1, bait: 1.2, retreat: 0.9, jumpiness: 0.8 }, hp: 105,
      rules: [{ k: 'wind', force: 1.1, every: 300 }],
      before: [
        ['narrator', 'Eight months later. Ren has asked in forty harbours. In the forty-first, a captain stops laughing when he hears the word "flute".'],
        ['foe', 'I carry what I am paid to carry, and I forget it when it walks off the boat.'],
        ['ren', 'An old man. He would have been the only polite one.'],
        ['foe', 'He mended my net while the grey ones were being sick over the side. Do not look at me like that. I have a crew to feed.'],
        ['ren', 'I am not looking at you like anything. Tell me where.'],
        ['foe', 'Not for nothing. If I sell out one passenger, I have to be able to say I was beaten. So beat me. And mind the swell.'],
      ],
      after: [
        ['foe', 'Good. That will look very convincing tomorrow.'],
        ['foe', 'They changed boats at the salt market. A man there buys whatever the Order takes. Calls himself a collector. If your teacher owned anything, that man has seen it.'],
        ['ren', 'You could have told me that before I fell over your anchor.'],
        ['foe', 'You would have thanked me. I could not have stood it.'],
      ],
      lost: 'You are fighting me and the sea. Let the sea help: come at me when it pushes you.',
      lesson: 'Forgetting is a job too, and it wears you out.',
    },
    {
      id: 'renCollector', name: 'THE COLLECTOR', from: 'THE SALT MARKET', art: 'POSSESSION', place: 'The House of Taken Things', power: 'Final Offer',
      signature: { damage: 14, guardDamage: 40 },
      body: 'masterKarate', build: 1.1, look: { ...LIGHT, gi: '#4a2a5c', giShade: '#2a1438', pants: '#2c2434', pantsShade: '#16121c', trim: '#f0c860', belt: '#c89a3c', beltShade: '#7c5c20', accent: '#6c3c84', accentShade: '#402052', hair: ['#1c1420', '#3c2c44', '#6c5478'], iris: '#c8a040', hands: '#f0e8dc', handsShade: '#a8a094' },
      extras: [{ k: 'moustache', color: '#3c2c44' }, { k: 'circlet', color: '#f0c860', gem: '#c04ae0' }],
      ui: '#e0b0ff', kit: KITS.wrestler, temper: { aggression: 0.95, throws: 2, dash: 1.1, jumpiness: 0.2 }, hp: 120,
      rules: [{ k: 'grip', damage: 1.35 }],
      before: [
        ['narrator', 'Song books, letters, training diaries. Every shelf holds something that was taken from somebody on the worst day of their life.'],
        ['foe', 'Welcome! Everything here is one of a kind. I see you are admiring the flute case. Empty, sadly. The owner would not let go of the rest.'],
        ['ren', 'He let me carry that, when I was six. I dropped it. There is a dent on the left side.'],
        ['foe', 'So there is! That does bring the price down.'],
        ['ren', 'I am not buying.'],
        ['foe', 'Everyone is buying. Some of them simply have not let go of their money yet.'],
      ],
      after: [
        ['foe', 'Take it, take it! It was damaged stock.'],
        ['ren', 'Where do they write it down? Who they take, and where?'],
        ['foe', 'The Archive, under the white cliffs. Every master, every student, every family. Even you are in there, I should think. They are very thorough.'],
        ['ren', 'And these things. They are going back.'],
        ['foe', 'To whom? You would need the list.'],
      ],
      lost: 'I never let go of a thing I have my hands on. You must break free at once, or not at all.',
      lesson: 'A thing you took is not a thing you have.',
    },
    {
      id: 'renArchive', name: 'THE ARCHIVIST', from: 'THE ORDER OF SHADOWS', art: 'EVERY MOVE ON RECORD', place: 'The White Archive', power: 'Footnote',
      signature: { damage: 13 },
      body: 'stranger', look: { ...LIGHT, gi: '#e8e4d8', giShade: '#a49e8e', pants: '#5c5648', pantsShade: '#343026', trim: '#3a4a7c', belt: '#3a4a7c', beltShade: '#1e2848', accent: '#d8d0bc', accentShade: '#948c78', hair: GREY, iris: '#6a9ad0', mask: '#f4f0e4', hands: '#2c3454', handsShade: '#161c30' },
      ui: '#cfe0ff', kit: KITS.order, temper: { aggression: 0.95, evade: 1.2, punish: 1.3, bait: 1.2 }, hp: 125,
      rules: [{ k: 'seen' }],
      before: [
        ['narrator', 'Nearly two years, and a door that was not even locked. Inside, white shelves run into the dark, and on them is everyone.'],
        ['foe', 'Ren. No family name. Left-handed when he is lying. Do sit down. Your teacher is on shelf four hundred and six.'],
        ['ren', 'Just like that?'],
        ['foe', 'I have no quarrel with the truth. I only decide which of it is kept. Read whatever you like. But the Collectors come at dawn for the next nine names, and I shall give them those as well. I do not take sides.'],
        ['ren', 'You are standing in the middle of one.'],
      ],
      after: [
        ['narrator', 'The lamp has gone over. The fire is small, and nine names are nearest to it. Shelf four hundred and six is at the other end.'],
        ['foe', 'There is time for one of them. You could know where he is. You could know whether he is alive.'],
        ['ren', 'And nine people would wake up to what I came home to.'],
        ['narrator', 'Ren throws the nine files into the fire, and then every shelf he can reach. By dawn there is no list any more. There is no shelf four hundred and six.'],
        ['ren', 'He would have asked whether they had eaten.'],
      ],
      lost: 'I have that attack on file, under your name. Try something you have never done before.',
      lesson: 'Knowing is not the same as doing.',
    },
    {
      id: 'renOrin', name: 'MASTER ORIN', from: 'REN\'S TEACHER', art: 'THE PLAYED HAND', place: 'The Camp Below the Pass', power: 'Last Verse',
      body: 'masterKarate', build: 0.94, look: { ...TAN, gi: '#6a7c4c', giShade: '#3e4a2c', pants: '#c8b48c', pantsShade: '#88785a', trim: '#f0e2b4', belt: '#a8642c', beltShade: '#643a18', accent: '#6a7c4c', accentShade: '#3e4a2c', hair: ['#8c8a90', '#d0ced4', '#ffffff'], iris: '#5a7a4a' },
      extras: [{ k: 'beard', color: '#ece8e4', long: true }],
      ui: '#d8f0a0', kit: KITS.spinner, styles: ['capoeira', 'kalaripayattu', 'karate'], temper: { aggression: 0.95, evade: 1.6, bait: 1.7, punish: 1.2 }, hp: 135,
      rules: [{ k: 'ward' }, { k: 'mend' }],
      before: [
        ['narrator', 'The night after the Burned School. The others are asleep. The old man is not, so Ren is not either.'],
        ['foe', 'You were late.'],
        ['ren', 'Two years late.'],
        ['foe', 'That night, I mean. You were supposed to be home for supper. Where were you?'],
        ['ren', '...Practising.'],
        ['foe', 'Practising what? Come, show me. You have my flute case on your back, and a question on your face, and you have never been any good at asking sitting down.'],
      ],
      after: [
        ['ren', 'I could have found you. There was a shelf with your name on it. I burned it.'],
        ['foe', 'Nine families. Yes. One of them wrote to the Marshal to complain. I was insufferable for a week.'],
        ['ren', 'You knew?'],
        ['foe', 'I knew that my student had been handed the truth, and had asked himself what it was for. What else did you think I was teaching you?'],
        ['ren', 'The song. You never taught me the ending.'],
        ['foe', 'It has none, you foolish boy. You stop when somebody else picks up the tune.'],
      ],
      lost: 'You play the same verse over and over, and you let me rest between them. Change it, and keep coming.',
      lesson: 'You stop when somebody else picks up the tune.',
    },
  ],
  outro: [
    ['narrator', 'In the morning Kai wakes to a flute, played rather badly.'],
    ['narrator', 'Behind it is a second one, played worse. The Ashen Marshal is sitting in the wet grass, frowning at his fingers.'],
    ['ren', 'No. No! It goes up there. Give it here. ...All right, no, keep it. Again. From the top.'],
  ],
};

export const TALES: readonly Tale[] = [MIRA, REN];
