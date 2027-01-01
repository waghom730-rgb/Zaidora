// Secondary-motion ropes per character (headband tails, ponytail, scarf, belt/sash tails).
// Pure data + options so the animation tests can simulate them without Phaser.
import type { FighterDef } from '../entities/fighterDefs';
import type { OutfitId } from './outfitArt';
import type { RopeOptions } from './Rope';
import type { V } from './skeleton';

export interface RopeSpec {
  space: 'head' | 'torso';
  anchor: V;
  front: boolean;
  /** Drawn as a tail of hair ending in this colour, instead of a ribbon. */
  tip?: number;
  /** Drawn as one plait. */
  plait?: boolean;
  w0: number;
  w1: number;
  color: number;
  opts: RopeOptions;
}

export const css = (c: string): number => parseInt(c.replace('#', ''), 16);

/** Loose ends of the belt or sash: width, then the length of the long and the short one. */
const BELT_ENDS: Partial<Record<OutfitId, [number, number, number]>> = {
  kalari: [7, 40, 31], bokh: [3.4, 22, 17], sambo: [5, 22, 17], sanda: [7, 26, 20], dobok: [5, 27, 22], arnis: [7, 34, 26], pangsi: [8, 34, 27], bokator: [8, 24, 18],
  chidaoba: [6, 24, 18], kurash: [8, 28, 22], bastani: [7, 24, 18], donga: [4, 20, 15], dambe: [5, 20, 15], abada: [3.6, 38, 30],
};

/** The long tail of Mira's hair, and of the women who share it. */
const highTail = (L: FighterDef['look']): RopeSpec => ({
  space: 'head',
  anchor: { x: -24, y: -52 },
  front: false,
  tip: css(L.streak ?? L.hair[2]),
  w0: 19,
  w1: 2,
  color: css(L.hair[1]),
  opts: { segments: 10, length: 88, gravity: 0.4, damping: 0.92, stiffness: 0.03, rest: { x: -0.8, y: 0.45 }, flutter: 0.9, phase: 31 },
});

export function ropeSpecs(def: FighterDef): RopeSpec[] {
  const L = def.look;
  const beltTail = (length: number, x: number, phase: number): RopeOptions => ({
    segments: 3,
    length,
    gravity: 0.5,
    damping: 0.85,
    stiffness: 0.12,
    rest: { x, y: 1 },
    flutter: 0.15,
    phase,
  });
  const belts = (color: number, w: number, long: number, short: number): RopeSpec[] => [
    { space: 'torso', anchor: { x: 12.5, y: 3 }, front: true, w0: w, w1: w * 0.85, color, opts: beltTail(long, 0.15, 0) },
    { space: 'torso', anchor: { x: 11, y: 3 }, front: true, w0: w, w1: w * 0.85, color, opts: beltTail(short, -0.1, 19) },
  ];
  if (L.outfit) {
    const tails = BELT_ENDS[L.outfit];
    const list = tails ? belts(css(L.outfit === 'arnis' ? L.accent : L.belt), ...tails) : [];
    if (L.outfit === 'muayThai') {
      // The two ends of the mongkhon behind his head.
      for (const [length, droop, phase] of [[30, 0.35, 0], [24, 0.8, 37]])
        list.push({ space: 'head', anchor: { x: -16, y: -38 }, front: false, w0: 4, w1: 3, color: css(L.trim), opts: { segments: 5, length, gravity: 0.2, damping: 0.9, stiffness: 0.07, rest: { x: -1, y: droop }, flutter: 0.7, phase } });
    }
    if (L.outfit === 'pangsi') {
      for (const [length, droop, phase] of [[22, 0.5, 0], [17, 1, 37]])
        list.push({ space: 'head', anchor: { x: -19, y: -39 }, front: false, w0: 7, w1: 5, color: css(L.belt), opts: { segments: 4, length, gravity: 0.25, damping: 0.9, stiffness: 0.08, rest: { x: -1, y: droop }, flutter: 0.5, phase } });
    }
    if (L.hairdo === 'ponytail') list.unshift(highTail(L));
    if (L.hairdo === 'braid') {
      list.unshift({
        space: 'head', anchor: { x: -14, y: -24 }, front: false, plait: true, w0: 13, w1: 7, color: css(L.hair[1]),
        opts: { segments: 9, length: 66, gravity: 0.5, damping: 0.9, stiffness: 0.05, rest: { x: -0.35, y: 1 }, flutter: 0.35, phase: 31 },
      });
    }
    if (L.hairdo === 'swept') {
      list.unshift({
        space: 'head', anchor: { x: -15, y: -20 }, front: false, tip: css(L.hair[2]), w0: 9, w1: 2, color: css(L.hair[1]),
        opts: { segments: 5, length: 24, gravity: 0.45, damping: 0.9, stiffness: 0.06, rest: { x: -0.6, y: 0.8 }, flutter: 0.5, phase: 23 },
      });
    }
    if (L.hairdo === 'tied') {
      list.unshift({
        space: 'head', anchor: { x: -15, y: -22 }, front: false, tip: css(L.hair[2]), w0: 14, w1: 2, color: css(L.hair[1]),
        opts: { segments: 7, length: 42, gravity: 0.45, damping: 0.9, stiffness: 0.05, rest: { x: -0.55, y: 0.85 }, flutter: 0.5, phase: 23 },
      });
    }
    return list;
  }
  if (def.id === 'kai') {
    // Long, loose ends of his sash: the brightest thing on him, so they lead every movement.
    const end = (length: number, x: number, phase: number): RopeOptions => ({
      segments: 6, length, gravity: 0.34, damping: 0.9, stiffness: 0.06, rest: { x, y: 1 }, flutter: 0.6, phase,
    });
    return [
      { space: 'torso', anchor: { x: -12, y: 1 }, front: false, w0: 11, w1: 8, color: css(L.beltShade), opts: end(58, -0.55, 23) },
      { space: 'torso', anchor: { x: 11, y: 4 }, front: true, w0: 8, w1: 7, color: css(L.belt), opts: end(50, 0.05, 0) },
      { space: 'torso', anchor: { x: 13, y: 4 }, front: true, w0: 7, w1: 6, color: css(L.belt), opts: end(36, 0.3, 41) },
    ];
  }
  if (def.id === 'masterKarate') return belts(css(L.belt), 5, 27, 22);
  if (def.id === 'stranger') {
    // Three torn strips of his mantle.
    const strip = (length: number, droop: number, phase: number): RopeOptions => ({
      segments: 6, length, gravity: 0.32, damping: 0.91, stiffness: 0.05, rest: { x: -0.7, y: droop }, flutter: 0.9, phase,
    });
    const red = css(L.accentShade);
    return [
      { space: 'torso', anchor: { x: -10, y: -56 }, front: false, w0: 13, w1: 7, color: red, opts: strip(66, 0.9, 0) },
      { space: 'torso', anchor: { x: -14, y: -50 }, front: false, w0: 11, w1: 5, color: css(L.accent), opts: strip(52, 1.2, 29) },
      { space: 'torso', anchor: { x: -8, y: -48 }, front: false, w0: 10, w1: 5, color: red, opts: strip(44, 1.6, 61) },
    ];
  }
  if (def.id === 'mira') {
    const cloth = (length: number, x: number, phase: number): RopeOptions => ({
      segments: 6, length, gravity: 0.3, damping: 0.91, stiffness: 0.05, rest: { x, y: 1 }, flutter: 0.8, phase,
    });
    return [
      highTail(L),
      { space: 'torso', anchor: { x: -11, y: 2 }, front: false, w0: 12, w1: 9, color: css(L.accent), opts: cloth(56, -0.8, 23) },
      { space: 'torso', anchor: { x: -8, y: 2 }, front: false, w0: 8, w1: 6, color: css(L.belt), opts: cloth(62, -0.5, 47) },
      { space: 'torso', anchor: { x: 10, y: -2 }, front: true, w0: 5, w1: 4.4, color: css(L.belt), opts: cloth(40, 0.05, 0) },
      { space: 'torso', anchor: { x: 8, y: -2 }, front: true, w0: 5, w1: 4.4, color: css(L.belt), opts: cloth(30, -0.25, 61) },
    ];
  }
  if (def.id === 'ren') {
    const tail = (length: number, droop: number, phase: number): RopeOptions => ({
      segments: 5, length, gravity: 0.18, damping: 0.9, stiffness: 0.06, rest: { x: -1, y: droop }, flutter: 1, phase,
    });
    if (L.wayfinder) {
      // The long ends of his scarf, and the loose ends of his sash.
      const scarf = (length: number, droop: number, phase: number): RopeOptions => ({
        segments: 8, length, gravity: 0.17, damping: 0.92, stiffness: 0.035, rest: { x: -1, y: droop }, flutter: 1.2, phase,
      });
      return [
        { space: 'torso', anchor: { x: -11, y: -60 }, front: false, w0: 11, w1: 7, color: css(L.accentShade), opts: scarf(62, 0.6, 41) },
        { space: 'torso', anchor: { x: -11, y: -62 }, front: false, w0: 11, w1: 8, color: css(L.accent), opts: scarf(80, 0.28, 0) },
        ...belts(css(L.belt), 5, 27, 20),
      ];
    }
    return [
      { space: 'torso', anchor: { x: -9, y: -61 }, front: false, w0: 6, w1: 2.5, color: css(L.belt), opts: tail(34, 0.3, 0) },
      { space: 'torso', anchor: { x: -9, y: -59 }, front: false, w0: 6, w1: 2.5, color: css(L.belt), opts: tail(26, 0.65, 41) },
    ];
  }
  if (def.id === 'kaen') {
    const band = css(L.accent);
    const coat = (length: number, x: number, phase: number): RopeOptions => ({
      segments: 6, length, gravity: 0.32, damping: 0.91, stiffness: 0.055, rest: { x, y: 1 }, flutter: 0.7, phase,
    });
    const tail = (length: number, droop: number, phase: number): RopeOptions => ({
      segments: 5,
      length,
      gravity: 0.16,
      damping: 0.9,
      stiffness: 0.07,
      rest: { x: -1, y: droop },
      flutter: 0.9,
      phase,
    });
    return [
      { space: 'head', anchor: { x: -17, y: -39 }, front: false, w0: 5, w1: 2.5, color: band, opts: tail(36, 0.25, 0) },
      { space: 'head', anchor: { x: -17, y: -38 }, front: false, w0: 5, w1: 2.5, color: band, opts: tail(28, 0.6, 37) },
      // The long coat's tails, lining first; in plain clothes just the ends of his belt.
      ...(L.rival
        ? ([
            { space: 'torso', anchor: { x: 2, y: 4 }, front: false, w0: 17, w1: 19, color: css(L.trim), opts: coat(56, -0.35, 29) },
            { space: 'torso', anchor: { x: -8, y: 4 }, front: false, w0: 19, w1: 22, color: css(L.gi), opts: coat(66, -0.7, 0) },
          ] satisfies RopeSpec[])
        : belts(css(L.belt), 5, 20, 15)),
    ];
  }
  const hair = css(L.hair[1]);
  const scarf = css(L.accent);
  const sash = css(L.belt);
  const scarfTail = (length: number, droop: number, phase: number): RopeOptions => ({
    segments: 8,
    length,
    gravity: 0.2,
    damping: 0.92,
    stiffness: 0.035,
    rest: { x: -1, y: droop },
    flutter: 1.3,
    phase,
  });
  return [
    {
      space: 'torso',
      anchor: { x: -11, y: -62 },
      front: false,
      w0: 10,
      w1: 6,
      color: scarf,
      opts: scarfTail(74, 0.3, 0),
    },
    {
      space: 'torso',
      anchor: { x: -11, y: -60 },
      front: false,
      w0: 9,
      w1: 5,
      color: scarf,
      opts: scarfTail(58, 0.55, 53),
    },
    {
      space: 'head',
      anchor: { x: -17, y: -36 },
      front: false,
      w0: 13,
      w1: 2,
      color: hair,
      opts: { segments: 7, length: L.rival ? 70 : 50, gravity: 0.45, damping: 0.9, stiffness: 0.06, rest: { x: -0.75, y: 0.7 }, flutter: 0.7, phase: 23 },
    },
    {
      space: 'torso',
      anchor: { x: 12.5, y: 3 },
      front: true,
      w0: 6,
      w1: 4,
      color: sash,
      opts: { segments: 3, length: 22, gravity: 0.5, damping: 0.85, stiffness: 0.12, rest: { x: 0.15, y: 1 }, flutter: 0.2, phase: 11 },
    },
  ];
}

