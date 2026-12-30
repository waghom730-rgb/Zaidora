// Brings a hero's drawings to the game's own skin colour, and makes the corrections agreed when Kai's look was approved:
// sharp tall collar, one button, back sash, one scar.
//   node tools/art/correct.mjs <kai|mira|ren> <originals folder> <corrected folder>
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
const [hero, from, to] = process.argv.slice(2);
/** How much darker the game's skin is than the drawings came out, per channel. */
const skin = { kai: [0.09, 0.16, 0.22], mira: [0.07, 0.15, 0.2], ren: [0.05, 0.115, 0.18] }[hero];
fs.mkdirSync(to, { recursive: true });
const ink = '#0c0b0f', cloth = '#232228', gold = '#d2ac4c', red = '#c03a2e', deep = '#8d2420';
/** A sharper collar tip: outer edge, tip, top edge. Gold runs just inside the top edge. */
const tip = (a, t, b) => {
  const inset = (p, k) => [p[0] + (a[0] - p[0]) * k, p[1] + (a[1] - p[1]) * k];
  const [g1, g2] = [inset(t, 0.16), inset(b, 0.16)];
  return `<path d="M${a}L${t}L${b}Z" fill="${cloth}"/><path d="M${g1}L${g2}" stroke="${gold}" stroke-width="3.4"/><path d="M${a}L${t}L${b}" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linejoin="miter" stroke-miterlimit="8"/>`;
};
const tail = (d, fold) => `<path d="${d}" fill="${red}" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/><path d="${fold}" stroke="${deep}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
const extras = hero !== 'kai' ? {} : {
  turnaround: [
    tip([151, 172], [133, 139], [172, 153]), tip([258, 171], [277, 137], [237, 152]),
    tip([462, 178], [442, 137], [482, 158]),
    tip([764, 176], [741, 142], [782, 157]), tip([870, 176], [893, 141], [852, 157]),
    `<ellipse cx="204" cy="301" rx="8.5" ry="9" fill="#c43f2f"/><path d="M199.8 290V312" stroke="${gold}" stroke-width="3.6"/><path d="M197.6 290V312M202 290V312" stroke="${ink}" stroke-width=".9"/>`,
    `<ellipse cx="572" cy="304.5" rx="2.6" ry="7.5" fill="#a5302a"/>`,
    tail('M812 368L834 368L846 520L832 510L818 528Z', 'M824 376L832 500'), tail('M806 368L824 368L812 494L800 486L788 500Z', 'M814 378L803 478'),
    `<path d="M801 347Q820 338 838 348L840 368Q820 378 800 368Z" fill="${red}" stroke="${ink}" stroke-width="2.4"/><path d="M812 352L810 366M826 351L829 365" stroke="${deep}" stroke-width="2"/>`,
  ].join(''),
};
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const page = await browser.newPage();
for (const file of fs.readdirSync(from).filter((f) => /^(turnaround|stance|face-.*|hand-.*)\.png$/.test(f) && !(hero === 'kai' && f === 'stance.png'))) {
  const name = file.replace('.png', '');
  const png = await page.evaluate(async ({ src, extra, name, hero, skin }) => {
    const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
    const img = await load(src), c = document.createElement('canvas'), w = (c.width = img.width), h = (c.height = img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    if (hero === 'kai' && name === 'face-hurt') { // the stray second scar: cover it with the cheek beside it
      g.save(); g.beginPath(); g.ellipse(450, 432, 22, 34, 0, 0, 7); g.clip(); g.drawImage(img, 390, 398, 44, 68, 428, 398, 44, 68); g.restore();
    }
    const d = g.getImageData(0, 0, w, h), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const [r, gr, b] = [p[i], p[i + 1], p[i + 2]], span = r - b;
      if (r < 130 || r < gr || gr < b || span < 18) continue;
      const hue = (60 * (gr - b)) / span, sat = span / r;
      if (hue < 12 || hue > (/^(turn|stance)/.test(name) ? 36 : 50) || sat > 0.52) continue; // whole figures have pale gold near the skin's hue
      const k = Math.min(1, (sat - 0.07) / 0.12, (hue - 12) / 4 + 0.3); // fade in, so edges and white wraps stay clean
      p[i] *= 1 - skin[0] * k; p[i + 1] *= 1 - skin[1] * k; p[i + 2] *= 1 - skin[2] * k;
    }
    g.putImageData(d, 0, 0);
    if (extra) g.drawImage(await load(`data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${extra}</svg>`)}`), 0, 0);
    return c.toDataURL();
  }, { src: `data:image/png;base64,${fs.readFileSync(path.join(from, file)).toString('base64')}`, extra: extras[name], name, hero, skin });
  fs.writeFileSync(path.join(to, file), Buffer.from(png.split(',')[1], 'base64'));
}
await browser.close();
