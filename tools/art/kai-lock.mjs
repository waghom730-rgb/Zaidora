// Finishes Kai's short-hair drawings by hand: draws his one red lock, and takes the back view from the better try.
//   node tools/art/kai-lock.mjs <tries folder> <output folder> [name]...
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
const [from, to, ...only] = process.argv.slice(2);
const data = (f) => `data:image/png;base64,${fs.readFileSync(path.join(from, f)).toString('base64')}`;
/** A lock: outline, colour, and a darker fold along one side. */
const lock = (d, fold, w) => `<path d="${d}" fill="#c8262c" stroke="#120d12" stroke-width="${w}" stroke-linejoin="round"/><path d="${fold}" fill="none" stroke="#7e1519" stroke-width="${w}" stroke-linecap="round"/>`;
const sheet = JSON.parse(fs.readFileSync(new URL('./kai-lock.json', import.meta.url), 'utf8'));
fs.mkdirSync(to, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
for (const [name, s] of Object.entries(sheet)) {
  if ((only.length && !only.includes(name)) || !fs.existsSync(path.join(from, s.file))) continue;
  const [w, h] = s.size;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const back = s.back ? `<defs><clipPath id="b"><rect x="${s.back.x}" width="${w - s.back.x}" height="${h}"/></clipPath></defs><image href="${data(s.back.file)}" width="${w}" height="${h}" clip-path="url(#b)"/>` : '';
  await page.setContent(`<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><image href="${data(s.file)}" width="${w}" height="${h}"/>${back}${s.locks.map((l) => lock(l.d, l.fold, l.w)).join('')}</svg>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(to, `${name}.png`) });
  await page.close();
}
await browser.close();
