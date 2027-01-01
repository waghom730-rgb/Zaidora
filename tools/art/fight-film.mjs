// Films Kai's drawn moves in a real fight, picture by picture, and tells which drawings were on show.
//   BROWSER_GPU=1 node tools/art/fight-film.mjs <folder> [names, or style-name]      then: tools/art/film.py <folder> <out>
import fs from 'node:fs';
import path from 'node:path';
import { installHooks, launchBrowser, openGame, place, setCpu, startScene, startServer, Suite, wait, waitForFight } from '../../tests/browser/harness.mjs';
const [dir, ...only] = process.argv.slice(2);
const move = (id) => ({ start: id, frames: 70 });
const LIST = {
  karate: {
    guard: { frames: 110, down: 'Space', foe: 'kaFront' }, parry: { frames: 60, parry: true }, crouch: { frames: 60, down: 'KeyS' }, jump: { frames: 75, tap: ['KeyW'], high: true },
    flip: { frames: 75, tap: ['KeyD', 'KeyW'], high: true }, dash: { frames: 60, tap: ['KeyD', 'ShiftLeft'], far: true }, backdash: { frames: 60, tap: ['KeyA', 'ShiftLeft'] },
    hitHigh: { frames: 60, foe: 'kaLead' }, hitBody: { frames: 60, foe: 'kaFront' }, hitHeavy: { frames: 70, foe: 'caArmada' },
  },
  capoeira: { ginga: { frames: 136 }, ...Object.fromEntries(['caSlap', 'caCrescent', 'caArmada', 'caCompass', 'caSweep', 'caWhirl', 'caLongTurn'].map((m) => [m, move(m)])) },
};
const shared = { fall: { frames: 170, foe: 'kaRound', fall: true }, staggered: { frames: 60, set: 'parried', stun: 34 }, launched: { frames: 150, set: 'launched', up: true, high: true }, victory: { frames: 90, set: 'victory' }, lose: { frames: 90, set: 'lose' },
  run: { frames: 100, down: 'KeyD', dash: true, far: true }, throw: { frames: 90, tap: ['KeyF'], near: true }, thrown: { frames: 150, foeSet: 'throw', near: true } };
Object.assign(LIST.capoeira, { walk: { frames: 110, down: 'KeyD', far: true }, guard: { frames: 110, down: 'Space', foe: 'kaFront' }, dash: { frames: 60, tap: ['KeyD', 'ShiftLeft'], far: true }, hitHigh: { frames: 60, foe: 'kaLead' }, jump: { frames: 75, tap: ['KeyW'], high: true } });
LIST.kalaripayattu = { breath: { frames: 160 }, walk: LIST.capoeira.walk, guard: LIST.capoeira.guard, dash: LIST.capoeira.dash, ...Object.fromEntries(['klPalm', 'klDouble', 'klHigh', 'klLunge', 'klLeap', 'klSerpent', 'klStrike', 'klRise'].map((m) => [m, move(m)])) };
for (const [name, i, frames] of [['pulse', 0, 70], ['iron', 1, 60], ['heal', 2, 100], ['wave', 3, 100]]) shared[name] = { ability: i, frames, high: i === 0, close: i === 0 };
Object.assign(shared, { intro: { frames: 110, set: 'intro' }, switch: { frames: 50, set: 'switch' }, throwBreak: { frames: 50, set: 'throwBreak', stun: 18 },
  coiledDragon: move('coiledDragon'), monsoonWheel: { ...move('monsoonWheel'), high: true }, ultimate: { frames: 230, tap: ['KeyR'], near: true, wide: true } });
for (const [style, list] of [['karate', shared], ['capoeira', shared], ['kalaripayattu', shared]]) LIST[style] = { ...LIST[style], ...list };
const server = await startServer(), browser = await launchBrowser(), t = new Suite('film');
try {
  const page = await openGame(browser, `${server.url.replace(/\/$/, '')}/?newart=1`, t);
  // The ultimate opens late in the story; here it is ready.
  await page.evaluate(async () => { window.zaikora.profile.save.story.step = 'done'; (await import('/src/entities/fighterDefs.ts')).STORY_KAI.ultimate = 'infernoDragon'; });
  await startScene(page, 'FightScene', { road: 'japan' });
  await waitForFight(page);
  await installHooks(page);
  await setCpu(page, 'idle');
  await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    window.film = null;
    s.road.trial.piece.use([]); // the master keeps their signature attack to themselves
    window.game.events.on('postrender', () => {
      const f = window.film;
      if (!f || f.pics.length >= f.frames) return;
      const c = Object.assign(document.createElement('canvas'), { width: 640, height: 420 }), k = window.game.canvas.width / 1280;
      c.getContext('2d').drawImage(window.game.canvas, ...(f.wide ? [100, 0, 1080, 709] : f.high ? [160, 85, 960, 630] : [320, 270, 640, 420]).map((v) => v * k), 0, 0, 640, 420);
      f.pics.push(c);
      f.names.push(s.r1.drawing?.visible ? s.r1.drawing.frame.name : `JOINTED ${s.p1.state}`);
    });
  });
  for (const [style, list] of Object.entries(LIST)) for (const [name, a] of Object.entries(list)) {
    if (only.length && !only.includes(name) && !only.includes(`${style}-${name}`)) continue;
    await place(page, a.near ? 600 : a.far ? 380 : a.foe || a.start ? 570 : 520, a.near ? 665 : a.close ? 620 : a.far ? 900 : a.foe || a.start ? 690 : 800, 100, 100);
    await page.evaluate(async (style) => { const { STYLES } = await import('/src/combat/styles.ts'); const s = window.game.scene.getScene('FightScene'); s.p1.style = STYLES[style]; s.p2.hp = 100; }, style);
    await wait(page, 400);
    if (a.down) await page.keyboard.down(a.down);
    if (a.dash) await page.keyboard.press('ShiftLeft', { delay: 60 });
    await page.evaluate(async ([a]) => {
      const { MOVES } = await import('/src/combat/moves.ts');
      const s = window.game.scene.getScene('FightScene');
      window.film = { pics: [], names: [], frames: a.frames, high: a.high, wide: a.wide };
      if (a.start) s.p1.startMove(MOVES[a.start], false);
      if (a.ability !== undefined) { const { KITS } = await import('/src/combat/abilities.ts'); s.p1.startMove(KITS.kai[a.ability].move, false); }
      if (a.foe && !a.fall) setTimeout(() => s.p2.startMove(MOVES[a.foe], false), 200);
      if (a.foeSet) setTimeout(() => s.p2.setState(a.foeSet), 200);
      if (a.fall) setTimeout(() => { s.p2.startMove(MOVES[a.foe], false); }, 200);
      if (a.set) setTimeout(() => { s.p1.setState(a.set); if (a.stun) s.p1.stun = a.stun; if (a.up) { s.p1.grounded = false; s.p1.vy = -13; s.p1.vx = -3; } }, 150);
      if (a.parry) setTimeout(() => s.p1.setState('parry'), 150);
    }, [a]);
    if (a.tap) { for (const k of a.tap) { await page.keyboard.down(k); await wait(page, 45); } for (const k of a.tap) await page.keyboard.up(k); }
    await page.waitForFunction(() => window.film.pics.length >= window.film.frames, null, { timeout: 20000 });
    if (a.down) await page.keyboard.up(a.down);
    const { pics, names } = await page.evaluate(() => ({ pics: window.film.pics.map((c) => c.toDataURL('image/jpeg', 0.92)), names: window.film.names }));
    const to = path.join(dir, `${style}-${name}`);
    fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true });
    pics.forEach((p, i) => fs.writeFileSync(path.join(to, `${String(i).padStart(3, '0')}.jpg`), Buffer.from(p.split(',')[1], 'base64')));
    fs.writeFileSync(path.join(to, 'names.json'), JSON.stringify(names));
    console.log(`${style} ${name}: ${[...new Set(names)].map((n) => n.replace('kai_', '')).join(' ')}`);
  }
} finally { await browser.close(); await server.close(); }
if (t.pageErrors.length) console.log('page errors:', t.pageErrors.join(' | '));
process.exit(0);
