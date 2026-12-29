// Hand corrections to Kai's turnaround, kept as code so they can be repeated or changed.
//   node tools/art/retouch-kai.mjs <corrected sheet, seed 51> <first sheet, seed 11> <output.png>
// Front and side come from the corrected sheet, the back from the first. Scar, side iris and back streaks are drawn here.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const [fixed, first, out] = process.argv.slice(2);
const data = (f) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`;
const line = (d, w, c) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
const zoom = (x, y, body) => `<g transform="translate(${x} ${y}) scale(${1 / 6})">${body}</g>`;
const scar = (d) => line(d, 8, '#b8604a');
const streak = (d) => line(d, 9, '#c8323a');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768">
<defs><clipPath id="b"><rect x="650" width="374" height="768"/></clipPath></defs>
<image href="${data(fixed)}" width="1024" height="768"/><image href="${data(first)}" width="1024" height="768" clip-path="url(#b)"/>
${zoom(140, 60, scar('M212 420Q250 452 292 492') + scar('M284 424Q250 455 222 494'))}
${zoom(480, 60, scar('M385 425Q425 455 470 500') + scar('M462 428Q425 460 396 502') + '<ellipse cx="506" cy="368" rx="9" ry="25" fill="#7a3a1c"/><ellipse cx="508" cy="368" rx="4" ry="12" fill="#1a1014"/>')}
${zoom(740, 25, ['M300 175Q275 250 262 350', 'M395 170Q392 260 398 380', 'M500 180Q540 260 552 350', 'M610 215Q665 275 700 340', 'M225 235Q190 290 175 330'].map(streak).join(''))}
</svg>`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
await page.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
