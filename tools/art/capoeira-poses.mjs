// Guides for Kai's hand-drawn Capoeira: the game's own pose at each step a drawing is made for (approved 2026-12-31).
//   node tools/art/capoeira-poses.mjs <folder>
// Always facing right: the game itself mirrors the drawing while his back is turned, and turns the Whirlwind's wheel.
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';

/** Move -> the steps that get a drawing. */
export const STEPS = {
  idle: [0, 7, 14, 21, 31],
  caSlap: [1, 3, 5, 10],
  caCrescent: [3, 9, 14],
  caArmada: [3, 9, 11, 14, 20, 26],
  caCompass: [5, 12, 14, 17, 23, 29],
  caSweep: [3, 8, 11, 18, 24],
  caWhirl: [4, 9, 16, 27],
  caLongTurn: [8, 13, 29],
};
const out = path.resolve(process.argv[2]);
const { url, close } = await startServer();
const browser = await launchBrowser();
const page = await openGame(browser, url, new Suite('art'));
const shots = await page.evaluate(async (STEPS) => {
  const { HEROES } = await import('/src/entities/fighterDefs.ts');
  const { Fighter } = await import('/src/entities/Fighter.ts');
  const { FighterRig } = await import('/src/render/FighterRig.ts');
  const { paintCharacter } = await import('/src/render/CharacterArt.ts');
  const { MOVES } = await import('/src/combat/moves.ts');
  const { STYLES } = await import('/src/combat/styles.ts');
  const { SPRITE_CELL: C } = await import('/src/render/pilotSprites.ts');
  const s = window.game.scene.getScenes(true)[0], def = HEROES.kai, all = [];
  paintCharacter(s, def);
  for (const [name, steps] of Object.entries(STEPS)) for (const [i, step] of steps.entries()) {
    const f = new Fighter(def, 0, 1);
    f.y = 0;
    f.style = STYLES.capoeira;
    const rig = new FighterRig(s, f, { scale: 2 });
    f.state = 'idle';
    rig.snap();
    const m = MOVES[name];
    for (let k = 0; k < (m ? 68 : 68 + step); k++) rig.tick();
    if (m) {
      f.state = 'attack'; f.move = m; f.moveSerial++;
      for (f.moveFrame = 0; f.moveFrame < step; f.moveFrame++) rig.tick();
      rig.tick();
    }
    if (name === 'caWhirl' && step === 16) { rig.drive.pose.rootRot = 0; rig.apply(); }
    rig.draw();
    const back = rig.root.scaleX < 0;
    const rt = s.make.renderTexture({ width: C.w, height: C.h }, false);
    for (const g of [rig.backG, rig.root, rig.frontG]) rt.draw(g, C.w / 2 + g.x - f.x, C.floor + g.y);
    const img = await new Promise((ok) => rt.snapshot(ok));
    const c = Object.assign(document.createElement('canvas'), { width: C.w, height: C.h }), x = c.getContext('2d');
    if (back) { x.translate(C.w, 0); x.scale(-1, 1); }
    x.drawImage(img, 0, 0);
    all.push([`${name}_${String(i + 1).padStart(2, '0')}`, c.toDataURL()]);
    rt.destroy(); rig.destroy();
  }
  return all;
}, STEPS);
await browser.close();
await close();
fs.mkdirSync(out, { recursive: true });
for (const [name, src] of shots) fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(src.split(',')[1], 'base64'));
console.log(`${shots.length} guides in ${out}`);
process.exit(0);
