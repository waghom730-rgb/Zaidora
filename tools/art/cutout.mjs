// One drawing, cut out and trimmed, as a WebP for the game.   node tools/art/cutout.mjs <in.png> <out.webp> [height]
// A backdrop picture keeps its background: node tools/art/cutout.mjs <in.png> <out.webp> full
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { matte } from './matte.mjs';
const [from, out, size = '700'] = process.argv.slice(2);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
await page.addScriptTag({ content: `window.matte = ${matte}` });
const webp = await page.evaluate(async ({ src, size }) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  if (size === 'full') return c.toDataURL('image/webp', 0.9);
  window.matte(c);
  // Trim to the figure; specks a few pixels wide don't count.
  const p = g.getImageData(0, 0, c.width, c.height).data, rows = new Array(c.height).fill(0), cols = new Array(c.width).fill(0);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (p[(y * c.width + x) * 4 + 3] > 40) { rows[y]++; cols[x]++; }
  const first = (a) => a.findIndex((n) => n > 4), last = (a) => a.length - 1 - [...a].reverse().findIndex((n) => n > 4);
  const [l, r, t, b] = [first(cols), last(cols), first(rows), last(rows)], k = Math.min(1, Number(size) / (b - t + 1));
  const o = document.createElement('canvas');
  o.width = Math.round((r - l + 1) * k); o.height = Math.round((b - t + 1) * k);
  const q = o.getContext('2d');
  q.imageSmoothingQuality = 'high';
  q.drawImage(c, l, t, r - l + 1, b - t + 1, 0, 0, o.width, o.height);
  return o.toDataURL('image/webp', 0.92);
}, { src: `data:image/png;base64,${fs.readFileSync(from).toString('base64')}`, size });
await browser.close();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(webp.split(',')[1], 'base64'));
console.log(`${out}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
