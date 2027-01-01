// Guides for Kai's second batch: running and throwing (shared), and what Capoeira does its own way (walk, guard, dash).
//   node tools/art/state-poses.mjs <folder>      writes <folder>/<style>/<clip>_<nn>.png      [style]: only that one
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';
const CYCLE = (n, style, state) => Array.from({ length: n }, (_, i) => [style, `${state}_0${i + 1}`, state, 0, { part: i / n }]);
const POSES = [
  ['shared', 'throw_01', 'throw', 6], ['shared', 'throw_02', 'throw', 16],
  ['shared', 'throwHold_01', 'throw', 9, { holding: true }], ['shared', 'throwHold_02', 'throw', 20, { holding: true }],
  ['shared', 'thrown_01', 'thrown', 10], ['shared', 'thrown_02', 'thrown', 18, { upright: true }],
  ['shared', 'skid_01', 'land', 5, { vx: 3 }],
  ...CYCLE(8, 'shared', 'run'), ...CYCLE(8, 'capoeira', 'walk'),
  ['capoeira', 'block_01', 'block', 20], ['capoeira', 'dash_01', 'dash', 1], ['capoeira', 'dash_02', 'dash', 6], ['capoeira', 'dash_03', 'dash', 13],
  ['kalaripayattu', 'idle_01', 'idle', 0], ...CYCLE(8, 'kalaripayattu', 'walk'), ['kalaripayattu', 'block_01', 'block', 20],
  ['kalaripayattu', 'dash_01', 'dash', 1], ['kalaripayattu', 'dash_02', 'dash', 7], ['kalaripayattu', 'dash_03', 'dash', 14],
  ...Object.entries({ klPalm: [3, 6, 13], klDouble: [3, 7, 15], klHigh: [4, 7, 9, 17], klLunge: [6, 11, 13, 22, 31], klLeap: [7, 13, 16, 25, 34], klSerpent: [6, 10, 12, 19, 28, 37], klRise: [5, 8, 17, 27] })
    .flatMap(([move, steps]) => steps.map((at, i) => ['kalaripayattu', `${move}_0${i + 1}`, 'attack', at, { move }])),
  // Abilities, changing art and the greeting before a fight (third batch).
  ['shared', 'pulse_01', 'attack', 4, { ability: 0 }], ['shared', 'pulse_02', 'attack', 11, { ability: 0, upright: true }],
  ['shared', 'iron_01', 'attack', 9, { ability: 1 }], ['shared', 'iron_02', 'attack', 18, { ability: 1 }],
  ['shared', 'heal_01', 'attack', 24, { ability: 2 }], ['shared', 'heal_02', 'attack', 36, { ability: 2 }],
  ['shared', 'wave_01', 'attack', 22, { ability: 3 }], ['shared', 'wave_02', 'attack', 30, { ability: 3 }],
  ['shared', 'coil_01', 'attack', 15, { move: 'coiledDragon' }], ['shared', 'wheel_01', 'attack', 10, { move: 'monsoonWheel' }], ['shared', 'wheel_02', 'attack', 15, { move: 'monsoonWheel' }],
  ['shared', 'switch_01', 'switch', 3],
  ['shared', 'intro_01', 'intro', 12], ['shared', 'intro_02', 'intro', 34], ['shared', 'intro_03', 'intro', 60],
].filter(([style]) => !process.argv[3] || style === process.argv[3]);
const out = path.resolve(process.argv[2]);
const { url, close } = await startServer(), browser = await launchBrowser();
const page = await openGame(browser, url, new Suite('art'));
const shots = await page.evaluate(async (POSES) => {
  const [{ HEROES }, { Fighter }, { FighterRig }, { paintCharacter }, { STYLES }, { SPRITE_CELL: C }, { getStyleAnimSet }, { MOVES }, { KITS }] = await Promise.all(['entities/fighterDefs', 'entities/Fighter', 'render/FighterRig', 'render/CharacterArt', 'combat/styles', 'render/pilotSprites', 'render/styleAnims', 'combat/moves', 'combat/abilities'].map((m) => import(`/src/${m}.ts`)));
  const s = window.game.scene.getScenes(true)[0], all = [];
  paintCharacter(s, HEROES.kai);
  for (const [style, name, state, at, o = {}] of POSES) {
    const f = new Fighter(HEROES.kai, 0, 1), arts = style === 'shared' ? 'karate' : style; f.y = 0; f.style = STYLES[arts];
    const rig = new FighterRig(s, f, { scale: 2 });
    f.state = 'idle'; rig.snap();
    for (let k = 0; k < 20; k++) rig.tick();
    f.state = state;
    if (o.holding) f.holding = true;
    if (o.vx) f.vx = o.vx;
    if (o.move || o.ability !== undefined) {
      f.move = o.move ? MOVES[o.move] : KITS.kai[o.ability].move; f.moveSerial++;
      for (f.moveFrame = 0; f.moveFrame < at; f.moveFrame++) rig.tick();
      rig.tick();
    } else if (o.part !== undefined) {
      // Three whole strides, then on to this part of the next one.
      const A = getStyleAnimSet(arts), far = (state === 'run' ? A.runStride : A.stride) * (3 + o.part), steps = Math.round(far / (state === 'run' ? 7 : 3));
      f.vx = far / steps;
      for (let k = 0; k < steps; k++) { f.x += far / steps; f.stateTime = k; rig.tick(); }
    } else for (f.stateTime = 0; f.stateTime <= at; f.stateTime++) rig.tick();
    const p = rig.drive.pose, about = { rootRot: Math.round(p.rootRot), lift: Math.round(p.lift), clip: rig.drive.clip };
    if (o.upright) { p.rootRot = 0; rig.apply(); }
    rig.draw();
    const rt = s.make.renderTexture({ width: C.w, height: C.h }, false);
    for (const g of [rig.backG, rig.root, rig.frontG]) rt.draw(g, C.w / 2 + g.x - f.x, C.floor + g.y);
    all.push([style, name, await new Promise((ok) => rt.snapshot((i) => ok(i.src))), about]);
    rt.destroy(); rig.destroy();
  }
  return all;
}, POSES);
await browser.close(); await close();
for (const [style, name, src, about] of shots) {
  fs.mkdirSync(path.join(out, style), { recursive: true });
  fs.writeFileSync(path.join(out, style, `${name}.png`), Buffer.from(src.split(',')[1], 'base64'));
  console.log(style, name, JSON.stringify(about));
}
process.exit(0);
