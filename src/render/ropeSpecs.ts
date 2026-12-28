// Secondary-motion ropes per character (headband tails, ponytail, scarf, belt/sash tails).
// Pure data + options so the animation tests can simulate them without Phaser.
import type { FighterDef } from '../entities/fighterDefs';
import type { RopeOptions } from './Rope';
import type { V } from './skeleton';

export interface RopeSpec {
  space: 'head' | 'torso';
  anchor: V;
  front: boolean;
  /** Drawn as a plait instead of a ribbon. */
  braid?: boolean;
  w0: number;
  w1: number;
  color: number;
  opts: RopeOptions;
}

export const css = (c: string): number => parseInt(c.replace('#', ''), 16);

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
    return [
      {
        space: 'head',
        anchor: { x: -17, y: -18 },
        front: false,
        braid: true,
        w0: 10,
        w1: 4.5,
        color: css(L.hair[1]),
        opts: { segments: 9, length: 62, gravity: 0.5, damping: 0.9, stiffness: 0.05, rest: { x: -0.45, y: 0.9 }, flutter: 0.35, phase: 31 },
      },
      ...belts(css(L.belt), 5, 30, 24),
    ];
  }
  if (def.id === 'ren') {
    const tail = (length: number, droop: number, phase: number): RopeOptions => ({
      segments: 5, length, gravity: 0.18, damping: 0.9, stiffness: 0.06, rest: { x: -1, y: droop }, flutter: 1, phase,
    });
    return [
      { space: 'torso', anchor: { x: -9, y: -61 }, front: false, w0: 6, w1: 2.5, color: css(L.belt), opts: tail(34, 0.3, 0) },
      { space: 'torso', anchor: { x: -9, y: -59 }, front: false, w0: 6, w1: 2.5, color: css(L.belt), opts: tail(26, 0.65, 41) },
    ];
  }
  if (def.id === 'kaen') {
    const band = css(L.accent);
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
      ...belts(css(L.belt), 5, 20, 15),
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
      opts: { segments: 7, length: 50, gravity: 0.45, damping: 0.9, stiffness: 0.06, rest: { x: -0.75, y: 0.7 }, flutter: 0.7, phase: 23 },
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

