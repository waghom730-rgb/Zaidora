// Guides for the drawings Kai shares between his three arts: thrown into the air, falling, lying, getting up, staggered, winning, losing.
//   node tools/art/shared-poses.mjs <folder>
// `turned`: the game turns this drawing itself, so it is drawn upright.
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';
export const POSES = {
  launched_01: ['launched', 2, true], launched_02: ['launched', 12, true],
  knockdown_01: ['knockdown', 6, true], knockdown_02: ['knockdown', 14, true],
  down_01: ['down', 1], down_02: ['down', 12],
  getup_01: ['getup', 7], getup_02: ['getup', 12],
  parried_01: ['parried', 3], parried_02: ['parried', 14],
  victory_01: ['victory', 12], victory_02: ['victory', 30], victory_03: ['victory', 60], lose_01: ['lose', 60],
};
const out = path.resolve(process.argv[2]);
const { url, close } = await startServer(), browser = await launchBrowser();
const page = await openGame(browser, url, new Suite('art'));
const shots = await page.evaluate(async (POSES) => {
  const [{ HEROES }, { Fighter }, { FighterRig }, { paintCharacter }, { STYLES }, { SPRITE_CELL: C }] = await Promise.all(['entities/fighterDefs', 'entities/Fighter', 'render/FighterRig', 'render/CharacterArt', 'combat/styles', 'render/pilotSprites'].map((m) => import(`/src/${m}.ts`)));
  const s = window.game.scene.getScenes(true)[0], all = [];
  paintCharacter(s, HEROES.kai);
  for (const [name, [state, at, turned]] of Object.entries(POSES)) {
    const f = new Fighter(HEROES.kai, 0, 1); f.y = 0; f.style = STYLES.karate;
    const rig = new FighterRig(s, f, { scale: 2 });
    f.state = 'idle'; rig.snap();
    for (let k = 0; k < 20; k++) rig.tick();
    if (state === 'launched' || state === 'knockdown') f.grounded = false;
    if (state === 'getup') { f.state = 'down'; for (f.stateTime = 0; f.stateTime < 20; f.stateTime++) rig.tick(); }
    f.state = state;
    for (f.stateTime = 0; f.stateTime <= at; f.stateTime++) rig.tick();
    const p = rig.drive.pose, about = { rootRot: Math.round(p.rootRot), lift: p.lift, hip: rig.hipLocal };
    if (turned) { p.rootRot = 0; rig.apply(); }
    rig.draw();
    const rt = s.make.renderTexture({ width: C.w, height: C.h }, false);
    for (const g of [rig.backG, rig.root, rig.frontG]) rt.draw(g, C.w / 2 + g.x - f.x, C.floor + g.y);
    all.push([name, await new Promise((ok) => rt.snapshot((i) => ok(i.src))), about]);
    rt.destroy(); rig.destroy();
  }
  return all;
}, POSES);
await browser.close(); await close();
fs.mkdirSync(out, { recursive: true });
for (const [name, src, about] of shots) { fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(src.split(',')[1], 'base64')); console.log(name, JSON.stringify(about)); }
process.exit(0);
