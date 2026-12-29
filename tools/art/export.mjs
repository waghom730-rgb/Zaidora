// Photographs a hero exactly as the game draws them, on a transparent background, at the size sprites are specified for
// (372 px standing), and lists every animation there is. These are references for whoever draws the real art: the pose, the
// timing and the floor line each drawing has to match. They are NOT finished art.
//   node tools/art/export.mjs [kai|mira|ren] [folder]
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, openGame, startServer, Suite } from '../../tests/browser/harness.mjs';

const hero = process.argv[2] ?? 'kai';
const out = path.resolve(process.argv[3] ?? `art/reference/${hero}`);
/** Twice the size used in fights. */
const SCALE = 2;
const CELL = { w: 620, h: 560, floor: 470 };

const { url, close } = await startServer();
const browser = await launchBrowser();
const suite = new Suite('art');
const page = await openGame(browser, url, suite);
await page.setViewportSize({ width: 1280, height: 720 });

const result = await page.evaluate(async ({ hero, SCALE, CELL }) => {
  const { HEROES } = await import('/src/entities/fighterDefs.ts');
  const { Fighter } = await import('/src/entities/Fighter.ts');
  const { FighterRig } = await import('/src/render/FighterRig.ts');
  const { paintCharacter, headKey, partKey, EXPRESSIONS } = await import('/src/render/CharacterArt.ts');
  const { MOVES } = await import('/src/combat/moves.ts');
  const { STYLES } = await import('/src/combat/styles.ts');
  const { KITS, ABILITIES } = await import('/src/combat/abilities.ts');
  const { getAnimSet, clipLength } = await import('/src/render/animations.ts');
  const { getStyleAnimSet } = await import('/src/render/styleAnims.ts');
  const s = window.game.scene.getScenes(true)[0];
  const def = HEROES[hero];
  paintCharacter(s, def);

  const shots = [];
  const camera = (o) => {
    const rt = s.make.renderTexture({ width: CELL.w, height: CELL.h }, false);
    // Hair and cloth are drawn separately, behind and in front of the body.
    for (const g of [o.backG, o.root, o.frontG]) rt.draw(g, CELL.w / 2 + g.x, CELL.floor + g.y);
    return rt;
  };
  const snap = (rt) => new Promise((ok) => rt.snapshot((img) => { ok(img.src); rt.destroy(); }));

  /** One pose: a state held for `n` steps, or a move up to frame `n`. */
  async function pose(name, { state, move, n = 0, style = def.styles[0], set = {} }) {
    const f = new Fighter(def, 0, 1);
    f.y = 0;
    f.style = STYLES[style];
    const rig = new FighterRig(s, f, { scale: SCALE });
    f.state = 'idle';
    rig.snap();
    for (let i = 0; i < 30; i++) rig.tick();
    Object.assign(f, set);
    if (move) {
      f.state = 'attack';
      f.move = typeof move === 'string' ? MOVES[move] : move;
      f.moveSerial++;
      for (f.moveFrame = 0; f.moveFrame < n; f.moveFrame++) rig.tick();
      rig.tick();
    } else {
      f.state = state;
      for (f.stateTime = 0; f.stateTime < n; f.stateTime++) rig.tick();
    }
    rig.draw();
    rig.root.setPosition(0, rig.root.y);
    shots.push([name, await snap(camera(rig))]);
    rig.destroy();
  }

  const bySide = [['01-idle', { state: 'idle', n: 10 }], ['02-walk', { state: 'walk', n: 6 }], ['03-run', { state: 'run', n: 6 }], ['04-jump', { state: 'air', n: 14, set: { grounded: false } }], ['05-land', { state: 'land', n: 3 }], ['06-dash', { state: 'dash', n: 5 }], ['07-backstep', { state: 'backdash', n: 6 }], ['08-crouch', { state: 'crouch', n: 14 }],
    ['09-guard', { state: 'block', n: 12 }], ['10-block-impact', { state: 'blockstun', n: 3 }], ['11-parry', { state: 'parry', n: 6 }], ['12-hit-high', { state: 'hitstun', n: 4, set: { lastHitHigh: true } }], ['13-hit-body', { state: 'hitstun', n: 4, set: { lastHitHigh: false } }], ['14-hit-heavy', { state: 'hitstun', n: 8, set: { lastHitHeavy: true } }], ['15-down', { state: 'down', n: 10 }], ['16-victory', { state: 'victory', n: 50 }]];
  for (const [name, o] of bySide) await pose(`move-${name}`, o);
  for (const style of def.styles) {
    const m = STYLES[style].moves ?? {};
    for (const [button, id] of Object.entries(m)) {
      const move = MOVES[id];
      if (move) await pose(`${style}-${button}-${id}`, { move: id, n: move.startup, style });
    }
  }
  for (const [i, a] of KITS[hero].entries()) await pose(`ability-${i + 1}-${a.id}`, { move: a.move ?? MOVES[a.id] ?? a, n: (a.move ?? MOVES[a.id] ?? a).startup });
  for (const e of EXPRESSIONS) shots.push([`face-${e}`, s.textures.get(headKey(hero, e)).getSourceImage().toDataURL()]);
  for (const part of ['torso', 'upper', 'fore', 'thigh', 'shin']) shots.push([`part-${part}`, s.textures.get(partKey(hero, part)).getSourceImage().toDataURL()]);

  // Every clip, with its length at 60 steps a second.
  const clips = [];
  const list = (from, A) => {
    for (const [name, c] of Object.entries(A)) if (c?.keys) clips.push({ set: from, name, steps: clipLength(c), poses: c.keys.length, loops: c.loopFrom !== undefined });
  };
  list('shared', getAnimSet(hero));
  for (const st of def.styles) list(st, getStyleAnimSet(st));
  const used = new Set(def.styles.flatMap((st) => Object.values(STYLES[st].moves ?? {})));
  const moves = [...used].filter((id) => MOVES[id]).map((id) => { const m = MOVES[id]; return { id, name: m.name, startup: m.startup, active: m.active, recovery: m.recovery }; });
  const same = Object.keys(getAnimSet(hero)).filter((k) => getAnimSet(hero)[k]?.keys && JSON.stringify(getAnimSet(hero)[k]) === JSON.stringify(getAnimSet('kaen')[k]));
  return { shots, clips, moves, same, abilities: KITS[hero].map((a) => a.id), textures: Object.fromEntries(['torso', 'upper', 'fore', 'thigh', 'shin'].map((p) => { const i = s.textures.get(partKey(hero, p)).getSourceImage(); return [p, [i.width, i.height]]; })) };
}, { hero, SCALE, CELL }).catch((e) => ({ error: e.message }));

/** One labelled sheet of everything, to look at. */
if (result.shots) {
  const cell = ([n, src]) => `<figure><img src="${src}"><figcaption>${n}</figcaption></figure>`;
  const group = (title, test) => `<h2>${title}</h2><div>${result.shots.filter(([n]) => test(n)).map(cell).join('')}</div>`;
  const sheet = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
  await sheet.setContent(`<style>body{margin:24px;background:#8d94a3;font:14px sans-serif;color:#14121c}h2{margin:18px 0 6px}div{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}figure{margin:0;background:#a3a9b6}img{width:100%;height:190px;object-fit:contain}figcaption{padding:3px 6px;font-size:12px}</style>
    <h1>${hero.toUpperCase()}: how the game draws them today (reference, not final art)</h1>
    ${group('Movement, defence, damage', (n) => n.startsWith('move-'))}${group('Attacks on their first active frame', (n) => /^(karate|capoeira|kalaripayattu|ability)-/.test(n))}${group('Faces and body parts', (n) => /^(face|part)-/.test(n))}`);
  await sheet.waitForTimeout(300);
  fs.mkdirSync(out, { recursive: true });
  await sheet.screenshot({ path: path.join(out, 'overview.png'), fullPage: true });
}
await browser.close();
await close();
if (result.error || suite.pageErrors.length) {
  console.error(result.error ?? suite.pageErrors.join('\n'));
  process.exit(1);
}
fs.mkdirSync(out, { recursive: true });
for (const [name, data] of result.shots) fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data.split(',')[1], 'base64'));
const { shots, ...facts } = result;
fs.writeFileSync(path.join(out, 'facts.json'), JSON.stringify({ hero, standing: 186 * SCALE, cell: CELL, files: shots.map(([n]) => n), ...facts }, null, 1));
console.log(`${shots.length} pictures, ${facts.clips.length} clips in ${out}`);
process.exit(0);
