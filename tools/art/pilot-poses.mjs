// The exact in-game pose for every drawing in src/render/pilotSprites.ts: what each new drawing has to line up with.
//   node tools/art/pilot-poses.mjs <folder>
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';

const out = path.resolve(process.argv[2]);
const { url, close } = await startServer();
const browser = await launchBrowser();
const suite = new Suite('art');
const page = await openGame(browser, url, suite);
const result = await page.evaluate(async () => {
  const P = await import('/src/render/pilotSprites.ts');
  const pilot = { ...P.PILOT, standing: 372, cell: P.SPRITE_CELL, clips: [{ name: 'idle', holds: P.IDLE_HOLDS }, { name: 'walk', byDistance: true, drawings: P.WALK_DRAWINGS }, ...Object.entries(P.ATTACK_HOLDS).map(([name, h]) => ({ name, ...h }))] };
  const { HEROES } = await import('/src/entities/fighterDefs.ts');
  const { Fighter } = await import('/src/entities/Fighter.ts');
  const { FighterRig } = await import('/src/render/FighterRig.ts');
  const { paintCharacter } = await import('/src/render/CharacterArt.ts');
  const { MOVES } = await import('/src/combat/moves.ts');
  const { STYLES } = await import('/src/combat/styles.ts');
  const { getStyleAnimSet } = await import('/src/render/styleAnims.ts');
  const s = window.game.scene.getScenes(true)[0], def = HEROES[pilot.hero], anims = getStyleAnimSet(pilot.style), { cell } = pilot;
  paintCharacter(s, def);
  const shots = [], problems = [];
  async function shoot(name, i, pose) {
    const f = new Fighter(def, 0, 1);
    f.y = 0;
    f.style = STYLES[pilot.style];
    const rig = new FighterRig(s, f, { scale: pilot.standing / 186 });
    f.state = 'idle';
    rig.snap();
    pose(f, rig);
    rig.draw();
    const rt = s.make.renderTexture({ width: cell.w, height: cell.h }, false);
    for (const g of [rig.backG, rig.root, rig.frontG]) rt.draw(g, cell.w / 2 + g.x - f.x, cell.floor + g.y);
    const src = await new Promise((ok) => rt.snapshot((img) => ok(img.src)));
    rt.destroy();
    rig.destroy();
    shots.push([`${pilot.hero}_${pilot.style}_${name}_${String(i + 1).padStart(2, '0')}`, src]);
  }
  for (const [name, c] of Object.entries(P.STATE_CLIPS)) {
    let at = 0;
    for (const [i, hold] of c.holds.entries()) {
      const n = at + Math.min(10, Math.max(1, Math.floor(hold / 2)));
      await shoot(name, i, (f, rig) => {
        for (let k = 0; k < 30; k++) rig.tick();
        f.state = c.state;
        f.lastHitHeavy = name === 'hitHeavy';
        f.lastHitHigh = name === 'hitHigh';
        if (c.state === 'air') { f.grounded = false; f.jumpDir = name === 'flip' ? 1 : 0; }
        for (f.stateTime = 0; f.stateTime < n; f.stateTime++) rig.tick();
        // The game turns the drawing itself, so the somersault is drawn upright.
        if (name === 'flip') { rig.drive.pose.rootRot = 0; rig.apply(); }
      });
      at += hold;
    }
  }
  for (const c of pilot.clips) {
    if (c.name === 'idle') {
      const breath = anims.life.breath;
      if (c.holds.reduce((a, b) => a + b, 0) !== breath) problems.push(`idle holds must add up to one breath, ${breath} steps`);
      let at = breath;
      for (const [i, hold] of c.holds.entries()) {
        const n = at;
        await shoot('idle', i, (f, rig) => { for (let k = 0; k < n; k++) rig.tick(); });
        at += hold;
      }
    } else if (c.byDistance) {
      for (let i = 0; i < c.drawings; i++) {
        await shoot(c.name, i, (f, rig) => {
          f.state = 'walk';
          // Walk one whole stride first so the feet and cloth are in their rhythm, then stop at this drawing's distance.
          const goal = anims.stride * (1 + i / c.drawings), steps = 60;
          f.vx = goal / steps;
          for (let k = 0; k < steps; k++) { f.x += f.vx; rig.tick(); }
        });
      }
    } else {
      const m = MOVES[c.name];
      for (const phase of ['startup', 'active', 'recovery']) {
        const sum = c[phase].reduce((a, b) => a + b, 0);
        if (sum !== m[phase]) problems.push(`${c.name} ${phase}: holds add up to ${sum}, the move has ${m[phase]}`);
      }
      const holds = [...c.startup, ...c.active, ...c.recovery];
      let at = 0;
      for (const [i, hold] of holds.entries()) {
        // The drawing for the hit shows its first step; the others show the middle of their hold.
        const n = at === m.startup ? at : at + Math.floor(hold / 2);
        await shoot(c.name, i, (f, rig) => {
          for (let k = 0; k < 30; k++) rig.tick();
          f.state = 'attack';
          f.move = m;
          f.moveSerial++;
          for (f.moveFrame = 0; f.moveFrame < n; f.moveFrame++) rig.tick();
          rig.tick();
        });
        at += hold;
      }
    }
  }
  return { shots, problems };
}).catch((e) => ({ problems: [e.message] }));
await browser.close();
await close();
if (result.problems.length) { console.error(result.problems.join('\n')); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
for (const [name, src] of result.shots) fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(src.split(',')[1], 'base64'));
console.log(`${result.shots.length} poses in ${out}`);
process.exit(0);
