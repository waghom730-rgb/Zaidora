// The Kingdom of Forgotten Echoes in the real game: the way in, every place, the whole story, the guardian, saving, and a phone.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/aethera-${name}.png` });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const walk = (page, body) => inScene(page, 'WalkScene', body);
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && !window.game.scene.getScene(k).leaving && !window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning, key, { timeout: 30000 });
const place = (page, id) => page.waitForFunction((i) => { const s = window.game.scene.getScene('WalkScene'); return window.game.scene.isActive('WalkScene') && s.here?.id === i && !s.leaving && !s.cameras.main.fadeEffect.isRunning; }, id, { timeout: 30000 });
const go = async (page, id) => { await walk(page, `s.scene.start('WalkScene', { at: '${id}' })`); await wait(page, 120); await place(page, id); };
/** A save that has finished Chapter 3, made with the game's own rules. */
const chapter3 = (walker) => `
  const P = await import('/shared/progression.js');
  const p = window.zaikora.profile;
  let s = P.newSave(); s.story.step = 'done';
  for (const id of P.ROAD.slice(0, 3).flat()) s = P.clearRoad(s, id).save;
  s.settings.walker = '${walker}';
  p.save = s; p.persistGuest();`;
const inPage = (page, body) => page.evaluate((b) => new (Object.getPrototypeOf(async () => {}).constructor)(b)(), body);
/** Stands beside someone or something and hears it out. */
async function talk(page, id) {
  await walk(page, `const t = [...s.here.people, ...s.here.things].find((p) => p.id === '${id}'); s.friends.forEach((f) => f.fighter.x = t.x); s.kai.x = t.x + 1;`);
  await wait(page, 80);
  await tap(page, 'Enter', 60);
  const heard = await walk(page, "return s.dialogue.nameText.text");
  for (let i = 0; i < 40 && (await page.evaluate(() => { const s = window.game.scene.getScene('WalkScene'); return window.game.scene.isActive('WalkScene') && s.talking; })); i++) await tap(page, 'Enter', 30);
  return heard;
}
/** Through a meeting, a fight won with one blow for each phase, and back. */
async function fight(page, id, t, shots) {
  await go(page, id);
  await walk(page, 's.kai.x = 850;');
  await wait(page, 80);
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  if (shots) await shot(page, `meet-${id}`);
  for (let i = 0; i < 60 && (await page.evaluate(() => window.game.scene.isActive('EncounterScene') && window.game.scene.getScene('EncounterScene').lines.length)); i++) await tap(page, 'Enter', 40);
  await scene(page, 'FightScene');
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').phase === 'fight', null, { timeout: 30000 });
  if (shots) {
    await wait(page, 700);
    await shot(page, `fight-${id}`);
  }
  const who = await inScene(page, 'FightScene', 'return [s.p1.def.id, s.p2.def.name, s.hud ? 1 : 0].join()');
  await inScene(page, 'FightScene', "const r = s.road.trial; for (let i = 0; i < 5; i++) { r.pause = 0; const d = s.p2.damageRule(9999, null, s.p1); s.p2.hp -= d; if (s.p2.hp <= 0) break; } s.p2.hp = 0;");
  await scene(page, 'EncounterScene');
  await page.waitForFunction(() => { const s = window.game.scene.getScene('EncounterScene'); return s.lines.length > 0; }, null, { timeout: 15000 });
  for (let i = 0; i < 60 && (await inScene(page, 'EncounterScene', 'return s.lines.length')); i++) await tap(page, 'Enter', 40);
  await wait(page, 200);
  if (shots) await shot(page, `won-${id}`);
  await tap(page, 'Enter');
  await place(page, id);
  return who;
}

async function story(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inPage(page, "const p = window.zaikora.profile; p.save.story.step = 'done'; p.persistGuest(); window.game.scene.getScene('MenuScene').scene.start('RoadScene', {});");
  await scene(page, 'RoadScene');
  await tap(page, 'g', 300);
  t.check('Before Chapter 3 is finished there is no way to Aethera', await page.evaluate(() => window.game.scene.isActive('RoadScene')));
  await inPage(page, chapter3('mira') + "window.game.scene.getScene('RoadScene').scene.start('RoadScene', {});");
  await wait(page, 200);
  await scene(page, 'RoadScene');
  await tap(page, 'g');
  await place(page, 'ashRider');
  t.check('Then G on the map leads to the pass, and all three are there', (await walk(page, 'return [s.kai.def.id, ...s.friends.map((f) => f.fighter.def.id)].join()')) === 'mira,kai,ren', await walk(page, 'return [s.kai.def.id, ...s.friends.map((f) => f.fighter.def.id)].join()'));
  await shot(page, 'pass');
  await tap(page, 'h');
  await wait(page, 400);
  await place(page, 'ashRider');
  t.check('H changes who walks in front, and it is kept', await walk(page, "return s.kai.def.id === 'ren' && profile.save.settings.walker === 'ren'"));
  await page.keyboard.down('d');
  await page.waitForFunction(() => window.game.scene.getScene('WalkScene').note.text !== '', null, { timeout: 15000 });
  t.check('The others come along when the player walks', await walk(page, 'return s.friends.every((f) => Math.abs(f.fighter.x - s.kai.x) < 330)'), await walk(page, 'return s.friends.map((f) => Math.round(f.fighter.x - s.kai.x)).join()'));
  await page.keyboard.up('d');
  t.check('The gate is shut until the rider is beaten', (await walk(page, 'return s.here.id + s.note.text')) === 'ashRiderGet past the rider on the pass', await walk(page, 'return s.note.text'));

  t.check('The rider is fought as Ren', (await fight(page, 'ashRider', t, true)).startsWith('ren,THE ASH RIDER'));
  await page.keyboard.down('d');
  await place(page, 'gate');
  await page.keyboard.up('d');
  t.check('and then the road goes on to the gate', true);
  await walk(page, 's.kai.x = 640;');
  await wait(page, 500);
  await shot(page, 'gate');
  t.check('The guard has something new to say', (await walk(page, "return s.locals.find((l) => l.person.id === 'aldric').mark.text")) === '!');
  await talk(page, 'aldric');
  await go(page, 'market');
  await wait(page, 300);
  await shot(page, 'market');
  await talk(page, 'soren');
  await talk(page, 'ilsa');
  t.check('A side quest is listed under the goal', /Read the waystone[^]*The Missing Brother/.test(await walk(page, 'return s.tracker.text')), await walk(page, 'return s.tracker.text'));
  await go(page, 'paths');
  await shot(page, 'paths');
  await talk(page, 'waystone');
  await talk(page, 'toWaterfall');
  await place(page, 'waterfall');
  await shot(page, 'waterfall');
  await talk(page, 'fromWaterfall');
  await place(page, 'paths');
  t.check('The way behind the water leads there and back', true);

  for (const id of ['suriya', 'amara', 'kiran']) await fight(page, id, t, true);
  t.check('The three fragments, in the player\'s own order', (await walk(page, 'return profile.save.aethera.join()')) === 'ashRider,suriya,amara,kiran');

  // A reload in the middle.
  await page.reload();
  await page.waitForFunction(() => window.game?.scene.isActive('MenuScene') && window.zaikora?.profile, null, { timeout: 60000 });
  await inPage(page, "window.game.scene.getScene('MenuScene').scene.start('WalkScene', { at: 'aethera' });");
  await place(page, 'paths');
  t.check('After closing the game it goes on where it was, as the same hero', await walk(page, "return profile.save.quests.echoes === 3 && profile.save.quests.brother === 1 && s.kai.def.id === 'ren'"));
  await talk(page, 'waystone');
  await go(page, 'palace');
  await shot(page, 'palace');
  await talk(page, 'elira');
  await go(page, 'archive');
  await shot(page, 'archive');
  for (const id of ['lockVoice', 'lockHand', 'lockName', 'falseRecord']) await talk(page, id);
  t.check('The three safeguards and the false record open the chamber', await walk(page, "return profile.save.quests.echoes === 9 && s.ground.spots.find((x) => x.id === 'veyr').open(profile.save)"), await walk(page, 'return profile.save.quests.echoes'));
  await go(page, 'veyr');
  await shot(page, 'chamber');
  t.check('The guardian is fought as Ren too', (await fight(page, 'veyr', t, true)).startsWith('ren,VEYR'));
  await talk(page, 'fourthRecord');
  await scene(page, 'EncounterScene');
  await wait(page, 400);
  await shot(page, 'end');
  t.check('The last record ends the story and it is saved', await inScene(page, 'EncounterScene', "return s.at === 'end' && profile.save.quests.echoes === 10 && JSON.parse(localStorage.getItem('zaikora.guestSave')).quests.echoes === 10"));
  await tap(page, 'Enter');
  await place(page, 'veyr');
  await walk(page, 's.friends.forEach((f) => f.fighter.x = 330); s.kai.x = 331;');
  await wait(page, 80);
  await tap(page, 'Enter', 700);
  await place(page, 'veyr');
  t.check('The folded sash can be put on', await walk(page, "return profile.save.settings.sash === 'echo' && s.kai.def.artKey === 'ren~echo'"));
  await go(page, 'shrine');
  await shot(page, 'shrine');
  await tap(page, 'Escape');
  await scene(page, 'RoadScene');
  t.check('Escape goes back to the road, which is where it was', await inScene(page, 'RoadScene', "return s.region === 3 && profile.save.campaign.cleared.length === 12"), await inScene(page, 'RoadScene', 'return s.region'));
  await page.close();
}

async function rules(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inPage(page, chapter3('kai') + `
    s.aethera = ['ashRider', 'amara', 'kiran', 'suriya']; s.quests.echoes = 9;
    window.game.scene.getScene('MenuScene').scene.start('FightScene', { road: 'veyr' });`);
  await scene(page, 'FightScene');
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').phase === 'fight', null, { timeout: 30000 });
  // The guardian only stands, so that the picture can be looked at.
  await inScene(page, 'FightScene', "s.ai.getInput = () => ({ left: false, right: false, up: false, down: false, punch: false, kick: false, heavy: false, heavyKick: false, special: false, throw: false, dash: false, block: false }); window.phase = (i) => { const r = s.road.trial; while (r.index < i) { r.pause = 0; s.p2.hp -= s.p2.damageRule(9999, null, s.p1); } r.pause = 0; }; window.phase(1);");
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').road.trial.echoes.length === 2, null, { timeout: 20000 });
  await wait(page, 200);
  await shot(page, 'echoes');
  t.check('Broken Records: two copies are drawn, and only the true one has a shadow', await inScene(page, 'FightScene', "return s.road.copies.length === 2 && s.road.copies.every((c) => Math.abs(c.rig.f.x - s.p2.x) > 100 && c.rig.f.hp === s.p2.hp)"));
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').road.trial.echoes.length === 0, null, { timeout: 20000 });
  await inScene(page, 'FightScene', 'window.phase(2);');
  await page.waitForFunction(() => { const c = window.game.scene.getScene('FightScene').road.trial.crack; return c && c.left < 20 && c.left > 0; }, null, { timeout: 20000, polling: 16 });
  await shot(page, 'crack');
  t.check('The Erasure Protocol: the ground cracks where the player stands', await inScene(page, 'FightScene', 'return !s.road.trial.crack || Math.abs(s.road.trial.crack.x - s.p1.x) < 60'));
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inPage(page, chapter3('kai') + "window.game.scene.getScene('MenuScene').scene.start('RoadScene', {});");
  await wait(page, 300);
  await scene(page, 'RoadScene');
  await tapKey(page, 'KeyG');
  await place(page, 'ashRider');
  await shot(page, 'phone');
  await tapKey(page, 'KeyH');
  await wait(page, 500);
  await place(page, 'ashRider');
  t.check('By touch: the way in, and the button that changes the hero', await walk(page, "return s.kai.def.id === 'mira'"));
  await page.close();
}

export async function run(browser, url) {
  const t = new Suite('aethera');
  await story(browser, url, t);
  return t;
}
/** The guardian's two new phases, and the way in on a phone. */
export async function fights(browser, url) {
  const t = new Suite('aethera-fights');
  await rules(browser, url, t);
  await phone(browser, url, t);
  return t;
}
