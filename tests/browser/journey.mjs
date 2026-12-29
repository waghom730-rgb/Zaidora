// The journey in the real game: mastery earned in a road fight, the grade and rewards, the board, titles, and an account that keeps it all.
import { Suite, openGame, pickMenu, place, tap, wait } from './harness.mjs';
import { openPhone, tapGame, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/journey-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const fight = (page, body) => inScene(page, 'FightScene', body);

/** Straight into a fight with someone who stands still. */
async function start(page, data) {
  await page.evaluate((d) => window.game.scene.getScenes(true)[0].scene.start('FightScene', d), data);
  await scene(page, 'FightScene');
  await fight(page, `
    s.phase = 'fight'; s.phaseTimer = 0;
    for (const f of [s.p1, s.p2]) f.setState('idle');
    const none = Object.fromEntries(Object.keys(s.p1.held).map((k) => [k, false]));
    s.ai = { getInput: () => ({ ...none }), reset() {}, readOf: () => 0 }; s.makeAI = () => s.ai;`);
  await wait(page, 200);
}
/** Lands these keys as one combo, each as soon as the hit before it lands. */
async function combo(page, keys) {
  await place(page, 600, 685, 100);
  await fight(page, 's.p1.combo = 0'); // left from the combo before, it would hide the first hit
  for (const [i, k] of keys.entries()) {
    const before = await fight(page, 'return s.p1.combo');
    await tap(page, k);
    if (i < keys.length - 1) await page.waitForFunction((n) => window.game.scene.getScene('FightScene').p1.combo > n, before, { timeout: 2500, polling: 4 }).catch(() => {});
  }
  await wait(page, 1300);
}
const words = (page) => inScene(page, 'EncounterScene', "return s.panel.filter((o) => o.text).map((o) => o.text).join(' | ')");

async function guest(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', `
    profile.save.story.step = 'done';
    profile.earnMastery({ styles: { karate: { combos: 7, parries: 2 } } });
    void profile.saveMastery();`);
  await start(page, { road: 'japan' });
  await fight(page, 's.p2.mods.maxHp = 900; s.p2.hp = 900;');
  t.check('Before: an Initiate, one combo short', (await fight(page, 'return s.p1.ranks.karate + "/" + profile.save.styles.mastery.karate.combos')) === '0/7');
  await combo(page, ['j', 'j', 'i']);
  t.check('A combo in a road fight makes an Apprentice', (await fight(page, 'return s.p1.ranks.karate')) === 1, String(await fight(page, 'return profile.save.styles.mastery.karate.combos')));
  await fight(page, "s.hud.announce('KARATE: APPRENTICE\\nSide kick: S + I', { color: '#ffd23f', size: 30, hold: 2400 })");
  await wait(page, 500);
  await shot(page, 'rank-up');
  await page.keyboard.down('s');
  await tap(page, 'i');
  await page.keyboard.up('s');
  const side = await page.waitForFunction(() => window.game.scene.getScene('FightScene').stats.moves.kaSide > 0, null, { timeout: 2000 }).then(() => true, () => false);
  t.check('and opens its attack at once', side);
  await wait(page, 1200);
  for (let i = 0; i < 4; i++) await combo(page, ['j', 'j', 'i']);
  t.check('The same combo again and again stops teaching', (await fight(page, 'return profile.save.styles.mastery.karate.combos')) === 10, String(await fight(page, 'return profile.save.styles.mastery.karate.combos')));
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  await wait(page, 200);
  await tap(page, 'Escape', 400);
  const card = await words(page);
  t.check('The reward card shows the grade and what it paid', /GRADE [SABC]   ·   \d of 6   ·   \+\d+ XP/.test(card) && card.includes('+40 coins'), card);
  await shot(page, 'won');
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')));
  t.check('Everything is in the save', save.campaign.cleared.join() === 'japan' && save.missions.today.road === 1 && save.styles.mastery.karate.combos === 10 && save.receipts.length > 0, JSON.stringify([save.campaign.cleared, save.missions.today, save.styles.mastery.karate.combos, save.receipts.length]));

  await start(page, { road: 'china' });
  await fight(page, "s.p1.hp = 0; s.p1.setState('ko');");
  await scene(page, 'EncounterScene');
  await wait(page, 200);
  await tap(page, 'Escape', 400);
  t.check('A fight without any effort pays nothing, and says so', (await words(page)).includes('Too few hits'), await words(page));
  await shot(page, 'lost');

  await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('MenuScene'));
  await scene(page, 'MenuScene');
  await pickMenu(page, 'JOURNEY');
  await shot(page, 'menu');
  await tap(page, 'Enter');
  await scene(page, 'JourneyScene');
  await wait(page, 200);
  await shot(page, 'board');
  const spill = await inScene(page, 'JourneyScene', 'return s.shown.filter((o) => o.text && o.y > 392 && o.x < 848 && o.y < 600 && o.y + o.height > 606).map((o) => o.text)');
  t.check('The panels hold their text', spill.length === 0, spill.join(' | '));
  const board = await inScene(page, 'JourneyScene', "return s.shown.filter((o) => o.text).map((o) => o.text).join(' | ')");
  t.check('The board shows level, missions, the road and the fusion', ['LEVEL', 'TODAY', 'THIS WEEK', 'THE LONG ROAD', 'Master Seals  1/30', 'FUSION'].every((w) => board.includes(w)), board.slice(0, 300));
  await inScene(page, 'JourneyScene', 'profile.save.shards = 6; s.build();');
  await tap(page, 'c', 200);
  t.check('Shards buy a clue', (await inScene(page, 'JourneyScene', 'return [profile.save.shards, profile.save.styles.clues.join()].join()')) === '1,coiledDragon');
  // Past the challenges, to the titles.
  await tap(page, 'Tab', 200);
  await tap(page, 'Tab', 200);
  await tap(page, 'd', 80);
  await tap(page, 'Enter', 150);
  t.check('A title that is not won cannot be worn', (await inScene(page, 'JourneyScene', 'return profile.save.title')) === null);
  await tap(page, 'a', 80);
  await tap(page, 'Enter', 200);
  await shot(page, 'titles');
  t.check('A won title can', (await inScene(page, 'JourneyScene', 'return profile.save.title')) === 'challenger');
  await tap(page, 'Tab', 200);
  await tap(page, 's', 80);
  await tap(page, 'Enter', 200);
  t.check('A sash waits for its level, and says which', (await inScene(page, 'JourneyScene', "return profile.save.settings.sash === null && s.note")) === 'Reach level 11 to wear the River Sash');
  await inScene(page, 'JourneyScene', 'profile.save.level = 45; s.build();');
  await tap(page, 'Enter', 200);
  await shot(page, 'levels');
  t.check('and is worn once it is reached', (await inScene(page, 'JourneyScene', 'return profile.save.settings.sash')) === 'fighter');
  await start(page, { road: 'china' });
  await scene(page, 'FightScene');
  await wait(page, 900);
  await shot(page, 'sash');
  t.check('Kai fights in it', (await inScene(page, 'FightScene', "return s.p1.def.artKey + s.textures.exists('kai~fighter:torso')")) === 'kai~fightertrue');
  await page.reload();
  await scene(page, 'MenuScene');
  await wait(page, 300);
  await shot(page, 'menu-title');
  t.check('After a reload the title, shards and level are still there', (await inScene(page, 'MenuScene', 'return [profile.save.title, profile.save.shards, profile.save.missions.today.road].join()')) === 'challenger,1,1');
  await page.close();
}

async function story(browser, url, t) {
  const page = await openGame(browser, url, t);
  await start(page, { story: true });
  await fight(page, 's.startExchange(s.duel)');
  await combo(page, ['j', 'j', 'i']);
  t.check('A combo in the First Duel counts towards mastery', (await fight(page, 'return profile.save.styles.mastery.karate.combos')) === 1);
  await fight(page, "s.p1.hp = 0; s.p1.setState('ko');");
  await scene(page, 'StoryScene');
  const after = await inScene(page, 'StoryScene', 'return [profile.save.story.step, profile.save.receipts.length].join()');
  t.check('Losing the duel leaves the story at the duel, and is counted once', after === 'duel,1', after);
  await page.close();
}

/** Signed in, with the real server and database behind it (needs TEST_MONGODB_URI). */
async function account(browser, url, t, server) {
  if (!server.api) return;
  const page = await openGame(browser, url, t);
  const who = `trip${Date.now() % 1e8}`;
  await inScene(page, 'MenuScene', `return profile.register('${who}', 'hunter22').then(async () => { for (const x of ['stranger', 'duel', 'chamber', 'warning', 'done']) await profile.advanceStory(x); })`);
  // The server stops taking reports; the player fights, wins and closes the page.
  const refuse = (route) => route.abort();
  await page.route('**/api/{fights,road/clear,styles/mastery}', refuse);
  await start(page, { road: 'japan' });
  await fight(page, 's.p2.mods.maxHp = 900; s.p2.hp = 900;');
  await combo(page, ['j', 'j', 'i']);
  await combo(page, ['u', 'j']);
  await combo(page, ['j', 'j', 'i']);
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  await wait(page, 300);
  const now = () => page.evaluate(() => { const { save, username } = window.zaikora.profile; return JSON.stringify([username, save.level, save.xp, save.coins, save.campaign.cleared, save.styles.mastery.karate.combos, save.missions.today]); });
  const earned = await now();
  const waiting = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('outbox')).length);
  t.check('Offline: what was earned waits on this device', waiting === 1 && earned.includes('japan'), earned);
  await page.unroute('**/api/{fights,road/clear,styles/mastery}', refuse);
  await page.reload();
  await scene(page, 'MenuScene');
  await page.waitForFunction(() => !Object.keys(localStorage).some((k) => k.includes('outbox')), null, { timeout: 10000 }).catch(() => {});
  t.check('Back online: a reload sends it all, once', (await now()) === earned, await now());
  // Out, a guest in between, and in again.
  await inScene(page, 'MenuScene', 'return profile.logout().then(() => profile.startGuest())');
  const g = JSON.parse(await now());
  t.check('The guest has none of it', g[0] === 'Guest' && g[1] === 1 && g[4].length === 0 && g[5] === 0, JSON.stringify(g));
  await inScene(page, 'MenuScene', `return profile.logout().then(() => profile.login('${who}', 'hunter22'))`);
  t.check('After signing in again everything is there', (await now()) === earned, await now());
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', "profile.save.story.step = 'done'; profile.save.shards = 6; s.refreshMenu();");
  await shot(page, 'phone-menu');
  const at = await inScene(page, 'MenuScene', "const i = s.items.find((x) => x.text.startsWith('JOURNEY')); return [i.x, i.y]");
  await tapGame(page, ...at);
  await scene(page, 'JourneyScene');
  await wait(page, 200);
  await shot(page, 'phone-board');
  await tapGame(page, 640, 480);
  await wait(page, 200);
  t.check('Phone: a tap buys the clue', (await inScene(page, 'JourneyScene', 'return profile.save.styles.clues.length')) === 1);
  await tapKey(page, 'Tab');
  await wait(page, 200);
  await tapKey(page, 'Tab');
  await wait(page, 200);
  await tapGame(page, 300, 210);
  await wait(page, 200);
  await shot(page, 'phone-titles');
  t.check('Phone: a tap wears a title', (await inScene(page, 'JourneyScene', 'return profile.save.title')) === 'challenger');
  await inScene(page, 'JourneyScene', 'profile.save.level = 45;');
  await tapKey(page, 'Tab');
  await wait(page, 200);
  await tapGame(page, 640, 260);
  await wait(page, 200);
  await shot(page, 'phone-levels');
  t.check('Phone: a tap wears a sash', (await inScene(page, 'JourneyScene', 'return profile.save.settings.sash')) === 'fighter');
  await page.context().close();
}

export async function run(browser, url, server) {
  const t = new Suite('journey');
  for (const part of [guest, story, account, phone]) await part(browser, url, t, server);
  return t;
}
