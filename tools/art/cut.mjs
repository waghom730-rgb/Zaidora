// Cuts redrawn poses out of their grey backdrop, puts them back in the 620 x 560 cell, and measures how well each one
// covers the game's own pose.   node tools/art/cut.mjs <redrawn folder> <exact poses folder> <output folder>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
const [from, poses, out] = process.argv.slice(2);
const data = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
fs.mkdirSync(out, { recursive: true });
const table = [];
for (const file of fs.readdirSync(from).filter((f) => f.endsWith('.png')).sort()) {
  const guide = path.join(poses, `kai_karate_${file}`);
  if (!fs.existsSync(guide)) continue;
  const r = await page.evaluate(async ({ art, guide }) => {
    const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const img = await load(art), w = img.width, h = img.height, [c, g] = canvas(w, h);
    g.drawImage(img, 0, 0);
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
    for (let i = 0; i < w * h; i++) if (!seen[i] && hole(i)) { const got = flood(i, hole); if (got.length < 90) for (const j of got) seen[j] = 2; }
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
    const [cell, k] = canvas(620, 560);
    k.imageSmoothingQuality = 'high';
    k.drawImage(c, 70, 15, 480, 480);
    const [other, o] = canvas(620, 560);
    o.drawImage(await load(guide), 0, 0);
    const box = (ctx) => { const q = ctx.getImageData(0, 0, 620, 560).data, m = new Uint8Array(620 * 560); let l = 999, r = 0, t = 999, b = 0; for (let i = 0; i < m.length; i++) if (q[i * 4 + 3] > 128) { m[i] = 1; const x = i % 620, y = (i - x) / 620; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } return { m, l, r, t, b }; };
    const A = box(k), B = box(o);
    let both = 0, any = 0;
    for (let i = 0; i < A.m.length; i++) { both += A.m[i] & B.m[i]; any += A.m[i] | B.m[i]; }
    return { png: cell.toDataURL(), cover: Math.round((100 * both) / any), floor: A.b - B.b, top: A.t - B.t, front: A.r - B.r, rear: A.l - B.l };
  }, { art: data(path.join(from, file)), guide: data(guide) });
  const { png, ...m } = r;
  fs.writeFileSync(path.join(out, `kai_karate_${file}`), Buffer.from(png.split(',')[1], 'base64'));
  table.push({ drawing: file.replace('.png', ''), ...m });
}
console.table(table);
fs.writeFileSync(path.join(out, 'fit.json'), JSON.stringify(table, null, 1));
await browser.close();
