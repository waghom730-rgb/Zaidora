// Exports every background and story slide (1280 x 720) and every character's standing pose, as the game paints them now: the guides the
// new art is drawn over, so floors, landmarks, costumes and builds stay the same.   node tools/art/export-world.mjs <folder>
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';

const out = path.resolve(process.argv[2]);
const { url, close } = await startServer();
const browser = await launchBrowser();
const page = await openGame(browser, url, new Suite('art'));
const res = await page.evaluate(async () => {
  const A = await import('/src/arena/Arena.ts');
  const { ARENAS } = await import('/src/arena/arenas.ts');
  const { PLACES } = await import('/src/road/places.ts');
  const R = await import('/src/road/index.ts');
  const { PEOPLE } = await import('/src/road/people.ts');
  const { SIDE_FOES } = await import('/src/road/sideFoes.ts');
  const D = await import('/src/entities/fighterDefs.ts');
  const { Fighter } = await import('/src/entities/Fighter.ts');
  const { FighterRig } = await import('/src/render/FighterRig.ts');
  const { paintCharacter } = await import('/src/render/CharacterArt.ts');
  const s = window.game.scene.getScenes(true)[0];
  const places = [], people = [];
  for (const id of [...Object.keys(ARENAS), ...Object.keys(PLACES).map((p) => `road:${p}`)]) {
    A.createArenaTexture(s, id);
    const c = document.createElement('canvas');
    c.width = 1280; c.height = 720;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(s.textures.get(A.arenaKey(id)).getSourceImage(), 0, 0, 1280, 720);
    const def = ARENAS[id] ?? PLACES[id.slice(5)];
    places.push([id.replace(':', '_'), c.toDataURL('image/png'), { id, name: def.name, place: def.place }]);
    if (id.startsWith('road:')) s.textures.remove(A.arenaKey(id));
  }
  const panels = [];
  const { panelTexture } = await import('/src/story/panels.ts');
  for (const id of ['seals', 'crack', 'order', 'chamber', 'road', 'north', 'river', 'lighthouse', 'camp']) {
    const c = document.createElement('canvas');
    c.width = 1280; c.height = 720;
    c.getContext('2d').drawImage(s.textures.get(panelTexture(s, id)).getSourceImage(), 0, 0, 1280, 720);
    panels.push([id, c.toDataURL('image/png'), {}]);
  }
  const cast = [['kaen', D.KAEN], ['yoru', D.YORU], ['masterKarate', D.MASTER_KARATE], ['devran', D.INSTRUCTOR], ['stranger', D.STRANGER]];
  for (const f of [...R.FOES.values(), ...R.TALE_FOES.values(), ...SIDE_FOES]) cast.push([`foe_${f.id}`, R.foeDef(f), f]);
  for (const p of PEOPLE) cast.push([`person_${p.id}`, R.personDef(p), p]);
  for (const [name, def, src] of cast) {
    if (people.some(([n]) => n === name)) continue;
    paintCharacter(s, def);
    const f = new Fighter(def, 0, 1);
    f.y = 0;
    const rig = new FighterRig(s, f, { scale: 2 });
    if (src?.posture) rig.setPosture(src.posture);
    rig.snap();
    for (let i = 0; i < 40; i++) rig.tick();
    rig.draw();
    const rt = s.make.renderTexture({ width: 620, height: 560 }, false);
    for (const g of [rig.backG, rig.root, rig.frontG]) rt.draw(g, 310 + g.x - f.x, 470 + g.y);
    people.push([name, await new Promise((ok) => rt.snapshot((i) => ok(i.src))), { name: def.name, style: def.style, body: src?.body ?? def.id, extras: src?.extras ?? null }]);
    rt.destroy();
    rig.destroy();
  }
  return { places, people, panels };
}).catch((e) => ({ error: e.stack }));
await browser.close();
await close();
if (res.error) { console.error(res.error); process.exit(1); }
for (const kind of ['places', 'people', 'panels']) {
  fs.mkdirSync(path.join(out, kind), { recursive: true });
  for (const [name, src] of res[kind]) fs.writeFileSync(path.join(out, kind, `${name}.png`), Buffer.from(src.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(out, `${kind}.json`), JSON.stringify(Object.fromEntries(res[kind].map(([n, , d]) => [n, d])), null, 1));
}
console.log(`${res.places.length} backgrounds, ${res.people.length} characters`);
process.exit(0);
