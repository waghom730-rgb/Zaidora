// Walking the road in the real game: from place to place, the closed edge, a stone, a master, back from a fight, and a phone.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/walk-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const walk = (page, body) => inScene(page, 'WalkScene', body);
const at = (page) => walk(page, "return [s.region, s.spot, Math.round(s.kai.x)].join()");
const place = (page, region, spot) => page.waitForFunction(([r, p]) => { const s = window.game.scene.getScene('WalkScene'); return window.game.scene.isActive('WalkScene') && s.region === r && s.spot === p && !s.leaving && !s.cameras.main.fadeEffect.isRunning; }, [region, spot], { timeout: 30000 });
const until = (page, body) => page.waitForFunction((b) => new Function('s', b)(window.game.scene.getScene('WalkScene')), body, { timeout: 20000 });
const start = "profile.save.story.step = 'done'; profile.persistGuest(); s.scene.start('RoadScene', {});";

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', start);
  await scene(page, 'RoadScene');
  await tap(page, 'e');
  await scene(page, 'WalkScene');
  t.check('E on the map puts Kai beside the first master', (await at(page)) === '0,0,700', await at(page));
  await shot(page, 'first');

  await page.keyboard.down('a');
  await until(page, 'return s.kai.x < 640');
  t.check('He turns and walks where he is told', await walk(page, "return s.kai.facing === -1 && s.kai.state === 'walk'"), await walk(page, 'return s.kai.state + s.kai.facing'));
  await until(page, "return s.note.text !== ''");
  await page.keyboard.up('a');
  t.check('The road has a beginning', (await walk(page, 'return s.note.text')) === 'The road begins here');

  await page.keyboard.down('d');
  await place(page, 0, 1);
  await page.keyboard.up('d');
  t.check('Over the right edge is the next place, entered from the left', (await walk(page, 'return s.kai.x')) < 400, await at(page));

  await walk(page, 's.kai.x = 380;');
  await wait(page, 100);
  t.check('Beside the stone it says so', (await walk(page, 'return s.prompt.text')).startsWith('A carved stone'));
  await shot(page, 'stone');
  await tap(page, 'Enter', 200);
  t.check('Reading it shows its words and what it brings', /STONE.*\|Stone 1 of 10 .*\+40 XP/.test(await walk(page, "return s.dialogue.nameText.text + '|' + s.note.text")), await walk(page, 'return s.note.text'));
  await tap(page, 'Enter', 100);
  await shot(page, 'read');
  await tap(page, 'Enter', 100);
  t.check('and it is saved', await walk(page, "return profile.save.stones.join() === 'stone1' && s.stoneText.text === 'STONE READ' && !s.talking"));
  const coins = await walk(page, 'return profile.save.coins');
  await tap(page, 'Enter', 200);
  t.check('A second reading pays nothing', (await walk(page, 'return profile.save.coins')) === coins && (await walk(page, 'return s.talking')), String(coins));
  await tap(page, 'Escape', 150);

  // The master: talk, fight, leave, and stand there again.
  await walk(page, 's.kai.x = 850;');
  await wait(page, 100);
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  t.check('Enter beside a master begins his meeting', (await inScene(page, 'EncounterScene', "return s.foe.id + s.at")) === 'chinabefore', await inScene(page, 'EncounterScene', "return s.foe.id + s.at"));
  await page.evaluate(() => { const g = window.game; g.scene.getScene('EncounterScene').scene.start('FightScene', { road: 'china' }); });
  await scene(page, 'FightScene');
  await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0;");
  await tap(page, 'Escape', 250);
  await tap(page, 'q');
  await place(page, 0, 1);
  t.check('Leaving the fight, Kai stands before him again', (await at(page)).startsWith('0,1'));

  // The commander is there but not yet to be fought, and the next region is shut.
  await walk(page, "s.scene.start('WalkScene', { at: 'gatekeeper' })");
  await wait(page, 200);
  await place(page, 0, 3);
  await shot(page, 'commander');
  await walk(page, 's.kai.x = 860;');
  await wait(page, 60);
  await tap(page, 'Enter', 150);
  t.check('The commander waits for three seals', /three seals/.test(await walk(page, 'return s.note.text')) && !(await walk(page, 'return s.leaving')));
  await page.keyboard.down('d');
  await until(page, "return s.note.text.startsWith('Defeat')");
  await page.keyboard.up('d');
  t.check('and the way on is shut', (await at(page)).startsWith('0,3'), await at(page));
  await walk(page, "for (const id of ['japan', 'china', 'korea', 'gatekeeper']) profile.clearRoad(id);");
  await page.keyboard.down('d');
  await place(page, 1, 0);
  await page.keyboard.up('d');
  t.check('With his seal the road goes on into the next region', (await at(page)).startsWith('1,0'));
  await shot(page, 'region2');
  await tap(page, 'Escape');
  await scene(page, 'RoadScene');
  t.check('Escape is back on the map, at the same region', (await inScene(page, 'RoadScene', 'return s.region')) === 1);
  await page.context().close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', start);
  await scene(page, 'RoadScene');
  await tapKey(page, 'KeyE');
  await scene(page, 'WalkScene');
  await shot(page, 'phone');
  await tapGame(page, 600, 560);
  await until(page, 'return Math.abs(s.kai.x - 600) < 12 && !s.goal');
  t.check('Phone: Kai walks to where the ground is tapped', true);
  await tapGame(page, 1240, 560);
  await place(page, 0, 1);
  t.check('Phone: a tap at the edge leads to the next place', true);
  await tapGame(page, 420, 520);
  await until(page, 'return s.talking');
  await wait(page, 300);
  await shot(page, 'phone-stone');
  t.check('Phone: tapping the stone walks there and reads it', (await walk(page, 'return profile.save.stones.join()')) === 'stone1');
  await tapGame(page, 640, 300);
  await tapGame(page, 640, 300);
  await wait(page, 100);
  t.check('Phone: two taps finish and close it', !(await walk(page, 'return s.talking')));
  await tapGame(page, 930, 480);
  await scene(page, 'EncounterScene');
  t.check('Phone: tapping the master walks there and begins', true);
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('walk');
  await desk(browser, url, t);
  await phone(browser, url, t);
  return t;
}
