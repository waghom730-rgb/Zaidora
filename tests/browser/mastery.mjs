// Mastery in the real Style Lab: goals on screen, a rank earned by playing, its new attack, the save and the profile page.
import { Suite, openGame, place, tap, wait, waitForFight } from './harness.mjs';

const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/mastery-${name}.png` });
};
const saved = (page) => page.evaluate(() => Object.values(localStorage).flatMap((v) => { try { return JSON.parse(v)?.styles?.mastery?.karate ?? []; } catch { return []; } })[0]);
const lab = async (page) => {
  await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('FightScene', { training: true, lab: true }));
  await wait(page, 400);
  await waitForFight(page);
  await wait(page, 300);
};
/** Presses keys as soon as the hit before lands; from number `quick` on, without waiting. `then` comes after that many hits. */
async function combo(page, keys, quick = 99, then = null) {
  await place(page, 600, 690, 100);
  await fight(page, "s.__log = []; if (!s.__hooked) { s.__hooked = true; const on = s.onHit.bind(s); s.onHit = (h) => { s.__log.push(h.move.id); on(h); }; }");
  for (let i = 0; i < keys.length; i++) {
    if (i && i < quick) await page.waitForFunction((n) => window.game.scene.getScene('FightScene').__log.length >= n, i, { timeout: 3000, polling: 4 }).catch(() => {});
    for (const k of keys[i]) await page.keyboard.down(k);
    await page.waitForTimeout(25);
    for (const k of keys[i]) await page.keyboard.up(k);
  }
  if (then) {
    await page.waitForFunction((n) => window.game.scene.getScene('FightScene').__log.length >= n, then.hits, { timeout: 3000, polling: 4 }).catch(() => {});
    await tap(page, then.key);
  }
  await wait(page, 700);
  return fight(page, 'return s.__log;');
}

export async function run(browser, url) {
  const t = new Suite('mastery');
  const page = await openGame(browser, url, t);
  await lab(page);
  const text = () => fight(page, 'return s.training.panel.mastery.text;');
  t.check('A new player sees the first goals and what they open', /INITIATE  ›  APPRENTICE[\s\S]*combos  0\/8[\s\S]*Parries  0\/2[\s\S]*Side kick: S \+ I/.test(await text()), (await text()).replaceAll('\n', ' | '));
  await shot(page, 'start');

  let log = await combo(page, [['s', 'i']]);
  t.check('Before the rank, S + I is the usual heavy kick', log.join() === 'kaRound', log.join());
  log = await combo(page, [['j'], ['j'], ['i']]);
  t.check('A three-hit combo counts', /combos  1\/8/.test(await text()), log.join());

  // The rest of the way: seven more combos and one parry are given, the last parry is really made.
  await fight(page, "s.earnMastery({ styles: { karate: { combos: 7, parries: 1 } } });");
  await place(page, 600, 690, 100);
  await fight(page, "s.__cpu = null; s.training.dummy = 'cpu'; const ai = s.ai; let n = 0; s.ai = { getInput: () => { const i = { ...Object.fromEntries(Object.keys(s.p1.held).map((k) => [k, false])) }; i.punch = n++ === 30; return i; }, reset() {}, readOf: () => 0 }; s.__ai = ai;");
  const parried = await page.waitForFunction(() => {
    const s = window.game.scene.getScene('FightScene');
    if (s.p2.state === 'attack' && s.p2.moveFrame === 1 && !s.__pressed) {
      s.__pressed = true;
      window.dispatchEvent(Object.defineProperty(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }), 'keyCode', { value: 32 }));
    }
    return s.p1.ranks.karate === 1;
  }, null, { timeout: 4000, polling: 4 }).then(() => true, () => false);
  await page.evaluate(() => window.dispatchEvent(Object.defineProperty(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }), 'keyCode', { value: 32 })));
  t.check('The second parry makes an Apprentice', parried);
  await wait(page, 350);
  await shot(page, 'rank-up');
  t.check('What it opened stays on screen for a while', /^NEW  Side kick: S \+ I\n/.test(await text()), await text());
  t.check('and it is saved at once', (await saved(page))?.parries === 2, JSON.stringify(await saved(page)));
  t.check('The next goals show', /APPRENTICE  ›  ADEPT/.test(await text()));

  await fight(page, "s.training.dummy = 'stand';");
  await wait(page, 1500);
  log = await combo(page, [['s', 'i']]);
  t.check('Now S + I is the side kick', log.join() === 'kaSide', log.join());

  // Everything open, for each style: the attack, the flow into it and the advanced special.
  await fight(page, "s.earnMastery({ routes: Array.from({ length: 13 }, (_, i) => 'r' + (i + 1)), styles: Object.fromEntries(['karate', 'capoeira', 'kalaripayattu'].map((id) => [id, { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 }])) });");
  for (const [key, id, route, special] of [['1', 'karate', 'kaLead,kaSide', 'kaBreaker'], ['2', 'capoeira', 'caSlap,caSweep', 'caLongTurn'], ['3', 'kalaripayattu', 'klPalm,klRise', 'klStrike']]) {
    await wait(page, 1200);
    if ((await fight(page, 'return s.p1.style.id;')) !== id) await tap(page, key, 1000);
    log = await combo(page, [['j'], ['s', 'i']]);
    t.check(`${id}: J flows into S + I`, log.join() === route, log.join());
    await wait(page, 1200);
    await fight(page, `s.__stop = false; const r = s.r1.tick.bind(s.r1); s.r1.tick = () => { r(); if (!s.__stop && s.p1.move && s.p1.moveFrame === s.p1.move.startup + 1) { s.__stop = true; s.setPaused(true); s.pauseLayer.setVisible(false); } };`);
    await place(page, 600, 690, 100);
    await page.keyboard.press('Shift');
    await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); s.__stop = true; });
    await wait(page, 900);
    await place(page, 600, 690, 100);
    await fight(page, 's.__stop = false;');
    await page.keyboard.down('s');
    await page.keyboard.press('i', { delay: 20 });
    await page.keyboard.up('s');
    await wait(page, 500);
    await shot(page, `${id}-attack`);
    await fight(page, 's.setPaused(false);');
    await wait(page, 1500);
    log = await combo(page, [['s', 'l']]);
    t.check(`${id}: S + L is the advanced special`, log.join() === special, log.join());
  }
  t.check('A Master has nothing left to open', /^MASTER\n/.test(await text()), await text());

  // ---------------------------------------------------------------- fusion: the challenge, the move, the save
  await wait(page, 1200);
  if ((await fight(page, 'return s.p1.style.id;')) !== 'karate') await tap(page, '1', 1000);
  t.check('Two Masters are shown the fusion challenge', /FUSION CHALLENGE\n5-hit combo: Karate and Kalaripayattu\n/.test(await text()), (await text()).replaceAll('\n', ' | '));
  await shot(page, 'fusion-challenge');
  log = await combo(page, [['k'], ['3'], ['l']], 2);
  t.check('Before it, switching into L is the usual special', log.join() === 'kaLunge,klSerpent', log.join());
  await fight(page, "s.earnMastery({ fusions: ['coiledDragon'] });");
  await wait(page, 350);
  t.check('Meeting the challenge opens Coiled Dragon', /^NEW  Coiled Dragon: K hits, switch KARATE ↔ KALARI, L\n/.test(await text()), await text());
  await shot(page, 'fusion-open');
  for (const [style, key, heavy] of [['karate', '3', 'kaLunge'], ['kalaripayattu', '1', 'klLunge']]) {
    await wait(page, 1500);
    if ((await fight(page, 'return s.p1.style.id;')) !== style) await tap(page, style === 'karate' ? '1' : '3', 1000);
    log = await combo(page, [['k'], [key], ['l']], 2);
    t.check(`K, ${key}, L from ${style} is Coiled Dragon`, log.join() === `${heavy},coiledDragon`, log.join());
  }
  for (const [name, frame] of [['coil', 9], ['strike', 15]]) {
    await wait(page, 1500);
    if ((await fight(page, 'return s.p1.style.id;')) !== 'karate') await tap(page, '1', 1000);
    await fight(page, `const r = s.r1.tick.bind(s.r1), was = s.r1.tick; s.r1.tick = () => { r(); if (s.p1.move?.id === 'coiledDragon' && s.p1.moveFrame >= ${frame}) { s.r1.tick = was; s.setPaused(true); s.pauseLayer.setVisible(false); } };`);
    await combo(page, [['k'], ['3'], ['l']], 2);
    // The freeze has to have happened, or the next keys land in the pause menu.
    await page.waitForFunction(() => window.game.scene.getScene('FightScene').paused, null, { timeout: 5000 });
    await shot(page, `fusion-${name}`);
    await fight(page, 's.setPaused(false);');
  }

  // The second one, and what follows it.
  await fight(page, "s.earnMastery({ fusions: ['monsoonWheel'] });");
  await wait(page, 350);
  t.check('The second challenge opens Monsoon Wheel', (await text()).startsWith('NEW  Monsoon Wheel: K hits, switch CAPOEIRA ↔ KALARI, L'), (await text()).replaceAll('\n', ' | '));
  await shot(page, 'fusion2-open');
  for (const [style, key, heavy] of [['capoeira', '3', 'caArmada'], ['kalaripayattu', '2', 'klLunge']]) {
    await wait(page, 1500);
    if ((await fight(page, 'return s.p1.style.id;')) !== style) await tap(page, style === 'capoeira' ? '2' : '3', 1000);
    log = await combo(page, [['k'], [key], ['l']], 2, { hits: 2, key: 'i' });
    t.check(`K, ${key}, L, I from ${style}: Monsoon Wheel lifts, and the kick follows`, log.join() === `${heavy},monsoonWheel,${key === '3' ? 'klLeap' : 'caCompass'}`, log.join());
  }
  for (const [name, frame] of [['coil', 10], ['strike', 13], ['follow', 19]]) {
    await wait(page, 1500);
    if ((await fight(page, 'return s.p1.style.id;')) !== 'capoeira') await tap(page, '2', 1000);
    await fight(page, `const r = s.r1.tick.bind(s.r1), was = s.r1.tick; s.r1.tick = () => { r(); if (s.p1.move?.id === 'monsoonWheel' && s.p1.moveFrame >= ${frame}) { s.r1.tick = was; s.setPaused(true); s.pauseLayer.setVisible(false); } };`);
    await combo(page, [['k'], ['3'], ['l']], 2);
    // The freeze has to have happened, or the next keys land in the pause menu.
    await page.waitForFunction(() => window.game.scene.getScene('FightScene').paused, null, { timeout: 5000 });
    await shot(page, `fusion2-${name}`);
    await fight(page, 's.setPaused(false);');
  }

  await tap(page, 'Escape', 200);
  await tap(page, 'q', 900);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('ProfileScene'));
  await wait(page, 700);
  await tap(page, 'Tab', 150);
  await tap(page, 'Tab', 200);
  const pages = await page.evaluate(() => { const p = window.game.scene.getScene('ProfileScene'); return [p.records[0].visible, p.awards.visible, p.mastery.visible]; });
  t.check('The profile has a mastery page', pages.join() === 'false,false,true', pages.join());
  await shot(page, 'profile');
  await page.reload();
  await page.waitForFunction(() => window.game?.scene.isActive('MenuScene'), null, { timeout: 20000 });
  await wait(page, 500);
  await lab(page);
  t.check('After a reload the ranks are still there', (await fight(page, 'return Object.values(s.p1.ranks).join();')) === '4,4,4');
  t.check('and the fusion', (await fight(page, 'return s.p1.fusions.join();')) === 'coiledDragon,monsoonWheel');

  // ---------------------------------------------------------------- the same mastery for Mira, and on the road
  const enter = async (data) => {
    await page.evaluate((d) => window.game.scene.getScenes(true)[0].scene.start('FightScene', d), data);
    await wait(page, 500);
    await waitForFight(page);
    await fight(page, "const none = Object.fromEntries(Object.keys(s.p1.held).map((k) => [k, false])); s.ai = { getInput: () => ({ ...none }), reset() {}, readOf: () => 0 };");
    await wait(page, 300);
  };
  await enter({ training: true, lab: true, hero: 'mira' });
  if ((await fight(page, 'return s.p1.style.id;')) !== 'karate') await tap(page, '1', 1000);
  log = await combo(page, [['s', 'i']]);
  t.check('Mira uses the same mastery', (await fight(page, 'return s.p1.def.name;')) === 'MIRA' && log.join() === 'kaSide', log.join());
  await shot(page, 'mira');

  await page.evaluate(() => { const { profile } = window.zaikora; profile.save.story.step = 'done'; profile.persistGuest(); });
  await enter({ road: 'japan' });
  t.check('On the road Kai has his ranks and fusion, and the master has none', (await fight(page, 'return [Object.values(s.p1.ranks).join(), s.p1.fusions.join(), Object.keys(s.p2.ranks).length, s.p2.fusions.length].join("|");')) === '4,4,4|coiledDragon,monsoonWheel|0|0');
  if ((await fight(page, 'return s.p1.style.id;')) !== 'karate') await tap(page, '1', 1000);
  await fight(page, 's.energy.add(s.p1, 100);');
  log = await combo(page, [['k'], ['3'], ['l']], 2);
  await shot(page, 'road');
  t.check('Coiled Dragon works in a road fight', log.join() === 'kaLunge,coiledDragon', log.join());
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await page.waitForFunction(() => window.game.scene.isActive('EncounterScene'), null, { timeout: 30000 });
  await wait(page, 400);
  const both = await page.evaluate(() => { const g = JSON.parse(localStorage.getItem('zaikora.guestSave')); return [g.campaign.cleared.join(), g.story.step, g.styles.fusions.join(), g.styles.mastery.karate.combos >= 8].join('|'); });
  t.check('The victory is saved beside the mastery', both === 'japan|done|coiledDragon,monsoonWheel|true', both);
  await page.close();
  return t;
}
