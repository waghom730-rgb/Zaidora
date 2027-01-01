// Cuts redrawn poses out of their grey backdrop, puts them back in the 620 x 560 cell, and measures how well each one
// covers the game's own pose.   node tools/art/cut.mjs <redrawn folder> <exact poses folder> <output folder> [karate|capoeira]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { matte } from './matte.mjs';
const [from, poses, out, style = 'karate'] = process.argv.slice(2);
const data = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
await page.addScriptTag({ content: `window.matte = ${matte}` });
fs.mkdirSync(out, { recursive: true });
// Poses that were moved sideways to fit the drawing's square: moved back here. `by`: [right, down] for a drawing that sits off its pose.
const shift = fs.existsSync(path.join(poses, 'shift.json')) ? JSON.parse(fs.readFileSync(path.join(poses, 'shift.json'))) : {};
const table = [];
for (const file of fs.readdirSync(from).filter((f) => f.endsWith('.png')).sort()) {
  const guide = path.join(poses, style === 'karate' ? `kai_karate_${file}` : file);
  if (!fs.existsSync(guide)) continue;
  const r = await page.evaluate(async ({ art, guide, dx, by }) => {
    const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
    const img = await load(art), w = img.width, h = img.height, [c, g] = canvas(w, h);
    g.drawImage(img, 0, 0);
    window.matte(c);
    const [cell, k] = canvas(620, 560);
    k.imageSmoothingQuality = 'high';
    k.drawImage(c, 70 - dx + by[0], 15 + by[1], 480, 480);
    const [other, o] = canvas(620, 560);
    o.drawImage(await load(guide), -dx, 0);
    const box = (ctx) => { const q = ctx.getImageData(0, 0, 620, 560).data, m = new Uint8Array(620 * 560); let l = 999, r = 0, t = 999, b = 0; for (let i = 0; i < m.length; i++) if (q[i * 4 + 3] > 128) { m[i] = 1; const x = i % 620, y = (i - x) / 620; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } return { m, l, r, t, b }; };
    const A = box(k), B = box(o);
    let both = 0, any = 0;
    for (let i = 0; i < A.m.length; i++) { both += A.m[i] & B.m[i]; any += A.m[i] | B.m[i]; }
    return { png: cell.toDataURL(), cover: Math.round((100 * both) / any), floor: A.b - B.b, top: A.t - B.t, front: A.r - B.r, rear: A.l - B.l };
  }, { art: data(path.join(from, file)), guide: data(guide), dx: shift[file.replace('.png', '')] ?? 0, by: shift.by?.[file.replace('.png', '')] ?? [0, 0] });
  const { png, ...m } = r;
  fs.writeFileSync(path.join(out, `kai_${style}_${file}`), Buffer.from(png.split(',')[1], 'base64'));
  table.push({ drawing: file.replace('.png', ''), ...m });
}
console.table(table);
fs.writeFileSync(path.join(out, 'fit.json'), JSON.stringify(table, null, 1));
await browser.close();
