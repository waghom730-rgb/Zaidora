// Every step of a hero's moves as the jointed figure draws them, for before/after sheets (see move-sheet.py).
//   node tools/art/move-frames.mjs <folder> <hero> <style> <move|idle>...
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';

const [folder, hero, style, ...moves] = process.argv.slice(2);
const out = path.resolve(folder);
const { url, close } = await startServer();
const browser = await launchBrowser();
const page = await openGame(browser, url, new Suite('art'));
const shots = await page.evaluate(async ({ hero, style, moves }) => {
  const { HEROES } = await import('/src/entities/fighterDefs.ts');
  const { Fighter } = await import('/src/entities/Fighter.ts');
  const { FighterRig } = await import('/src/render/FighterRig.ts');
  const { paintCharacter } = await import('/src/render/CharacterArt.ts');
  const { MOVES } = await import('/src/combat/moves.ts');
  const { STYLES } = await import('/src/combat/styles.ts');
  const s = window.game.scene.getScenes(true)[0], def = HEROES[hero], W = 620, H = 560, FLOOR = 480, all = [];
  paintCharacter(s, def);
  for (const name of moves) {
    const f = new Fighter(def, 0, 1);
    f.y = 0;
    f.style = STYLES[style];
    const rig = new FighterRig(s, f, { scale: 2 });
    f.state = 'idle';
    rig.snap();
    const m = MOVES[name], steps = m ? m.startup + m.active + m.recovery : 128;
    for (let k = 0; k < 128; k++) rig.tick();
    if (m) { f.state = 'attack'; f.move = m; f.moveSerial++; }
    for (let t = 0; t < steps; t++) {
      if (m) f.moveFrame = t;
      rig.tick();
      if (!m && t % 2) continue;
      rig.draw();
      const rt = s.make.renderTexture({ width: W, height: H }, false);
      for (const g of [rig.backG, rig.root, rig.frontG]) rt.draw(g, W / 2 + g.x - f.x, FLOOR + g.y);
      all.push([`${name}_${String(t).padStart(3, '0')}`, await new Promise((ok) => rt.snapshot((i) => ok(i.src)))]);
      rt.destroy();
    }
    rig.destroy();
  }
  return all;
}, { hero, style, moves });
await browser.close();
await close();
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const [name, src] of shots) fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(src.split(',')[1], 'base64'));
console.log(`${shots.length} pictures in ${out}`);
process.exit(0);
