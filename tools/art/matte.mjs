// Makes the plain grey backdrop (and floor shadow) of a drawing transparent. Runs inside the browser page.
export function matte(canvas) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h);
  const lum = (i) => (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3;
  const grey = (i) => Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) - Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) < 14;
  const flood = (start, ok) => {
    const todo = [start], got = [start];
    seen[start] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !seen[j] && ok(j)) { seen[j] = 1; todo.push(j); got.push(j); }
    }
    return got;
  };
  // The backdrop and the floor shadow, from the edges in.
  const open = (i) => grey(i) && lum(i) > 118;
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) if (!seen[i] && open(i)) flood(i, open);
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) if (!seen[i] && open(i)) flood(i, open);
  // Holes, such as between an arm and the body: only where the colour is the backdrop's own. White wraps are brighter.
  const back = lum(5 * w + 5), hole = (i) => grey(i) && Math.abs(lum(i) - back) < 9;
  for (let i = 0; i < w * h; i++) if (!seen[i] && hole(i)) {
    const got = flood(i, hole);
    // Shade on a white wrap can have the backdrop's colour too, but then it touches white.
    const white = got.filter((j) => [j - 3, j + 3, j - 3 * w, j + 3 * w].some((n) => n >= 0 && n < w * h && !seen[n] && lum(n) > 232)).length;
    if (got.length < 90 || white > got.length * 0.08) for (const j of got) seen[j] = 2;
  }
  // Soft edge: next to the backdrop, a pixel is ink mixed with backdrop.
  for (let i = 0; i < w * h; i++) {
    if (seen[i] === 1) { p[i * 4 + 3] = 0; continue; }
    const x = i % w;
    if ((x && seen[i - 1] === 1) || (x < w - 1 && seen[i + 1] === 1) || seen[i - w] === 1 || seen[i + w] === 1) {
      const a = Math.max(0, Math.min(1, 1 - (lum(i) - 15) / (back - 15)));
      p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 14; p[i * 4 + 3] = 255 * a;
    }
  }
  g.putImageData(d, 0, 0);
}
