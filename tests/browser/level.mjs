// Levels and Esc: a fight moves the level on and says so, and Esc works on the cards after it and in full screen.
import { Suite, activeScenes, openGame, startScene, tap, wait, waitForFight } from './harness.mjs';

const inScene = (page, name, body) => page.evaluate(([n, b]) => new Function('s', b)(window.game.scene.getScene(n)), [name, body]);
const fight = (page, body) => inScene(page, 'FightScene', body);
const scene = (page, name) => page.waitForFunction((n) => window.game.scene.isActive(n), name, { timeout: 30000 });
const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/level-${name}.png` });
const words = (page, name) => inScene(page, name, "return s.children.list.filter((o) => o.text && o.visible).map((o) => o.text).join(' | ')");
const xp = (page) => page.evaluate(() => { const { level, xp } = window.zaikora.profile.save; return [level, xp]; });
const enter = async (page, data) => {
  await startScene(page, 'FightScene', data);
  await wait(page, 500);
  await waitForFight(page);
  await fight(page, "const none = Object.fromEntries(Object.keys(s.p1.held).map((k) => [k, false])); s.ai = { getInput: () => ({ ...none }), reset() {}, readOf: () => 0 }; s.log.hits = 12;");
};

export async function run(browser, url) {
  const t = new Suite('level');
  const page = await openGame(browser, url, t);
  await page.evaluate(() => { const { profile } = window.zaikora; Object.assign(profile.save, { level: 8, xp: 100 }); profile.save.story.step = 'done'; profile.save.campaign.cleared = ['japan']; profile.persistGuest(); });

  // ---------------------------------------------------------------- Esc in a fight
  await enter(page, { road: 'japan' });
  await tap(page, 'Escape', 300);
  t.check('Esc pauses a fight', await fight(page, 'return s.paused;'));
  await tap(page, 'Escape', 300);
  t.check('and goes on with it', !(await fight(page, 'return s.paused;')));
  // A browser that keeps Esc for itself only says that full screen has ended.
  await page.evaluate(() => document.dispatchEvent(new Event('fullscreenchange')));
  await wait(page, 300);
  t.check('Esc in full screen pauses too, when the browser keeps the key', await fight(page, 'return s.paused;'));
  await page.evaluate(() => document.dispatchEvent(new Event('fullscreenchange')));
  await wait(page, 300);
  t.check('and never un-pauses by itself', await fight(page, 'return s.paused;'));
  await tap(page, 'Escape', 300);

  // ---------------------------------------------------------------- a rematch moves the level on
  const before = await xp(page);
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  await wait(page, 700);
  await tap(page, 'Escape', 500);
  const after = await xp(page);
  t.check('A rematch brings at least 40 XP', (after[0] - before[0]) * 400 + after[1] - before[1] >= 40, `${before} > ${after}`);
  t.check('The victory card shows the level and how far the next one is', /LEVEL 8   ·   \d+ \/ 400 XP/.test(await words(page, 'EncounterScene')), await words(page, 'EncounterScene'));
  await shot(page, 'won');
  await tap(page, 'Escape', 900);
  t.check('Esc leaves the victory card', !(await activeScenes(page)).includes('EncounterScene'), (await activeScenes(page)).join());

  // ---------------------------------------------------------------- a defeat counts as well
  await enter(page, { road: 'china' });
  await fight(page, "s.p1.hp = 0; s.p1.setState('ko');");
  await scene(page, 'EncounterScene');
  await wait(page, 700);
  await tap(page, 'Escape', 500);
  await shot(page, 'lost');
  t.check('The defeat card shows it too', /LEVEL \d+   ·   \d+ \/ 400 XP/.test(await words(page, 'EncounterScene')));
  t.check('and losing brought XP', String(await xp(page)) !== String(after), `${after} > ${await xp(page)}`);
  await tap(page, 'Escape', 900);
  t.check('Esc leaves the defeat card', !(await activeScenes(page)).includes('EncounterScene'));

  // ---------------------------------------------------------------- a level up
  await page.evaluate(() => { window.zaikora.profile.save.xp = 390; });
  await enter(page, { road: 'japan' });
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  await wait(page, 700);
  await tap(page, 'Escape', 500);
  await shot(page, 'up');
  t.check('A level up is announced', /LEVEL UP!   LEVEL 9/.test(await words(page, 'EncounterScene')), await words(page, 'EncounterScene'));
  await page.close();
  return t;
}
