// Drawing tools shared by the character painters: smooth paths and three-tone cel shading.
// Light always falls from the front (+x) and above.

export type C = CanvasRenderingContext2D;
export type PathFn = (c: C) => void;

const INK = '#150e1a';
export const LW = 1.7;

const channels = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Blend of two '#rrggbb' colours: t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const B = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
export const lighter = (color: string, t = 0.32): string => mix(color, '#fff3d8', t);
export const darker = (color: string, t = 0.4): string => mix(color, '#1a0f26', t);
/** Outline colour for a material: nearly black, with a hint of its own hue. */
export const inkOf = (shade: string): string => mix(shade, INK, 0.78);

export function solid(c: C, path: PathFn, color: string | CanvasGradient): void {
  c.beginPath();
  path(c);
  c.fillStyle = color;
  c.fill();
}

export function ink(c: C, path: PathFn, color = INK, lw = LW): void {
  c.beginPath();
  path(c);
  c.lineWidth = lw;
  c.strokeStyle = color;
  c.stroke();
}

export function inside(c: C, path: PathFn, draw: () => void): void {
  c.save();
  c.beginPath();
  path(c);
  c.clip();
  draw();
  c.restore();
}

/** A shape with a shadow side, a lit front edge, details drawn inside it, and an outline. */
export function form(c: C, path: PathFn, base: string, shade: string, shift: number, details?: () => void, rim = 1.3): void {
  const moved =
    (dx: number, dy: number): PathFn =>
    (k) => {
      k.translate(dx, dy);
      path(k);
      k.translate(-dx, -dy);
    };
  inside(c, path, () => {
    c.fillStyle = lighter(base);
    c.fillRect(-200, -200, 400, 400);
    const body = moved(-rim, rim * 0.5);
    solid(c, body, shade);
    inside(c, body, () => solid(c, moved(shift, -shift * 0.25), base));
    details?.();
  });
  ink(c, path, inkOf(shade));
}

/** Line through [x0, y0, x1, y1, ...]; three points draw one smooth curve. */
export function line(c: C, pts: number[], color: string, w: number): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  if (pts.length === 6) c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
  else for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

/** A tapered crease: thick in the middle, pointed at both ends. Used for folds and muscles. */
export function crease(c: C, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, thick: number, color: string): void {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / len) * thick;
  const ny = ((x1 - x0) / len) * thick;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(cx + nx, cy + ny, x1, y1);
  c.quadraticCurveTo(cx - nx, cy - ny, x0, y0);
  c.fillStyle = color;
  c.fill();
}

export const poly =
  (...pts: number[]): PathFn =>
  (c) => {
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
  };

/** Closed path of quadratic curves: start x, y, then [control x, control y, x, y] repeated. */
export const curve =
  (x: number, y: number, ...q: number[]): PathFn =>
  (c) => {
    c.moveTo(x, y);
    for (let i = 0; i < q.length; i += 4) c.quadraticCurveTo(q[i], q[i + 1], q[i + 2], q[i + 3]);
    c.closePath();
  };

export const ellipse =
  (x: number, y: number, rx: number, ry: number, rot = 0): PathFn =>
  (c) => {
    c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
    c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  };

export const roundRect =
  (x: number, y: number, w: number, h: number, r: number): PathFn =>
  (c) => {
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  };

/**
 * A limb down the y axis through half-widths [y, front, back] with a round cap at each end,
 * so it bends cleanly at the joints.
 */
export const limb =
  (...rows: Array<readonly [number, number, number]>): PathFn =>
  (c) => {
    const n = rows.length;
    const first = rows[0];
    const last = rows[n - 1];
    const side = (list: Array<readonly [number, number]>) => {
      for (let i = 1; i < list.length; i++) {
        const [x0, y0] = list[i - 1];
        const [x1, y1] = list[i];
        const h = (y1 - y0) * 0.5;
        c.bezierCurveTo(x0, y0 + h, x1, y1 - h, x1, y1);
      }
    };
    c.moveTo(first[1], first[0]);
    side(rows.map(([y, f]) => [f, y] as const));
    c.ellipse((last[1] - last[2]) / 2, last[0], (last[1] + last[2]) / 2, (last[1] + last[2]) / 2, 0, 0, Math.PI);
    side([...rows].reverse().map(([y, , b]) => [-b, y] as const));
    c.ellipse((first[1] - first[2]) / 2, first[0], (first[1] + first[2]) / 2, (first[1] + first[2]) / 2, 0, Math.PI, Math.PI * 2);
    c.closePath();
  };
