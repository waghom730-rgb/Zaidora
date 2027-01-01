// Trims the cut-out drawings and packs them into the sheet the game loads (WebP, a fifth of the PNG; needs cwebp).
// The six idle drawings of Karate and Kalari are made from the first one, by lifting the chest a little: six separate drawings would flicker.
//   node tools/art/pack.mjs <cut-out folder> <output without extension>
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const [from, out] = process.argv.slice(2);
const files = fs.readdirSync(from).filter((f) => f.endsWith('.png') && !/(karate|kalaripayattu)_idle_0[2-6]/.test(f)).sort();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
const { png, json, once } = await page.evaluate(async (list) => {
  const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const cells = [];
  for (const [name, src] of list) {
    const img = await load(src);
    const low = name.endsWith('kalaripayattu_idle_01'); // the low stance: belt and chest sit lower
    if (!low && !name.endsWith('karate_idle_01')) { cells.push([name, img]); continue; }
    // In-breath quicker than out-breath, as in idleLife. Everything above the shoulders rides up; the belt and legs stay.
    [0, 1.6, 3, 2.4, 1.4, 0.5].forEach((lift, i) => {
      const [c, g] = canvas(img.width, img.height), belt = low ? 330 : 285, chest = low ? 235 : 190;
      g.drawImage(img, 0, belt, img.width, img.height - belt, 0, belt, img.width, img.height - belt);
      g.drawImage(img, 0, chest, img.width, belt - chest, 0, chest - lift, img.width, belt - chest + lift);
      g.drawImage(img, 0, 0, img.width, chest, 0, -lift, img.width, chest);
      cells.push([name.replace('_01', `_0${i + 1}`), c]);
    });
  }
  const boxes = cells.map(([name, img]) => {
    const [c, g] = canvas(img.width, img.height);
    g.drawImage(img, 0, 0);
    const p = g.getImageData(0, 0, c.width, c.height).data;
    let l = c.width, r = 0, t = c.height, b = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (p[(y * c.width + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const w = r - l + 1, h = b - t + 1;
    const [only, o] = canvas(w, h); o.drawImage(c, -l, -t);
    return { name, c, x: l, y: t, w, h, look: only.toDataURL() };
  });
  boxes.sort((a, b) => b.h - a.h);
  let x = 2, y = 2, row = 0, right = 0;
  // Moves share drawings (they all end in the guard): the same picture goes on the sheet once.
  const placed = new Map();
  for (const s of boxes) {
    if (placed.has(s.look)) { s.at = placed.get(s.look); continue; }
    if (x + s.w + 4 > 2560) { x = 2; y += row + 4; row = 0; }
    s.at = [x, y]; placed.set(s.look, s.at); x += s.w + 4; row = Math.max(row, s.h); right = Math.max(right, x);
  }
  const [sheet, g] = canvas(right, y + row + 2), frames = {};
  for (const s of boxes) {
    g.drawImage(s.c, s.x, s.y, s.w, s.h, ...s.at, s.w, s.h);
    frames[s.name] = { frame: { x: s.at[0], y: s.at[1], w: s.w, h: s.h }, rotated: false, trimmed: true, spriteSourceSize: { x: s.x, y: s.y, w: s.w, h: s.h }, sourceSize: { w: s.c.width, h: s.c.height } };
  }
  return { once: placed.size, png: sheet.toDataURL(), json: { frames, meta: { size: { w: sheet.width, h: sheet.height }, scale: '1' } } };
}, files.map((f) => [f.replace('.png', ''), `data:image/png;base64,${fs.readFileSync(path.join(from, f)).toString('base64')}`]));
await browser.close();
fs.mkdirSync(path.dirname(out), { recursive: true });
const raw = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pack-')), 'sheet.png');
fs.writeFileSync(raw, Buffer.from(png.split(',')[1], 'base64'));
execFileSync('cwebp', ['-quiet', '-q', '90', '-alpha_q', '100', '-m', '6', raw, '-o', `${out}.webp`]);
fs.writeFileSync(`${out}.json`, JSON.stringify(json));
console.log(`${Object.keys(json.frames).length} drawings (${once} different), ${json.meta.size.w} x ${json.meta.size.h}, ${((json.meta.size.w * json.meta.size.h * 4) / 1e6).toFixed(1)} MB in graphics memory`);
