// Cuts the chosen close-up out of its grey backdrop and saves it for the game, `height` px tall.
//   node tools/art/closeup.mjs <drawing.png> public/art/kai-closeup.webp [height]
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { matte } from './matte.mjs';
const [from, out, height = '900'] = process.argv.slice(2);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
await page.addScriptTag({ content: `window.matte = ${matte}` });
const url = await page.evaluate(async ([src, h]) => {
  const im = new Image(); im.src = src; await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }); c.getContext('2d').drawImage(im, 0, 0);
  const g0 = c.getContext('2d'), was = g0.getImageData(0, 0, c.width, c.height);
  window.matte(c);
  // Only what the edge of the picture can reach is backdrop: grey shading inside him (the bandage) is put back.
  const now = g0.getImageData(0, 0, c.width, c.height), w = c.width, n = w * c.height, out = new Uint8Array(n), todo = [];
  const go = (i) => { if (!out[i] && now.data[i * 4 + 3] < 255) { out[i] = 1; todo.push(i); } };
  for (let i = 0; i < n; i++) if (i < w || i >= n - w || i % w === 0 || i % w === w - 1) go(i);
  while (todo.length) { const i = todo.pop(), x = i % w; if (x) go(i - 1); if (x < w - 1) go(i + 1); if (i >= w) go(i - w); if (i < n - w) go(i + w); }
  for (let i = 0; i < n; i++) if (!out[i] && now.data[i * 4 + 3] < 255) for (let k = 0; k < 4; k++) now.data[i * 4 + k] = was.data[i * 4 + k];
  g0.putImageData(now, 0, 0);
  const o = Object.assign(document.createElement('canvas'), { width: Math.round((im.width / im.height) * h), height: h }), g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, h);
  return o.toDataURL('image/png');
}, [`data:image/png;base64,${fs.readFileSync(from).toString('base64')}`, Number(height)]);
await browser.close();
fs.writeFileSync(`${out}.png`, Buffer.from(url.split(',')[1], 'base64'));
execFileSync('cwebp', ['-quiet', '-q', '90', '-alpha_q', '100', '-m', '6', `${out}.png`, '-o', out]); fs.rmSync(`${out}.png`);
console.log(out, Math.round(fs.statSync(out).size / 1024), 'KB');
