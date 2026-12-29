// The Second Road in the real game: opened by an ending, a harder fight, its reward, the way back, and a phone.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/second-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const words = (page, key) => inScene(page, key, "return s.children.list.filter((o) => o.text && o.visible).map((o) => o.text).join(' | ')");
const foes = ['japan china korea gatekeeper', 'thailand philippines indonesia twinfang', 'india france russia judge', 'israel greece turkey oathbreaker', 'mongolia senegal myanmar drummer', 'cambodia vietnam malaysia regent', 'switzerland iceland mexico colossus', 'usa uk georgia chainmaster', 'uzbekistan iran portugal marshal', 'ethiopia nigeria brazil sovereign'].join(' ').split(' ');
const start = `profile.save.story.step = 'done'; for (const id of ${JSON.stringify(foes)}) profile.clearRoad(id); profile.persistGuest(); s.scene.start('RoadScene', {});`;

async function turn(page) {
  await tap(page, 'r', 100);
  await wait(page, 500);
  await scene(page, 'RoadScene');
  await wait(page, 400);
}

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', start);
  await scene(page, 'RoadScene');
  await turn(page);
  t.check('Without an ending there is only one road', !/SECOND ROAD/.test(await words(page, 'RoadScene')));
  await inScene(page, 'RoadScene', "return profile.chooseEnding('share').then(() => { s.scene.start('RoadScene', {}); })");
  await wait(page, 500);
  await scene(page, 'RoadScene');
  t.check('With one, the map offers it', /R {2}second road/.test(await words(page, 'RoadScene')));
  await turn(page);
  const map = await words(page, 'RoadScene');
  t.check('R turns to the Second Road, from its beginning', /THE SECOND ROAD.*WON AGAIN 0\/40/.test(map) && (await inScene(page, 'RoadScene', "return s.region + ',' + s.card")) === '0,0', map.slice(0, 160));
  await shot(page, 'map');
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  t.check('He knows Kai', await inScene(page, 'EncounterScene', 'return s.lines.length === 2'));
  await wait(page, 1500);
  await shot(page, 'greeting');
  await tap(page, 'Escape');
  await scene(page, 'FightScene');
  const fight = await inScene(page, 'FightScene', "return [s.second, s.p2.mods.maxHp, s.foe.hp, s.road.trial.active.length].join()");
  t.check('The fight is the harder one', fight.startsWith('true,'), fight);
  t.check('with one rule more than on the first road', await inScene(page, 'FightScene', "return s.foe.rules.length === s.road.trial.active.length && s.foe.rules.some((r) => r.k === 'seen')"));
  await wait(page, 900);
  await shot(page, 'fight');
  await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0; s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  await tap(page, 'Escape', 300);
  const won = await words(page, 'EncounterScene');
  t.check('Won: it pays again and counts', /1 OF 40/.test(won) && /\+40 coins/.test(won), won.slice(0, 260));
  await shot(page, 'won');
  await tap(page, 'Enter');
  await scene(page, 'RoadScene');
  t.check('Back on the Second Road, at the next master', (await inScene(page, 'RoadScene', "return s.foe.id + profile.save.campaign.second.join()")) === 'chinajapan');
  await tap(page, 'e');
  await scene(page, 'WalkScene');
  t.check('It can be walked too', (await inScene(page, 'WalkScene', 'return s.foe.id')) === 'china');
  await tap(page, 'Escape');
  await scene(page, 'RoadScene');
  await turn(page);
  await turn(page);
  await inScene(page, 'RoadScene', "s.scene.start('EncounterScene', { id: 'miraDevika', at: 'before' })");
  await scene(page, 'EncounterScene');
  t.check("Mira's story stays her own on the Second Road", await inScene(page, 'EncounterScene', "return s.again === false && s.hero === 'mira'"));
  await inScene(page, 'EncounterScene', "s.scene.start('RoadScene', {})");
  await scene(page, 'RoadScene');
  await turn(page);
  t.check('R again is the first road, as it was', /THIRTY SEALS.*THE ROAD IS WALKED/.test(await words(page, 'RoadScene')));
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  await tap(page, 'Escape');
  await scene(page, 'FightScene');
  t.check('with its own fights', (await inScene(page, 'FightScene', 'return s.second')) === false);
  await page.context().close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', start);
  await scene(page, 'RoadScene');
  await inScene(page, 'RoadScene', "return profile.chooseEnding('share').then(() => { s.scene.start('RoadScene', {}); })");
  await wait(page, 500);
  await scene(page, 'RoadScene');
  await wait(page, 200);
  await tapKey(page, 'KeyR');
  await wait(page, 600);
  await scene(page, 'RoadScene');
  await page.waitForFunction(() => window.game.scene.getScene('RoadScene').children.list.some((o) => o.text === 'THE SECOND ROAD'), null, { timeout: 10000 });
  t.check('Phone: a button turns to the Second Road', /THE SECOND ROAD/.test(await words(page, 'RoadScene')));
  await wait(page, 200);
  await shot(page, 'phone');
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('second');
  await desk(browser, url, t);
  await phone(browser, url, t);
  return t;
}
