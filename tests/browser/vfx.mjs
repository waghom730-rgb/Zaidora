// The drawn energy effects in the real game: each shot charges, leaves the hand, flies, lands once and is gone; a guard, a
// parry and a clash look different; nothing is left behind and drawing stays cheap. SHOTS=<dir> saves screenshots.
import { Suite, installHooks, openGame, place, tap, wait, waitForFight } from './harness.mjs';

const fight = (page, body, arg) => page.evaluate(([b, a]) => new Function('s', 'arg', b)(window.game.scene.getScene('FightScene'), a), [body, arg]);
const until = (page, cond, ms = 6000) => page.waitForFunction((c) => new Function('s', `return ${c}`)(window.game.scene.getScene('FightScene')), cond, { timeout: ms, polling: 8 }).then(() => true, () => false);
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/vfx-${name}.png` }); };

async function open(page, data) {
  await page.evaluate((d) => window.game.scene.getScenes(true)[0].scene.start('FightScene', d), data);
  await waitForFight(page);
  await installHooks(page);
  // Every drawn effect asked for, and where it was put.
  await fight(page, `s.__fx = []; const p = s.fx.sprites; const was = p.play.bind(p);
    p.play = (id, x, y, o = {}) => { s.__fx.push({ id, x: Math.round(x), y: Math.round(y), dir: o.dir ?? 1, at: Math.round(s.p2.x), delay: o.delay ?? 0 }); was(id, x, y, o); };
    if (s.training) { s.training.dummy = 'cpu'; }`);
}
const reset = async (page, x1, x2) => { await place(page, x1, x2, 100, 100); await fight(page, 's.__fx = []; s.p1.cooldowns.fill(0);'); };
const seen = (page) => fight(page, 'return s.__fx;');
const ended = "s.__fx.length > 2 && !s.combat.projectiles.length && s.p1.state === 'idle' && s.p2.state === 'idle' && s.fx.sprites.busy === 0";

export async function run(browser, url) {
  const t = new Suite('vfx');
  const page = await openGame(browser, url, t);
  await page.evaluate(async () => {
    const P = await import('/shared/progression.js');
    const { profile } = window.zaikora;
    const s = P.newSave();
    const { level, rank } = P.ABILITY_UNLOCKS[3];
    s.level = level;
    for (const goals of P.MASTERY_GOALS.slice(0, rank)) for (const [k, v] of Object.entries(goals)) if (k !== 'routes') s.styles.mastery.karate[k] = Math.max(s.styles.mastery.karate[k], v);
    s.styles.routes = ['r3', 'r6', 'r8', 'r9', 'r10', 'r12', 'r13'];
    Object.assign(profile.save, s);
  });
  const missing = await page.evaluate(async () => { const { SHEETS, sheetKey } = await import('/src/effects/vfxSheets.ts'); return Object.entries(SHEETS).filter(([id, s]) => !window.game.textures.exists(sheetKey(id)) || window.game.textures.get(sheetKey(id)).frameTotal - 1 < s.frames).map(([id]) => id); });
  t.check('Every sheet is loaded and cut into its frames', missing.length === 0, missing.join());

  const SHOTS = { kai: ['v', 'wave-kai', 'blaze-kai', 'kai'], mira: ['z', 'moon-mira', 'bloom-mira', 'mira'], ren: ['x', 'disc-ren', 'gust-ren', 'ren'], kaen: ['l', 'pulse-kaen', 'blaze-kaen', 'kaen'] };
  for (const [who, [key, fly, burst, color]] of Object.entries(SHOTS)) {
    await open(page, who === 'kaen' ? { player: 'kaen', difficulty: 'normal' } : { player: 'kaen', training: true, lab: true, hero: who });
    for (const [x1, x2, dir] of [[380, 760, 1], [860, 480, -1]]) {
      await reset(page, x1, x2);
      await wait(page, 120);
      await fight(page, 's.__fx = []; s.__hits = [];');
      await tap(page, key);
      await until(page, 's.combat.projectiles.some((p) => p.alive && p.age > 9)');
      const flight = await fight(page, 'const v = [...s.projectileViews.values()][0]; return v && { key: v.body.texture.key, x: v.body.x - v.p.x, flip: Math.sign(v.body.scaleX), depth: v.body.visible };');
      await shot(page, `${who}-fly`);
      await until(page, 's.__hits.length > 0');
      await wait(page, 90);
      await shot(page, `${who}-hit`);
      const done = await until(page, ended, 8000);
      const fx = await seen(page);
      const hits = await fight(page, 'return s.__hits.length;');
      const bursts = fx.filter((f) => f.id === burst && !f.delay);
      const side = dir > 0 ? 'right' : 'left';
      t.check(`${who}, facing ${side}: gathers, launches, flies the right way round`, fx[0]?.id === `gather-${color}` && fx.some((f) => f.id === `launch-${color}` && f.dir === dir) && flight?.key === `vfx-${fly}` && flight.x === 0 && flight.flip === dir, JSON.stringify(flight));
      t.check('  one burst for each hit, on the opponent, then it falls apart and nothing is left', done && hits > 0 && bursts.length === hits && bursts.every((b) => Math.abs(b.x - b.at) < 90 && b.dir === (bursts.indexOf(b) ? b.dir : dir)) && fx.some((f) => f.id === fly), `${hits} hits, ${bursts.length} bursts`);
    }
    // Held off: the wall, and none of the shot's own burst.
    await reset(page, 380, 760);
    await fight(page, 's.__cpu = () => ({ ...s.__idle, block: true });');
    await wait(page, 500);
    await tap(page, key);
    await until(page, 's.__hits.length > 0');
    await wait(page, 60);
    await shot(page, `${who}-guard`);
    const fx = await seen(page);
    t.check('  held off by a guard it shows the wall and no burst', fx.some((f) => f.id === 'wall-guard' && f.dir === 1) && !fx.some((f) => f.id === burst), fx.map((f) => f.id).join());
    await until(page, ended, 8000);
  }

  // ---------------------------------------------------------------- a parry, a clash, an interrupted charge
  await open(page, { player: 'kaen', training: true, lab: true, hero: 'kai' });
  await reset(page, 380, 760);
  await fight(page, 's.__cpu = () => ({ ...s.__idle, block: s.combat.projectiles.some((p) => p.alive && !p.reflected && Math.abs(p.x - s.p2.x) < 118) });');
  await tap(page, 'v');
  const back = await until(page, 's.combat.projectiles.some((p) => p.reflected && p.age > 8)');
  t.check('A parried wave is thrown back, drawn the other way', back && (await fight(page, 'const v = [...s.projectileViews.values()][0]; return v.body.scaleX < 0 && s.__fx.some((f) => f.id === "launch-kai" && f.dir === -1);')));
  await shot(page, 'parry');
  await until(page, ended, 8000);

  await reset(page, 380, 860);
  await fight(page, `s.__cpu = () => s.__idle; const go = s.combat.spawnProjectile; s.combat.spawnProjectile = (f) => { const p = go.call(s.combat, f); s.combat.spawnProjectile = go;
    s.combat.projectiles.push(new p.constructor(s.p2, p.move, s.p2.x - 90, p.y, -p.vx, p.w, p.h)); return p; };`);
  await tap(page, 'v');
  await until(page, "s.__fx.some((f) => f.id === 'seam-gold')");
  await wait(page, 120);
  await shot(page, 'clash');
  const clash = await seen(page);
  t.check('Two waves meeting tear open one seam of light and hurt nobody', clash.filter((f) => f.id === 'seam-gold').length === 1 && !clash.some((f) => f.id === 'blaze-kai') && (await fight(page, 'return s.__hits.length;')) === 0);
  await until(page, ended, 8000);

  await reset(page, 560, 650);
  await fight(page, "s.__cpu = () => ({ ...s.__idle, punch: s.p1.move?.id === 'crimsonWave' && s.p1.moveFrame === 8 });");
  await tap(page, 'v');
  await until(page, "s.p1.state === 'hitstun'");
  await wait(page, 60);
  t.check('A charge that is interrupted goes out at once', await fight(page, "return s.fx.sprites.slots.every((x) => x.id !== 'gather-kai') && !s.__fx.some((f) => f.id === 'launch-kai');"));

  // ---------------------------------------------------------------- pause, reduced effects, cost
  await fight(page, 's.__cpu = () => s.__idle;');
  await until(page, "s.p1.state === 'idle'");
  await reset(page, 380, 760);
  await tap(page, 'v');
  await until(page, "s.__fx.some((f) => f.id === 'blaze-kai')");
  await fight(page, 's.setPaused(true);');
  const t0 = await fight(page, 'return s.fx.sprites.slots.map((x) => x.t).join();');
  await wait(page, 250);
  t.check('Everything holds still while the game is paused', t0 === (await fight(page, 'return s.fx.sprites.slots.map((x) => x.t).join();')));
  await fight(page, 's.setPaused(false);');
  await until(page, ended, 8000);

  await page.evaluate(async () => (await import('/src/systems/effectsSetting.ts')).setReducedEffects(true));
  await reset(page, 380, 760);
  await tap(page, 'v');
  await until(page, "s.__fx.some((f) => f.id === 'blaze-kai')");
  await wait(page, 30);
  const calm = await fight(page, "return { n: s.__fx.filter((f) => f.id === 'blaze-kai').length, first: Math.min(...s.fx.sprites.slots.filter((x) => x.id === 'blaze-kai').map((x) => Number(x.image.frame.name))) };");
  t.check('With reduced effects one burst, without its white flash', calm.n === 1 && calm.first >= 3, JSON.stringify(calm));
  await page.evaluate(async () => (await import('/src/systems/effectsSetting.ts')).setReducedEffects(false));
  await until(page, ended, 8000);

  const count = () => fight(page, 'let n = 0; const walk = (o) => { n++; (o.list ?? []).forEach(walk); }; s.children.list.forEach(walk); return n;');
  const before = await count();
  await fight(page, "s.__cost = []; const p = s.fx.sprites; const u = p.update.bind(p); p.update = (d) => { const a = performance.now(); u(d); s.__cost.push(performance.now() - a); };");
  for (let i = 0; i < 12; i++) {
    await fight(page, 's.p1.cooldowns.fill(0); s.energy.add(s.p1, 100); s.p2.hp = 100;');
    await fight(page, 's.fx.shotHit("crimsonWave", 700, 500, 1, false); s.fx.shotBlocked(600, 500, 1, true); s.fx.clash(500, 500);');
    await wait(page, 90);
  }
  await until(page, 's.fx.sprites.busy === 0');
  await wait(page, 600);
  const cost = await fight(page, 'const l = s.__cost; return l.reduce((a, b) => a + b, 0) / l.length;');
  t.check('Three dozen effects later nothing is left behind, for almost no time', (await count()) - before <= 2 && cost < 0.2, `${before} then ${await count()} objects, ${cost.toFixed(4)} ms a frame`);
  await page.close();
  return t;
}
