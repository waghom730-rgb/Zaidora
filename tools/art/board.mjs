// Lays a hero's chosen concept pictures out as one approval sheet.
//   node tools/art/board.mjs <kai|mira|ren> <pictures folder> <output.jpg> [heading]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
const [hero, dir, out, heading = 'model sheet for approval'] = process.argv.slice(2);
const name = hero[0].toUpperCase() + hero.slice(1);
const has = (n) => fs.existsSync(path.join(dir, `${n}.png`));
const src = (n) => `data:image/png;base64,${fs.readFileSync(path.join(dir, `${n}.png`)).toString('base64')}`;
const fig = (n, label, cls = '') => `<figure class="${cls}"><img id="${n}" src="${src(n)}"><figcaption>${label}</figcaption></figure>`;
const palettes = {
  mira: { Skin: 'skin', Top: 'gi', Trousers: 'pants', Gold: 'trim', Belt: 'belt', Hair: 'hair', 'Hair tips': 'streak', Eyes: 'iris', 'Hip cloth': 'accent' },
  ren: { Skin: 'skin', Jacket: 'gi', Trousers: 'pants', Belt: 'belt', Hair: 'hair', Streaks: 'streak', Eyes: 'iris', Scarf: 'accent', Wraps: 'hands' },
  kai: { Skin: 'skin', Jacket: 'gi', Trousers: 'pants', Gold: 'trim', Belt: 'belt', Hair: 'hair', Streaks: 'streak', Eyes: 'iris', Wraps: 'hands' },
};
const defs = fs.readFileSync(new URL('../../src/entities/fighterDefs.ts', import.meta.url), 'utf8');
const def = defs.slice(defs.indexOf(`id: '${hero}'`));
const colours = Object.entries(palettes[hero] ?? palettes.kai).map(([label, key]) => [label, def.match(new RegExp(`\\b${key}: \\[?(?:'#[0-9a-f]{6}', )?'(#[0-9a-f]{6})'`))?.[1]]).filter(([, c]) => c);
const html = `<style>
*{box-sizing:border-box}body{margin:0;padding:40px;width:1900px;background:#d3d5d9;color:#17161c;font:20px/1.4 "Helvetica Neue",sans-serif}
h1{margin:0;font-size:54px;letter-spacing:-1px}h2{margin:34px 0 12px;font-size:26px}p{margin:6px 0 0;max-width:1300px}figure{margin:0}img,canvas{display:block;width:100%}figcaption{padding:8px 2px;font-size:18px}
.top{display:grid;grid-template-columns:1240px 1fr;gap:36px}.six{display:grid;grid-template-columns:repeat(6,1fr);gap:16px}.four{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;align-items:end}.pal{display:grid;grid-template-columns:repeat(${colours.length},1fr);gap:12px}.pal i{display:block;height:64px}
.now{background:#c3c6cc}.now img{height:560px;object-fit:cover}.four img,.four canvas{height:560px;object-fit:contain;object-position:bottom}</style>
<h1>${name}: ${heading}</h1><p>Concept art made with FLUX.2 [klein] 4B from the game's own ${name}, ${hero === 'kai' ? 'then corrected by hand' : 'with skin matched to the game'}. Not finished animation.</p>
<div class="top"><div><h2>Front, side and back</h2>${fig('turnaround', 'Same height, one floor line')}</div><div><h2>Fighting stance</h2>${fig('stance', 'Fighting guard')}</div></div>
<h2>Expressions</h2><div class="six">${[['neutral', 'Neutral'], ['furious', 'Angry'], ['determined', 'Determined'], ['hurt', 'Hurt'], ['happy', 'Happy'], ['surprised', 'Surprised']].map(([n, l]) => fig(`face-${n}`, l)).join('')}</div>
<h2>${has('hand-fist') ? 'Hands, silhouette' : 'Silhouette'} and today's ${name}</h2><div class="four">${has('hand-fist') ? fig('hand-fist', 'Fist') + fig('hand-palm', 'Open palm') : ''}<figure><canvas id="sil"></canvas><figcaption>Silhouette of the new stance</figcaption></figure>${fig('today', "In the game today, for comparison", 'now')}</div>
<h2>Palette from the game</h2><div class="pal">${colours.map(([n, c]) => `<div><i style="background:${c}"></i>${n}<br>${c}</div>`).join('')}</div>`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1900, height: 1000 } });
await page.setContent(html);
await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth));
await page.evaluate(() => {
  // Flood the backdrop in from the edges; whatever it cannot reach is the figure. The grey floor shadow counts as backdrop.
  const img = document.getElementById('stance'), c = document.getElementById('sil'), w = (c.width = img.naturalWidth), h = (c.height = img.naturalHeight), g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), seen = new Uint8Array(w * h), todo = [];
  const back = (i) => { const [r, gr, b] = d.data.subarray(i * 4, i * 4 + 3); return Math.min(r, gr, b) > 125 && Math.max(r, gr, b) - Math.min(r, gr, b) < 14; };
  const add = (x, y) => { const i = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !seen[i] && back(i)) { seen[i] = 1; todo.push(i); } };
  for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); }
  for (let y = 0; y < h; y++) { add(0, y); add(w - 1, y); }
  while (todo.length) { const i = todo.pop(), x = i % w, y = (i - x) / w; add(x + 1, y); add(x - 1, y); add(x, y + 1); add(x, y - 1); }
  for (let i = 0; i < w * h; i++) { d.data.set(seen[i] ? [0, 0, 0, 0] : [16, 15, 20, 255], i * 4); }
  g.putImageData(d, 0, 0);
});
await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 });
await browser.close();
