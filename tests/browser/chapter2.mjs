// Chapter 2 in the real game: its people, the song from the first verse to Ren, the drummer after a fight, the water, the two
// closing pictures, and a phone. SHOTS=<dir> saves screenshots.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/chapter2-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const walk = (page, body) => inScene(page, 'WalkScene', body);
const place = (page, region, spot) => page.waitForFunction(([r, p]) => { const s = window.game.scene.getScene('WalkScene'); return window.game.scene.isActive('WalkScene') && s.region === r && s.spot === p && !s.leaving && !s.cameras.main.fadeEffect.isRunning; }, [region, spot], { timeout: 30000 });
const words = (page, key) => inScene(page, key, "return s.children.list.filter((o) => o.text && o.visible).map((o) => o.text).join(' | ')");
const SPOTS = ['thailand', 'philippines', 'indonesia', 'twinfang'];
const open = "profile.save.story.step = 'done'; for (const id of ['japan', 'china', 'korea', 'gatekeeper']) profile.clearRoad(id);";

async function go(page, spot) {
  await page.evaluate((at) => window.game.scene.getScenes(true)[0].scene.start('WalkScene', { at }), SPOTS[spot]);
  await wait(page, 200);
  await place(page, 1, spot);
}
/** Beside this person with the real prompt, and through everything they say. `pic`: a picture of the first line. */
async function hear(page, id, pic) {
  await walk(page, `s.kai.x = s.locals.find((l) => l.person.id === '${id}').person.x + 80;`);
  await wait(page, 80);
  await tap(page, 'Enter', 120);
  const who = await walk(page, 'return s.talk?.person.id');
  if (pic) {
    await wait(page, 900);
    await shot(page, pic);
  }
  for (let i = 0; i < 60 && (await walk(page, 'return s.talking')); i++) await tap(page, 'Enter', 50);
  return who === id;
}
const step = (page, q) => walk(page, `return profile.save.quests.${q} ?? 0`);

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', open);
  await go(page, 0);
  await shot(page, 'camp');
  t.check('Two people at the camp, both with something new', (await walk(page, "return s.locals.map((l) => l.person.id + l.mark.text).join()")) === 'mali!,lungdam!');
  t.check('The chapter says what it is about', /CHAPTER 2 {3}Earn the three seals {2}0\/3/.test(await walk(page, 'return s.tracker.text')));
  t.check('Mali gives the first verse', (await hear(page, 'mali', 'mali')) && (await step(page, 'song')) === 1);
  t.check('and Lung Dam asks for two songs', (await hear(page, 'lungdam', 'lungdam')) && (await step(page, 'drum')) === 1);
  await wait(page, 100);
  await shot(page, 'quests');
  const wide = await walk(page, 'return [s.tracker.x + s.tracker.width, s.tracker.y + s.tracker.height]');
  t.check('Both are listed, clear of the people', wide[0] < 760 && wide[1] < 200, wide.map(Math.round).join());

  // A fight at the camp, counted by the game's own log.
  await walk(page, "s.scene.start('FightScene', { road: 'thailand' })");
  await scene(page, 'FightScene');
  await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0; const m = s.log.marks(); s.log.marks = () => ({ ...m, hits: 20, switches: 2 }); s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  t.check('A fight with two switches counts', (await inScene(page, 'EncounterScene', 'return profile.save.quests.drum')) === 2);
  await tap(page, 'Escape', 200);
  await tap(page, 'Enter');
  await place(page, 1, 0);
  t.check('and he is told, and pays', (await hear(page, 'lungdam')) && (await step(page, 'drum')) === 3 && /\+90 XP {2}\+60 coins/.test(await walk(page, 'return s.note.text')), await walk(page, 'return s.note.text'));

  await go(page, 1);
  t.check('Mang Isko has the second verse', (await hear(page, 'isko', 'isko')) && (await step(page, 'song')) === 2);
  await walk(page, "profile.clearRoad('philippines')");
  await go(page, 2);
  t.check('Ibu Ratna the third', (await hear(page, 'ratna', 'ratna')) && (await step(page, 'song')) === 3);
  t.check('and then her own trouble', (await walk(page, 'return s.locals[0].mark.text')) === '!' && (await hear(page, 'ratna')) && (await step(page, 'water')) === 1);
  await walk(page, 's.kai.x = 560;');
  await wait(page, 80);
  t.check('The stone there can still be read', (await walk(page, 'return s.prompt.text')).startsWith('A carved stone'));
  await walk(page, "profile.clearRoad('indonesia')");
  await go(page, 3);
  await shot(page, 'temple');
  t.check('Ren hears it whole', (await hear(page, 'ren', 'ren')) && (await step(page, 'song')) === 4 && /\+120 XP {2}\+80 coins {2}\+1 shard/.test(await walk(page, 'return s.note.text')), await walk(page, 'return s.note.text'));

  // The Twin Fang, and the chapter's end.
  await walk(page, "s.scene.start('EncounterScene', { id: 'twinfang', at: 'after' })");
  await scene(page, 'EncounterScene');
  await tap(page, 'Escape', 200); // the last words
  await tap(page, 'Enter', 200); // the reward
  await tap(page, 'Escape', 1400); // the region's last words
  await shot(page, 'north');
  t.check('The chapter closes far in the north', await inScene(page, 'EncounterScene', "return s.picture?.texture.key === 'story-north' && s.lines.length === 6"));
  await tap(page, 'Escape', 1400);
  await shot(page, 'river');
  t.check('then on the river, where Ren speaks under his name', (await inScene(page, 'EncounterScene', "return s.picture?.texture.key + s.dialogue.nameText.text")) === 'story-riverREN');
  await tap(page, 'Escape', 300);
  const card = await words(page, 'EncounterScene');
  await shot(page, 'card');
  t.check('Then it is counted up', ['CHAPTER 2 COMPLETE', 'Side quests  2/3', 'CHAPTER 3:  THE LONG MEASURE'].every((w) => card.includes(w)), card);
  await tap(page, 's', 80);
  await tap(page, 'Enter');
  await place(page, 1, 3);
  await go(page, 2);
  t.check('Back up the hill, the water has come', (await walk(page, 'return s.locals[0].mark.text')) === '?' && (await hear(page, 'ratna')) && (await step(page, 'water')) === 2);
  await page.reload();
  await scene(page, 'MenuScene');
  t.check('It is all saved', (await inScene(page, 'MenuScene', "const q = profile.save.quests; return [q.song, q.drum, q.water].join()")) === '4,3,2');
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', `${open} s.scene.start('WalkScene', { at: 'thailand', from: 'left' });`);
  await place(page, 1, 0);
  await tapGame(page, 650, 540);
  await page.waitForFunction(() => window.game.scene.getScene('WalkScene').talking, null, { timeout: 15000 });
  await wait(page, 700);
  await shot(page, 'phone-talk');
  t.check('Phone: a tap walks past Mali to Lung Dam', (await walk(page, 'return s.talk.person.id')) === 'lungdam');
  for (let i = 0; i < 30 && (await walk(page, 'return s.talking')); i++) { await tapGame(page, 640, 300); await wait(page, 60); }
  t.check('Phone: and the quest is taken', (await step(page, 'drum')) === 1);
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('chapter2');
  await desk(browser, url, t);
  await phone(browser, url, t);
  return t;
}
