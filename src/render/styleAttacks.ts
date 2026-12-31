// Key poses for the three martial arts' attacks. Each strike pose puts the limb on the hitbox
// in styleMoves.ts (measured in tests/animation.test.ts).
//   Karate: upright, square, straight lines; the strike stops dead.
//   Capoeira: hips turn first and the leg follows; the body never fully stops.
//   Kalaripayattu: low and wide; everything uncoils from the floor.
import type { StyleMoveId } from '../combat/styleMoves';
import type { AttackKeys } from './animations';

const KEYS: Record<Exclude<StyleMoveId, 'kaBreaker' | 'klStrike'>, AttackKeys> = {
  // ---------------------------------------------------------------- Karate
  kaLead: {
    windup: { lean: 1, armF: [20, 118], armB: [-34, 112] },
    approach: 1,
    strike: { lean: 5, bodyX: 6, armF: [94, -3], armB: [-38, 116] },
    follow: { lean: 5, bodyX: 6, armF: [94, -3], armB: [-38, 116] },
  },
  // Hip turns the rear fist in as the lead hand is pulled back to the belt.
  kaReverse: {
    windup: { lean: 0, bodyX: -3, armF: [80, 20], armB: [-48, 118] },
    strike: { lean: 8, bodyX: 16, armF: [-38, 116], armB: [94, -3], legF: [46, -44], legB: [-38, 4] },
    follow: { lean: 8, bodyX: 16, armF: [-38, 116], armB: [94, -3], legF: [46, -44], legB: [-38, 4] },
  },
  kaFront: {
    windup: { lean: -2, armF: [50, 100], armB: [-30, 110], legF: [102, -128], legB: [-20, -6] },
    strike: { lean: -10, armF: [40, 100], armB: [-34, 112], legF: [92, -2], legB: [-22, -4] },
    follow: { lean: -10, armF: [40, 100], armB: [-34, 112], legF: [92, -2], legB: [-22, -4] },
    after: { lean: -4, legF: [98, -110], legB: [-22, -4] },
  },
  // Lunge punch: the fist waits at the hip, then the whole stance drives through.
  kaLunge: {
    windup: { lean: -4, bodyX: -8, armF: [88, 4], armB: [-56, 116], legF: [40, -58], legB: [-20, -26] },
    coil: { lean: -5, bodyX: -10, armB: [-62, 118] },
    strike: { lean: 10, bodyX: 20, armF: [-42, 118], armB: [95, -4], legF: [58, -56], legB: [-48, 4] },
    follow: { lean: 10, bodyX: 20, armF: [-42, 118], armB: [95, -4], legF: [58, -56], legB: [-48, 4] },
  },
  kaRound: {
    windup: { lean: -8, bodyX: -4, armF: [60, 90], armB: [-30, 90], legF: [96, -124], legB: [-18, -6] },
    coil: { lean: -14, legF: [106, -128] },
    strike: { lean: -24, bodyX: 4, armF: [-20, 60], armB: [58, 80], legF: [116, -3], legB: [-20, -4] },
    follow: { lean: -24, bodyX: 4, armF: [-20, 60], armB: [58, 80], legF: [116, -3], legB: [-20, -4] },
    after: { lean: -14, legF: [104, -116], legB: [-20, -4] },
  },
  // Dragon Fist: sinks, both fists drawn back, then one deep straight punch.
  kaDragon: {
    windup: { lean: 2, bodyX: -8, squash: 0.96, armF: [100, 10], armB: [-60, 110], legF: [58, -84], legB: [-26, -30] },
    coil: { lean: -4, bodyX: -14, squash: 0.94, armF: [96, 6], armB: [-74, 120], legF: [62, -90], legB: [-22, -38] },
    strike: { lean: 20, bodyX: 26, squash: 1, armF: [-60, 90], armB: [102, -4], legF: [66, -64], legB: [-54, 4] },
    follow: { lean: 20, bodyX: 26, squash: 1, armF: [-60, 90], armB: [102, -4], legF: [66, -64], legB: [-54, 4] },
  },

  // ---------------------------------------------------------------- Capoeira
  caSlap: {
    // The open hand is wound right back behind the shoulder, then swings round and on across the body.
    windup: { lean: -8, bodyX: -7, head: 4, armF: [-52, -34], armB: [74, 96], legF: [30, -44], legB: [-26, -16] },
    coil: { lean: -12, bodyX: -9, armF: [-84, -30] },
    strike: { lean: 16, bodyX: 4, head: -6, armF: [92, 6], armB: [-46, 40], legF: [44, -46], legB: [-38, 2] },
    follow: { lean: 22, bodyX: 6, head: -8, armF: [98, 20], armB: [-66, 30], legF: [46, -46], legB: [-40, 2] },
    after: { lean: 30, bodyX: 6, head: -12, armF: [58, 104], armB: [-84, 20], legF: [50, -56], legB: [-38, -4] },
  },
  // Crescent: the straight leg starts behind, swings up and over in an arc and comes down across.
  caCrescent: {
    windup: { turn: 0.1, lean: 14, bodyX: -8, head: -6, armF: [84, 70], armB: [-60, 40], legF: [-38, -26], legB: [6, -26] },
    coil: { turn: 0.14, lean: 10, legF: [-50, -34] },
    strike: { lean: -22, bodyX: 2, head: 8, armF: [-46, 24], armB: [84, 40], legF: [98, -4], legB: [-18, -8] },
    follow: { lean: -32, bodyX: 2, head: 12, armF: [-72, 16], armB: [104, 24], legF: [114, -2], legB: [-20, -8] },
    after: { turn: -0.12, lean: -14, bodyX: 0, head: 4, armF: [-50, 40], armB: [70, 70], legF: [84, -30], legB: [-18, -12] },
  },
  // Spinning kick: the back turns to the opponent with the head already looking round, then the leg follows high.
  caArmada: {
    fromBack: true,
    windup: { turn: 0.12, lean: 16, bodyX: -8, head: -6, armF: [96, 30], armB: [58, 60], legF: [40, -62], legB: [-8, -50] },
    coil: { turn: 1, lean: 14, bodyX: -4, head: -26, armF: [112, 24], armB: [-70, 30], legF: [-44, -22], legB: [16, -30] },
    strike: { turn: 2, lean: -34, bodyX: 2, head: 16, armF: [-62, 12], armB: [104, 8], legF: [118, -2], legB: [-14, -4] },
    follow: { turn: 2, lean: -42, bodyX: 2, head: 20, armF: [-84, 8], armB: [118, 8], legF: [132, 0], legB: [-14, -4] },
    after: { turn: 2.12, lean: -10, bodyX: 0, head: 6, armF: [-66, 24], armB: [84, 50], legF: [92, -34], legB: [-12, -16] },
  },
  // Compass: turns away and folds to the floor, and the heel draws a circle from the floor over the top.
  caCompass: {
    fromBack: true,
    windup: { turn: 0.12, lean: 48, bodyX: -10, head: -18, armF: [30, 16], armB: [-46, 20], legF: [44, -78], legB: [-6, -56] },
    coil: { turn: 1, lean: 98, bodyX: 6, head: 14, armF: [6, 4], armB: [-14, 8], legF: [-46, -14], legB: [30, -44] },
    strike: { turn: 2, lean: -104, bodyX: -6, head: 24, armF: [-80, 30], armB: [-4, 4], legF: [116, -4], legB: [12, -26] },
    follow: { turn: 2, lean: -112, bodyX: -6, head: 28, armF: [-60, 16], armB: [4, 2], legF: [130, 0], legB: [12, -26] },
    after: { turn: 2.12, lean: -70, bodyX: -6, head: 20, armF: [-40, 20], armB: [-24, 14], legF: [84, -34], legB: [10, -40] },
  },
  // Whirlwind: a flying cartwheel, arms and legs flung out like spokes, right over once as it travels.
  caWhirl: {
    windup: { lean: 34, bodyX: -10, head: -14, squash: 0.93, armF: [-70, 20], armB: [-100, 14], legF: [62, -100], legB: [8, -76] },
    coil: { lean: 52, bodyX: -2, head: -10, armF: [96, 10], armB: [60, 20], legF: [66, -84], legB: [-30, -20] },
    strike: { rootRot: 96, lean: 4, bodyX: 4, head: -10, squash: 1, lift: 46, armF: [150, 6], armB: [-154, -6], legF: [52, -8], legB: [-64, -10] },
    follow: { rootRot: 318, lean: 4, bodyX: 4, head: -10, squash: 1, lift: 40, armF: [150, 6], armB: [-154, -6], legF: [66, -10], legB: [-58, -12] },
    after: { rootRot: 360, lean: 22, bodyX: 0, squash: 0.92, lift: 0, armF: [84, 20], armB: [-76, 20], legF: [60, -92], legB: [-10, -58] },
  },
  // The long turn: flat in the air like a thrown wheel, one whole turn with the leg out.
  caLongTurn: {
    windup: { turn: 0.12, lean: 40, bodyX: -10, head: -16, squash: 0.93, armF: [-60, 20], armB: [-96, 16], legF: [60, -98], legB: [6, -74] },
    coil: { turn: 1, lean: 48, bodyX: -4, armF: [90, 14], armB: [-90, 14], legF: [40, -80], legB: [-34, -30] },
    strike: { turn: 2, lean: -62, bodyX: 0, head: 22, squash: 1, lift: 40, armF: [62, 8], armB: [-112, 8], legF: [96, -4], legB: [-22, -74] },
    follow: { turn: 4, lean: -52, bodyX: 0, head: 20, squash: 1, lift: 22, armF: [62, 8], armB: [-112, 8], legF: [104, -4], legB: [-22, -74] },
    after: { turn: 4, lean: 20, bodyX: 0, head: -6, squash: 0.92, lift: 0, armF: [80, 24], armB: [-70, 24], legF: [58, -88], legB: [-14, -52] },
  },

  // ---------------------------------------------------------------- Kalaripayattu
  klPalm: {
    windup: { lean: 10, bodyX: -4, armF: [20, 100], armB: [30, 60] },
    approach: 1,
    strike: { lean: 24, bodyX: 16, head: -14, armF: [100, 0], armB: [-30, 20] },
    follow: { lean: 26, bodyX: 18, head: -14, armF: [102, 0], armB: [-34, 18] },
  },
  klDouble: {
    windup: { lean: 14, bodyX: 0, armF: [80, 20], armB: [-50, 40] },
    strike: { lean: 30, bodyX: 22, head: -18, armF: [-30, 20], armB: [104, 0] },
    follow: { lean: 32, bodyX: 24, head: -18, armF: [-40, 14], armB: [106, 0] },
  },
  // Straight leg kick: rises from the low stance and swings the whole leg up from the floor.
  klHigh: {
    windup: { lean: 18, bodyX: -4, armF: [60, 40], armB: [40, 40], legF: [6, -30], legB: [-24, -30] },
    coil: { lean: 10, legF: [34, -30], legB: [-20, -16] },
    strike: { lean: -6, bodyX: 6, armF: [80, 10], armB: [-40, 20], legF: [112, 0], legB: [-20, -8] },
    follow: { lean: -10, bodyX: 6, armF: [80, 10], armB: [-50, 20], legF: [120, 0], legB: [-20, -8] },
    after: { lean: 2, legF: [96, -10], legB: [-22, -14] },
  },
  // Coils down onto the back leg, then the whole body goes in one long line.
  klLunge: {
    windup: { lean: 30, bodyX: -18, head: -18, armF: [20, 110], armB: [-40, 50], legF: [66, -50], legB: [10, -100] },
    coil: { lean: 34, bodyX: -24, head: -22, armF: [0, 110], legF: [70, -44], legB: [18, -110] },
    approach: 1,
    strike: { lean: 46, bodyX: 24, head: -32, armF: [106, 0], armB: [-60, 6], legF: [84, -86], legB: [-66, 4] },
    follow: { lean: 48, bodyX: 25, head: -34, armF: [108, 0], armB: [-64, 6], legF: [84, -86], legB: [-66, 4] },
  },
  // Springs off the floor and kicks from the air.
  klLeap: {
    windup: { lean: 34, bodyX: -10, head: -16, squash: 0.92, armF: [30, 60], armB: [-50, 40], legF: [78, -120], legB: [16, -92] },
    coil: { lean: 12, bodyX: -2, lift: 26, squash: 1.04, armF: [100, 30], armB: [60, 50], legF: [96, -124], legB: [30, -110] },
    strike: { lean: -16, bodyX: 8, lift: 34, squash: 1, armF: [70, 20], armB: [-50, 20], legF: [98, -2], legB: [52, -126] },
    follow: { lean: -18, bodyX: 8, lift: 26, squash: 1, armF: [70, 20], armB: [-54, 20], legF: [100, -2], legB: [52, -126] },
    after: { lean: 14, lift: 0, squash: 0.94, armF: [60, 40], armB: [-20, 40], legF: [70, -70], legB: [-24, -50] },
  },
  // Serpent Flow: skims the floor, weaving, and rises through the target.
  klSerpent: {
    windup: { lean: 48, bodyX: -16, head: -26, squash: 0.94, armF: [60, 70], armB: [-60, 30], legF: [80, -118], legB: [18, -108] },
    strike: { lean: 68, bodyX: 6, head: -44, squash: 1, armF: [110, 10], armB: [-80, 0], legF: [92, -88], legB: [-66, -6] },
    follow: { lean: 34, bodyX: 14, head: -20, squash: 1, armF: [126, 0], armB: [-60, 10], legF: [70, -70], legB: [-54, -4] },
  },

  // ---------------------------------------------------------------- opened by mastery
  // Side kick: knee across the body, hips turned over, heel driven straight out.
  kaSide: {
    windup: { lean: -10, bodyX: -4, armF: [50, 100], armB: [-20, 110], legF: [98, -134], legB: [-18, -8] },
    strike: { lean: -34, bodyX: 6, head: 12, armF: [30, 100], armB: [-30, 80], legF: [90, -1], legB: [-24, -2] },
    follow: { lean: -34, bodyX: 6, head: 12, armF: [30, 100], armB: [-30, 80], legF: [90, -1], legB: [-24, -2] },
    after: { lean: -16, legF: [98, -124], legB: [-20, -4] },
  },
  // Rasteira: spins down low, then sits back on one hand as the leg draws a circle on the floor.
  caSweep: {
    fromBack: true,
    windup: { turn: 0.12, lean: 52, bodyX: -8, head: -22, armF: [34, 20], armB: [-40, 20], legF: [92, -138], legB: [50, -130] },
    coil: { turn: 1, lean: 66, bodyX: 0, head: -20, armF: [20, 6], armB: [-104, 10], legF: [70, -122], legB: [56, -134] },
    strike: { turn: 2, lean: -46, bodyX: -8, head: 26, armF: [66, 24], armB: [-34, 4], legF: [80, -4], legB: [56, -132] },
    follow: { turn: 2, lean: -54, bodyX: -8, head: 30, armF: [92, 16], armB: [-28, 2], legF: [82, -3], legB: [56, -132] },
    after: { turn: 2.12, lean: -30, bodyX: -8, head: 16, armF: [50, 50], armB: [-44, 8], legF: [84, -30], legB: [56, -132] },
  },
  // Rising palm: drops low, then the whole body uncoils straight up.
  klRise: {
    windup: { lean: 32, bodyX: -8, head: -18, squash: 0.94, armF: [10, 100], armB: [-30, 50], legF: [70, -110], legB: [14, -100] },
    strike: { lean: 4, bodyX: 8, head: 8, squash: 1.03, armF: [158, 2], armB: [-50, 20], legF: [34, -36], legB: [-30, 0] },
    follow: { lean: 2, bodyX: 8, head: 10, squash: 1.03, armF: [162, 2], armB: [-54, 16], legF: [32, -32], legB: [-30, 0] },
  },

  // ---------------------------------------------------------------- fusion
  // Coiled Dragon: wound up low like the serpent, then the whole coil runs out through the rear fist, rising.
  coiledDragon: {
    windup: { lean: 38, bodyX: -10, head: -22, squash: 0.95, armF: [70, 30], armB: [-40, 100], legF: [84, -104], legB: [-10, -84] },
    coil: { turn: 0.3, lean: 44, bodyX: -16, head: -26, squash: 0.92, armF: [60, 60], armB: [-84, 116], legF: [92, -116], legB: [4, -104] },
    strike: { lean: 14, bodyX: 24, head: -4, squash: 1.02, armF: [-70, 60], armB: [106, -2], legF: [62, -58], legB: [-56, 2] },
    follow: { lean: 10, bodyX: 26, head: 0, squash: 1.02, armF: [-76, 50], armB: [114, -2], legF: [60, -54], legB: [-56, 2] },
  },

  // Monsoon Wheel: gathered low, then the body goes over sideways and the leg comes round on top.
  monsoonWheel: {
    windup: { turn: 0.35, lean: 42, bodyX: -10, head: -20, squash: 0.94, armF: [50, 50], armB: [-60, 30], legF: [82, -118], legB: [10, -100] },
    coil: { turn: 1.65, lean: 0, bodyX: -4, head: 0, squash: 1.02, lift: 18, armF: [80, 20], armB: [60, 30], legF: [70, -90], legB: [-20, -60] },
    strike: { turn: 2, lean: -40, bodyX: 0, head: 16, squash: 1.02, lift: 30, armF: [40, 10], armB: [-110, 8], legF: [136, -4], legB: [20, -70] },
    follow: { turn: 2, lean: -34, bodyX: 4, head: 12, squash: 1, lift: 26, armF: [60, 10], armB: [-100, 8], legF: [106, -4], legB: [4, -60] },
    after: { lean: 10, bodyX: 0, squash: 0.94, lift: 0, armF: [50, 50], armB: [-40, 40], legF: [64, -84], legB: [-22, -44] },
  },

  // The ultimate's opening blow: fists gathered at the hip, then one straight punch.
  infernoDragon: {
    windup: { lean: -6, bodyX: -12, squash: 0.95, armF: [70, 60], armB: [-70, 120], legF: [56, -86], legB: [-22, -38] },
    coil: { lean: -10, bodyX: -16, squash: 0.94, armF: [80, 40], armB: [-80, 124] },
    strike: { lean: 18, bodyX: 24, squash: 1, armF: [-56, 100], armB: [102, -4], legF: [64, -62], legB: [-52, 4] },
    follow: { lean: 18, bodyX: 24, squash: 1, armF: [-56, 100], armB: [102, -4], legF: [64, -62], legB: [-52, 4] },
  },
  // Mira's: arms closed like a bud, then a full turn that opens into one long kick.
  flowBlossom: {
    windup: { lean: 6, bodyX: -8, squash: 0.95, head: -8, armF: [70, 96], armB: [50, 100], legF: [40, -70], legB: [-16, -36] },
    coil: { lean: 12, bodyX: -10, squash: 0.93, head: -14, armF: [84, 104], armB: [64, 108], legF: [70, -110], legB: [-12, -40] },
    strike: { lean: -20, bodyX: 10, squash: 1, head: 8, armF: [128, 10], armB: [-104, 8], legF: [98, -2], legB: [-18, -6] },
    follow: { lean: -22, bodyX: 10, squash: 1, head: 8, armF: [136, 8], armB: [-112, 6], legF: [102, 0], legB: [-18, -6] },
  },
  // Ren's: one arm swept up behind him like a needle finding its way, then a long low rush behind the open hand.
  trueNorth: {
    windup: { lean: -4, bodyX: -12, squash: 0.96, head: 6, armF: [40, 40], armB: [-120, 10], legF: [50, -78], legB: [-18, -40] },
    coil: { lean: 14, bodyX: -18, squash: 0.93, head: -6, armF: [10, 90], armB: [-146, 6], legF: [66, -98], legB: [-4, -62] },
    approach: 1,
    strike: { lean: 34, bodyX: 22, squash: 1, head: -22, armF: [104, 0], armB: [-96, 6], legF: [76, -78], legB: [-62, 2] },
    follow: { lean: 36, bodyX: 24, squash: 1, head: -24, armF: [106, 0], armB: [-100, 6], legF: [76, -78], legB: [-62, 2] },
  },

  // ---------------------------------------------------------------- the Dragon Tempest form
  // Dragon Step: sinks, then the whole body goes along the floor behind the open hand.
  dtStep: {
    windup: { lean: 34, bodyX: -14, head: -20, squash: 0.93, armF: [40, 90], armB: [-70, 60], legF: [78, -108], legB: [8, -100] },
    strike: { lean: 36, bodyX: 20, head: -26, squash: 1, armF: [104, 0], armB: [-110, 10], legF: [84, -86], legB: [-66, 2] },
    follow: { lean: 32, bodyX: 22, head: -22, squash: 1, armF: [108, 0], armB: [-114, 8], legF: [80, -80], legB: [-62, 2] },
  },
  // Tempest Arc: back turned, arms wide, and the leg comes round like a wing.
  dtArc: {
    windup: { turn: 0.4, lean: 22, bodyX: -10, head: -10, squash: 0.94, armF: [80, 60], armB: [40, 90], legF: [60, -100], legB: [4, -80] },
    coil: { turn: 1.4, lean: 10, bodyX: -6, squash: 0.97, armF: [90, 20], armB: [-60, 40], legF: [70, -110], legB: [-6, -44] },
    strike: { turn: 2, lean: -34, bodyX: 4, head: 16, squash: 1.02, lift: 10, armF: [60, 6], armB: [-120, 6], legF: [104, 0], legB: [-16, -14] },
    follow: { turn: 2, lean: -36, bodyX: 6, head: 16, squash: 1.02, lift: 8, armF: [40, 10], armB: [-130, 6], legF: [110, 0], legB: [-18, -12] },
    after: { lean: -8, lift: 0, squash: 0.97, armF: [60, 40], armB: [-60, 50], legF: [84, -84], legB: [-24, -30] },
  },
  // Rising Fang: from under everything, up behind the rear fist.
  dtFang: {
    windup: { lean: 38, bodyX: -6, head: -18, squash: 0.9, armF: [70, 80], armB: [-40, 60], legF: [80, -114], legB: [10, -100] },
    strike: { lean: -4, bodyX: 14, head: 10, squash: 1.05, lift: 10, armF: [-60, 80], armB: [150, 4], legF: [54, -90], legB: [-28, -4] },
    follow: { lean: -10, bodyX: 14, head: 14, squash: 1.05, lift: 14, armF: [-70, 70], armB: [158, 2], legF: [60, -104], legB: [-26, -8] },
    after: { lean: 6, lift: 0, squash: 0.96, armF: [30, 90], armB: [110, 40], legF: [60, -72], legB: [-24, -40] },
  },
  // Storm Breaker: the fist is drawn all the way up, then the whole weight comes down behind it.
  dtBreaker: {
    windup: { lean: -10, bodyX: -10, head: 10, squash: 1.02, armF: [120, 10], armB: [-160, 20], legF: [50, -64], legB: [-20, -20] },
    coil: { lean: -22, bodyX: -16, head: 18, squash: 1.05, lift: 14, armF: [130, 6], armB: [-186, 24], legF: [92, -110], legB: [-14, -12] },
    strike: { lean: 44, bodyX: 26, head: -20, squash: 0.93, lift: 0, armF: [-60, 50], armB: [80, -2], legF: [84, -92], legB: [-58, 0] },
    follow: { lean: 52, bodyX: 26, head: -24, squash: 0.9, lift: 0, armF: [-70, 40], armB: [64, -2], legF: [88, -98], legB: [-56, -4] },
  },
  // The last blow: both fists drawn back under the wind, then driven through.
  dragonTempest: {
    windup: { lean: 10, bodyX: -14, head: -6, squash: 0.93, armF: [-20, 100], armB: [-80, 100], legF: [70, -96], legB: [-4, -70] },
    coil: { lean: 4, bodyX: -20, head: 0, squash: 0.91, armF: [-30, 104], armB: [-92, 104], legF: [76, -104], legB: [2, -80] },
    strike: { lean: 24, bodyX: 26, squash: 1, head: -8, armF: [84, 6], armB: [100, -4], legF: [68, -66], legB: [-56, 4] },
    follow: { lean: 26, bodyX: 28, squash: 1, head: -10, armF: [84, 6], armB: [100, -4], legF: [68, -66], legB: [-56, 4] },
  },
};

/** The advanced specials are the same techniques done further, so they share their poses. */
export const STYLE_ATTACK_KEYS: Record<StyleMoveId, AttackKeys> = { ...KEYS, kaBreaker: KEYS.kaDragon, klStrike: KEYS.klSerpent };
