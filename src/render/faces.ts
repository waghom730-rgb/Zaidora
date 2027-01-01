// The drawn close-ups (tools/art/faces.py), for every screen that shows only a face. The painted heads in headArt belong on
// a moving body: alone and enlarged they look like a floating ball.
import Phaser from 'phaser';
import type { FighterDef } from '../entities/fighterDefs';
import { ART_RES, EXPRESSIONS, headKey, paintFace, type Expression } from './CharacterArt';
import { FACE_COLUMNS, FACE_NAMES, FACE_SIZE } from './faceNames';
import { faceName } from './whoseFace';

const SHEET = 'faces';
export const loadFaces = (scene: Phaser.Scene): void => void scene.load.image(SHEET, 'art/faces.webp');

/** The drawing at exactly the size it is shown: shrinking it on the graphics card would leave the ink lines jagged. */
function drawnFace(scene: Phaser.Scene, def: FighterDef, e: Expression, size: number): string | null {
  const name = faceName(def, e);
  if (!name || !scene.textures.exists(SHEET)) return null;
  const key = `face:${name}:${size}`;
  if (scene.textures.exists(key)) return key;
  const t = scene.textures.createCanvas(key, size, size);
  if (!t) return null;
  const c = t.getContext();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  const at = FACE_NAMES.indexOf(name);
  c.drawImage(scene.textures.get(SHEET).getSourceImage() as HTMLImageElement, (at % FACE_COLUMNS) * FACE_SIZE, Math.floor(at / FACE_COLUMNS) * FACE_SIZE, FACE_SIZE, FACE_SIZE, 0, 0, size, size);
  t.refresh();
  return key;
}

/** Makes every mood of a face now, so that none has to be made in the middle of a fight. */
export function readyFaces(scene: Phaser.Scene, def: FighterDef, size: number): void {
  for (const e of EXPRESSIONS) drawnFace(scene, def, e, size);
}

/** Shows a fighter's face in a square window around (x, y), whatever its picture is. */
export function setFace(face: Phaser.GameObjects.Image, def: FighterDef, e: Expression, x: number, y: number, size: number): void {
  const drawn = drawnFace(face.scene, def, e, size);
  if (drawn) {
    face.setTexture(drawn).setPosition(x, y).setCrop().setScale(1);
    return;
  }
  // A painted head: a little larger than the window and cut to it. The crop is symmetric, so flipping is safe.
  paintFace(face.scene, def, e);
  const s = (size / 84) * (1.3 / ART_RES);
  face.setTexture(headKey(def.artKey ?? def.id, e)).setPosition(x, y).setScale(s);
  const { width: w, height: h } = face.frame;
  const [cw, ch] = [Math.min(w, size / s), Math.min(h, size / s)];
  face.setCrop((w - cw) / 2, (h - ch) / 2, cw, ch);
}

export interface FaceCardOptions {
  depth: number;
  mood?: Expression;
  flip?: boolean;
  /** Lost: greyer. */
  dim?: boolean;
  /** Not met yet: only an outline of them. */
  hidden?: boolean;
}
export type FaceCard = [Phaser.GameObjects.Graphics, Phaser.GameObjects.Image, Phaser.GameObjects.Graphics];

/** A square portrait: the fighter's colours, the face, a frame. Returns its parts, back to front. */
export function faceCard(scene: Phaser.Scene, def: FighterDef, x: number, y: number, size: number, opts: FaceCardOptions): FaceCard {
  const [l, t] = [x - size / 2, y - size / 2];
  const faint = opts.dim || opts.hidden;
  const accent = opts.hidden ? 0x6a5f80 : parseInt(def.uiColor.slice(1), 16);
  const color = opts.hidden ? 0x241b36 : def.ghostColor;
  const { red, green, blue } = Phaser.Display.Color.IntegerToColor(color);
  const dark = Phaser.Display.Color.GetColor(red * 0.18, green * 0.18, blue * 0.18);
  const back = scene.add.graphics().setDepth(opts.depth);
  back.fillStyle(0x0c0a12, 0.92).fillRect(l - 4, t - 4, size + 8, size + 8);
  back.fillGradientStyle(color, color, dark, dark, opts.dim ? 0.35 : 0.85).fillRect(l, t, size, size);
  const face = scene.add.image(x, y, '__WHITE').setFlipX(!!opts.flip).setDepth(opts.depth);
  setFace(face, def, opts.mood ?? 'normal', x, y, size);
  if (opts.hidden) face.setTintFill(0x3d3156);
  else if (opts.dim) face.setTint(0x8a839c);
  const rim = scene.add.graphics().setDepth(opts.depth);
  rim.lineStyle(3, accent, faint ? 0.4 : 0.9).strokeRect(l + 1.5, t + 1.5, size - 3, size - 3);
  rim.lineStyle(2, 0xffffff, faint ? 0.35 : 0.85).strokeRect(l - 1, t - 1, size + 2, size + 2);
  return [back, face, rim];
}
