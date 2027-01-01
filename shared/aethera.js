// The Kingdom of Forgotten Echoes: a story beside the road, open after the third commander. Data and small rules only,
// used by the game and the server. Who the fighters are is in src/road/aethera.ts, who lives there in src/road/aetheraPeople.ts.

/** The rider on the pass, the three masters, and the guardian of the last record. */
export const AETHERA = ['ashRider', 'amara', 'kiran', 'suriya', 'veyr'];
export const AETHERA_MASTERS = ['amara', 'kiran', 'suriya'];
/** Beaten before a messenger from Aethera finds them. */
export const AETHERA_AFTER = 'judge';
/** Stands where a region's number does for the quests of Aethera. */
export const AETHERA_REGION = 'aethera';
export const WALKERS = ['kai', 'mira', 'ren'];

const won = (id) => (v) => v.aethera.includes(id);
const wonAll = (v) => AETHERA_MASTERS.every((id) => v.aethera.includes(id));

/** The story itself, as one quest: it is saved, resumed and checked like any other. */
export const ECHOES = {
  id: 'echoes', region: AETHERA_REGION, name: 'The Kingdom of Forgotten Echoes', main: true, reward: { xp: 400, coins: 300, shards: 4 },
  steps: [
    { talk: 'aldric', needs: won('ashRider'), text: 'Speak to the guard at the Forgotten Gate' },
    { talk: 'soren', text: 'Find someone in the Echo Market who still remembers' },
    { talk: 'waystone', text: 'Read the waystone at the Three Paths' },
    { talk: 'waystone', needs: wonAll, text: 'Bring three Echo Fragments to the waystone' },
    { talk: 'elira', text: 'Face the captain of the guard in the Silent Palace' },
    { talk: 'lockVoice', text: 'Archive Below: open the first safeguard' },
    { talk: 'lockHand', text: 'Archive Below: open the second safeguard' },
    { talk: 'lockName', text: 'Archive Below: open the third safeguard' },
    { talk: 'falseRecord', text: 'Read the record the safeguards were hiding' },
    { talk: 'fourthRecord', needs: won('veyr'), text: 'Listen to the last record in the Chamber of Echoes' },
  ],
};
/** Steps of the story that have to be behind the player before the masters, and before the guardian. */
export const TRIALS_AT = 3;
export const CHAMBER_AT = 9;

/**
 * None of these is ever needed for the story. Besides talks and fights, a step can wait for a memory to be made whole
 * (`recall`) or for a decision (`choose`, asked by `who`). Both count whenever they happened.
 */
export const AETHERA_QUESTS = [
  {
    id: 'brother', region: AETHERA_REGION, name: 'The Missing Brother', reward: { xp: 130, coins: 90, shards: 1 },
    steps: [
      { talk: 'ilsa', text: 'Speak to Ilsa in the Echo Market' },
      { talk: 'daro', text: 'Look for a man nobody remembers, in the fallen district' },
      { talk: 'ilsa', text: 'Take the wooden bird back to Ilsa' },
    ],
  },
  {
    id: 'monument', region: AETHERA_REGION, name: 'The Broken Monument', reward: { xp: 120, coins: 80, shards: 1 },
    steps: [
      { talk: 'monument', text: 'Look at the monument by the Forgotten Gate' },
      { talk: 'pieceOne', text: 'Find a piece of the monument in the training courtyard' },
      { talk: 'pieceTwo', text: 'Find the last piece in the Silent Palace' },
      { talk: 'monument', text: 'Put the monument by the gate together' },
    ],
  },
  {
    id: 'oldSoldier', region: AETHERA_REGION, name: 'The Old Soldier', reward: { xp: 130, coins: 90 },
    steps: [
      { talk: 'bram', text: 'Speak to Bram in the Echo Market' },
      { fight: (r) => r.parries + r.counters >= 3, text: 'Parry or counter three times in one fight' },
      { talk: 'bram', text: 'Go back to Bram in the Echo Market' },
    ],
  },
  {
    id: 'deliveries', region: AETHERA_REGION, name: "Tavi's Deliveries", reward: { xp: 110, coins: 140 },
    steps: [
      { talk: 'tavi', text: 'Speak to Tavi in the Echo Market' },
      { talk: 'aldric', text: 'Give the guard at the Forgotten Gate his parcel' },
      { talk: 'nessa', text: 'Give Nessa at the Three Paths her parcel' },
      { talk: 'tavi', text: 'Tell Tavi who the third parcel was for' },
    ],
  },
  {
    id: 'silentGround', region: AETHERA_REGION, name: 'The Silent Training Ground', reward: { xp: 220, coins: 60, shards: 1 },
    steps: [
      { talk: 'trainingPost', text: 'Look at the post in the training courtyard' },
      { fight: (r) => r.outcome === 'win' && r.taken < 0.3, text: 'Win a fight and lose less than 30% of your health' },
      { talk: 'trainingPost', text: 'Cut your mark into the post in the training courtyard' },
    ],
  },
  {
    id: 'symbols', region: AETHERA_REGION, name: 'The Three Lost Symbols', reward: { xp: 150, coins: 100, shards: 1 },
    steps: [
      { talk: 'symbolSun', text: 'Find the first symbol, in the Echo Market' },
      { talk: 'symbolRiver', text: 'Find the second symbol, where water hides a path' },
      { talk: 'symbolMountain', text: 'Find the third symbol, in the fallen district' },
      { talk: 'lockedShelf', text: 'Open the locked shelf in the Archive Below' },
    ],
  },
  {
    id: 'warrior', region: AETHERA_REGION, name: 'The Forgotten Warrior', reward: { xp: 150, coins: 80, shards: 1 },
    steps: [
      { talk: 'grave', text: 'Look at the grave behind the waterfall' },
      { talk: 'shrine', text: 'Look for the same mark at a shrine in the forest' },
      { talk: 'grave', text: 'Give the grave behind the waterfall its name' },
    ],
  },
  {
    id: 'lastBell', region: AETHERA_REGION, name: 'The Last Bell', reward: { xp: 200, coins: 120, shards: 2 },
    steps: [
      { talk: 'bell', needs: won('veyr'), text: 'Ring the bell of the Silent Palace' },
      { talk: 'bell', text: 'Listen to what answers it' },
    ],
  },
  {
    id: 'southWall', region: AETHERA_REGION, name: 'The South Wall', reward: { xp: 140, coins: 80, shards: 1 },
    steps: [
      { talk: 'bram', needs: (v) => v.questsDone.includes('oldSoldier'), text: 'Ask Bram about the boy at the south wall' },
      { recall: 'southWall', text: 'Echo Vision in the Echo Market: see the lesson at the south wall' },
      { choose: 'bram', who: 'bram', text: 'Decide what Bram should hear about the south wall' },
    ],
  },
  {
    id: 'keeping', region: AETHERA_REGION, name: 'What the Places Keep', reward: { xp: 260, coins: 120, shards: 2 },
    steps: [
      { talk: 'soren', needs: (v) => v.story >= 3, text: 'Ask Elder Soren what a place can remember' },
      { recall: 'lesson', text: 'Echo Vision in the courtyard: put the lesson back together' },
      { recall: 'street', text: 'Echo Vision in the Fallen District: find out who emptied the street' },
      { recall: 'wren', text: 'Echo Vision in the Silent Palace: find where somebody was lifted up' },
      { recall: 'report', text: "Echo Vision in the Archive Below: put the captain's evening in order" },
      { talk: 'soren', text: 'Tell Elder Soren what the places kept' },
    ],
  },
  {
    id: 'herReport', region: AETHERA_REGION, name: 'The Report She Wrote', reward: { xp: 120, coins: 60 },
    steps: [{ choose: 'elira', who: 'elira', text: 'Decide whether Captain Elira should see how her report was written' }],
  },
];

const finished = (id) => (v) => v.questsDone.includes(id);
/**
 * What the places remember (Echo Vision). Each is worked out once and then kept. How, and what is seen, is in
 * src/road/echoVision.ts. `open`: the place can be reached, and somebody has given a reason to look.
 */
export const MEMORIES = [
  { id: 'lesson', open: (v) => v.story >= 3 },
  { id: 'southWall', open: finished('oldSoldier') },
  { id: 'street', open: (v) => v.story >= 3 },
  { id: 'wren', open: (v) => v.story >= 4 },
  { id: 'report', open: (v) => v.story >= 5 },
];
export const MEMORY_REWARD = { xp: 60, coins: 30 };
const recalled = (id) => (v) => v.memories.includes(id);
/** What the player has to decide, once. None of it closes a part of the story or pays more than another. Words: src/road/choices.ts. */
export const CHOICES = [
  { id: 'bram', options: ['tell', 'send', 'keep'], open: recalled('southWall') },
  { id: 'elira', options: ['show', 'hide'], open: recalled('report') },
  { id: 'record', options: ['read', 'keep'], open: (v) => v.echoes },
];

/** Whether someone in Aethera can be fought. `s`: any save, `beat`: has this one been beaten. */
export function aetheraOpen(s, id, beat) {
  if (!AETHERA.includes(id) || !beat(AETHERA_AFTER)) return false;
  if (id === 'ashRider') return true;
  return beat('ashRider') && (s.quests.echoes ?? 0) >= (id === 'veyr' ? CHAMBER_AT : TRIALS_AT);
}
