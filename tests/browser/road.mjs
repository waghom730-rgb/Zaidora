// The Road of Thirty Seals: the map, the meetings, the rules of the fights, winning, losing, the ending, and all forty fights.
import { Suite, activeScenes, openGame, pickMenu, tap, wait } from './harness.mjs';
import { openPhone, tapGame, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/road-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', b)(window.game.scene.getScene(k)), [key, body]);
const fight = (page, body) => inScene(page, 'FightScene', body);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')));

/** A guest who has finished Chapter 1 and beaten these. */
async function seed(page, cleared, difficulty = 'normal') {
  await page.evaluate(([ids, d]) => {
    const { profile } = window.zaikora;
    profile.save.story.step = 'done';
    profile.save.campaign.cleared = ids;
    profile.save.settings.difficulty = d;
    profile.persistGuest();
  }, [cleared, difficulty]);
}
const order = (page) => page.evaluate(async () => (await import('/shared/progression.js')).ROAD.flat());

/** Into the fight, with an opponent who does nothing until told otherwise, and no countdown. */
async function live(page, still = true) {
  await scene(page, 'FightScene');
  await fight(page, `
    s.phase = 'fight'; s.phaseTimer = 0;
    for (const f of [s.p1, s.p2]) f.setState('idle');
    if (${still}) { const none = Object.fromEntries(Object.keys(s.ai.getInput()).map((k) => [k, false])); s.ai = { getInput: () => ({ ...none }), reset() {}, readOf: () => 0 }; }
  `);
}
const start = async (page, id, still = true) => {
  await page.evaluate((k) => { const now = window.game.scene.getScenes(true)[0]; now.scene.start('FightScene', { road: k }); }, id);
  await page.waitForFunction((k) => { const s = window.game.scene.getScene('FightScene'); return s.sys.isActive() && s.foe?.id === k; }, id, { timeout: 30000 });
  await live(page, still);
};
const finish = (page, winner) => fight(page, `const l = s.${winner === 'kai' ? 'p2' : 'p1'}; l.hp = 0; l.setState('ko');`);
const skipWords = async (page) => {
  await scene(page, 'EncounterScene');
  await wait(page, 150);
  await tap(page, 'Escape', 200);
};

async function firstSteps(browser, url, t) {
  const page = await openGame(browser, url, t);
  await seed(page, []);
  await pickMenu(page, 'STORY');
  await tap(page, 'Enter');
  await scene(page, 'RoadScene');
  await wait(page, 300);
  await shot(page, 'map');
  t.check('After Chapter 1, STORY opens the road', (await activeScenes(page)).join() === 'RoadScene');
  for (let i = 0; i < 3; i++) await tap(page, 'd', 80);
  await tap(page, 'Enter', 500);
  t.check('A commander stays closed until the three masters are beaten', (await activeScenes(page)).join() === 'RoadScene');
  await tap(page, 's', 200);
  await tap(page, 'Enter', 500);
  t.check('So does the next region', (await activeScenes(page)).join() === 'RoadScene' && (await inScene(page, 'RoadScene', 'return s.region')) === 1);
  await shot(page, 'locked');
  await tap(page, 'w', 200);
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  await wait(page, 600);
  await shot(page, 'intro');
  t.check('The first visit begins with the region\'s story', (await inScene(page, 'EncounterScene', 'return s.title.text')).startsWith('THE THREE GATES'));
  await tap(page, 'Escape', 400);
  t.check('Then the master speaks', (await inScene(page, 'EncounterScene', 'return s.lines[0][0]')) === 'foe');
  await tap(page, 'Enter', 200);
  await shot(page, 'meeting');
  for (let i = 0; i < 8 && (await activeScenes(page)).includes('EncounterScene'); i++) await tap(page, 'Enter', 120);
  await scene(page, 'FightScene');
  const who = await fight(page, `return [s.p1.def.name, !!s.p1.def.ultimate, s.p1.mods.maxHp, s.p2.def.name, s.arenaId, s.timeLeft].join();`);
  t.check('Kai meets the master in their own place, without his ultimate yet', who === 'KAI,false,100,HIDEO ARAKAWA,dojo,99', who);
  await wait(page, 2300);
  await shot(page, 'fight-open');

  await live(page);
  await finish(page, 'foe');
  await scene(page, 'EncounterScene');
  await skipWords(page);
  await shot(page, 'lost');
  t.check('Losing offers another try, and an easier one', (await inScene(page, 'EncounterScene', 'return s.choices.length')) === 3);
  t.check('A loss opens nothing', (await saved(page)).campaign.cleared.length === 0);
  await tap(page, 's', 80);
  await tap(page, 'Enter');
  await live(page);
  t.check('On Easy the same master fights more gently', (await fight(page, 'return s.difficulty')) === 'easy');
  await finish(page, 'kai');
  await scene(page, 'EncounterScene');
  await wait(page, 300);
  const save = await saved(page);
  t.check('Winning is saved at once, with coins and XP', save.campaign.cleared.join() === 'japan' && save.coins >= 40, JSON.stringify([save.campaign.cleared, save.coins]));
  t.check('Road fights are not counted as arcade matches', save.stats.matches === 0);
  await skipWords(page);
  await wait(page, 300);
  await shot(page, 'won');
  await tap(page, 'Enter');
  await scene(page, 'RoadScene');
  t.check('The map moves on to the next master', (await inScene(page, 'RoadScene', 'return s.foe.id')) === 'china');
  await page.reload();
  await scene(page, 'MenuScene');
  await wait(page, 400);
  t.check('A reload keeps the road', (await inScene(page, 'MenuScene', 'return s.items[0].text')).includes('1/40'));
  await page.close();
}

async function rules(browser, url, t) {
  const page = await openGame(browser, url, t);
  const all = await order(page);
  await seed(page, all.slice(0, 3));
  await start(page, 'gatekeeper');
  const trial = (body) => fight(page, `const t = s.road.trial; ${body}`);
  // The closed gate: blows do nothing, a throw opens it.
  await trial('t.gateTimer = 100000; s.p1.x = 560; s.p2.x = 640;');
  await wait(page, 200);
  t.check('The gate closes', await trial('return t.gateClosed'));
  const full = await fight(page, 'return s.p2.hp');
  await tap(page, 'j', 500);
  t.check('A blow does not open it', (await fight(page, 'return s.p2.hp')) === full && (await trial('return t.gateClosed')));
  await shot(page, 'gate');
  await fight(page, 'const d = Math.sign(s.p2.x - s.p1.x) || 1; s.p2.x = s.p1.x + 70 * d;');
  await tap(page, 'f', 1300);
  t.check('A throw does', (await fight(page, 'return s.p2.hp')) < full && !(await trial('return t.gateClosed')), String(await fight(page, 'return s.p2.hp')));
  // A phase ends exactly on its mark, with a pause.
  await trial('t.gateTimer = 0; s.p2.hp = t.floor + 1; s.p2.setState("idle"); s.p1.setState("idle"); s.p1.x = 540; s.p2.x = 640;');
  const floor = await trial('return t.floor');
  await tap(page, 'j', 400);
  const [hp, index, pause] = await trial('return [s.p2.hp, t.index, t.pause]');
  t.check('A commander changes phase on the mark, and both fighters wait', hp === floor && index === 1 && pause > 0, JSON.stringify([hp, floor, index, pause]));
  await shot(page, 'phase');
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').road.trial.pause === 0);
  // Their own attack: said first, and open afterwards when it hits nothing.
  t.check('and says a line of their own', await fight(page, 'return s.ui.list.some((o) => o.text?.includes("remembers their feet"))'));
  await trial('t.clock = 1; t.piece.wait = 0; s.p1.x = 400; s.p2.x = 700;');
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').road.trial.piece.stage === 'tell', null, { timeout: 5000 });
  await wait(page, 200);
  const said = await fight(page, 'return s.ui.getAll ? s.ui.getAll().flatMap((o) => o.list ?? [o]).map((o) => o.text ?? "").join("|") : s.ui.list.flatMap((o) => o.list ?? [o]).map((o) => o.text ?? "").join("|")');
  t.check('An attack of their own is announced with its answer', said.includes('TURNED AWAY') && said.includes('IT IS A THROW'), said.slice(0, 300));
  await shot(page, 'tell');
  await trial('t.clock = 1; s.p1.x = 1200; s.p2.x = 200;');
  await page.waitForFunction(() => { const s = window.game.scene.getScene('FightScene'); s.road.trial.clock = 1; s.p1.x = s.p2.x > 640 ? 70 : 1200; return s.road.trial.piece.stage === 'rest'; }, null, { timeout: 9000, polling: 'raf' });
  t.check('and leaves them open when it misses', true);
  await trial('t.piece.use([]);');
  // The ground: standing hurts, jumping does not.
  const before = await trial('s.p1.x = 400; s.p2.x = 900; t.clock = 0; t.glow = 30; return s.p1.hp');
  await wait(page, 150);
  await shot(page, 'ground');
  await wait(page, 900);
  const stood = await trial('return s.p1.hp');
  t.check('Standing on the glowing ground hurts', stood < before, `${before} -> ${stood}`);
  await trial('s.p1.setState("idle"); t.clock = 0; t.glow = 34;');
  await wait(page, 320);
  await tap(page, 'w', 700);
  t.check('Jumping over it does not', (await trial('return s.p1.hp')) === stood);

  // Out of time against someone who sets a clock is always a loss.
  await seed(page, all.slice(0, 9));
  await start(page, 'france');
  t.check('France gives sixty seconds, and Kai has his ultimate and more health by now', (await fight(page, 'return [s.timeLeft > 57 && s.timeLeft <= 60, !!s.p1.def.ultimate, s.p1.mods.maxHp].join()')) === 'true,true,108');
  await fight(page, 's.p2.hp = 5; s.timeLeft = 1; s.secondFrames = 50;');
  await scene(page, 'EncounterScene');
  t.check('Time running out there is a loss, even when ahead', (await inScene(page, 'EncounterScene', 'return s.at')) === 'lost');

  // Leaving from the pause screen goes back to the map, at the same card.
  await start(page, 'france');
  await tap(page, 'Escape', 300);
  await shot(page, 'pause');
  await tap(page, 'q');
  await scene(page, 'RoadScene');
  t.check('Leaving a fight returns to the map', (await inScene(page, 'RoadScene', 'return s.foe.id')) === 'france');
  await page.close();
}

async function ending(browser, url, t) {
  const page = await openGame(browser, url, t);
  const all = await order(page);
  // The second commander wakes the First Pulse.
  await seed(page, all.slice(0, 7));
  await start(page, 'twinfang');
  await finish(page, 'kai');
  await skipWords(page);
  await wait(page, 300);
  await shot(page, 'awakened');
  t.check('The second commander gives Kai his ultimate', await inScene(page, 'EncounterScene', 'return s.awakened'));
  await tap(page, 'Enter', 500);
  t.check('Then the region closes its story', (await inScene(page, 'EncounterScene', 'return s.lines.length')) > 0);
  await shot(page, 'outro');
  // The region's last words, then however many pictures the chapter ends with.
  for (let i = 0; i < 6 && (await inScene(page, 'EncounterScene', 'return s.lines.length')) > 0; i++) await tap(page, 'Escape', 600);
  await shot(page, 'chapter-card');
  t.check('A chapter page closes it', await inScene(page, 'EncounterScene', 'return s.children.list.some((o) => o.text === "CHAPTER 2 COMPLETE")'));
  await tap(page, 'Enter');
  await scene(page, 'RoadScene');
  t.check('And the third region opens', (await inScene(page, 'RoadScene', 'return s.foe.id')) === 'india');

  await seed(page, all.slice(0, 39));
  await start(page, 'sovereign');
  await finish(page, 'kai');
  await skipWords(page);
  await wait(page, 200);
  await tap(page, 'Enter', 400);
  await shot(page, 'choice');
  t.check('The end asks one question with three answers', (await inScene(page, 'EncounterScene', 'return s.choices.length')) === 3);
  await tap(page, 's', 100);
  await tap(page, 'Enter', 700);
  await shot(page, 'ending');
  await tap(page, 'Escape', 500);
  await shot(page, 'end');
  const { campaign } = await saved(page);
  t.check('The answer is saved', campaign.ending === 'share' && campaign.cleared.length === 40, JSON.stringify([campaign.ending, campaign.cleared.length]));
  await tap(page, 'Enter');
  await scene(page, 'RoadScene');
  await wait(page, 300);
  await shot(page, 'map-done');
  // Every region of the map, on foot.
  for (let i = 0; i < 9; i++) {
    await tap(page, 'w', 260);
    await shot(page, `region-${9 - i}`);
  }
  t.check('Every region can be visited', (await inScene(page, 'RoadScene', 'return s.region')) === 0);
  await page.close();
}

/** Each of the forty fights runs, with its own CPU against Kai's stand-in, and leaves nothing behind. */
async function everyone(browser, url, t) {
  const page = await openGame(browser, url, t);
  const all = await order(page);
  await seed(page, all);
  const textures = () => page.evaluate(() => window.game.textures.getTextureKeys().filter((k) => k.startsWith('road:') || k.startsWith('arena-road:')).length);
  let most = 0;
  const bad = [];
  for (const id of all) {
    await page.evaluate((k) => window.game.scene.getScenes(true)[0].scene.start('EncounterScene', { id: k, at: 'before' }), id);
    await page.waitForFunction((k) => { const s = window.game.scene.getScene('EncounterScene'); return s.sys.isActive() && s.foe?.id === k; }, id, { timeout: 30000 });
    if (process.env.SHOTS) { await wait(page, 700); await shot(page, `meet-${id}`); }
    await start(page, id, false);
    await fight(page, 's.p1.x = 520; s.p2.x = 720; s.energy.add(s.p2, 100); s.__h = 0;');
    await wait(page, 1100);
    await shot(page, `fight-${id}`);
    const ok = await fight(page, 'return s.phase !== "intro" && s.p2.def.artKey === "road:" + s.foe.id && Number.isFinite(s.p1.x + s.p2.x + s.p1.hp + s.p2.hp)');
    if (!ok) bad.push(id);
    most = Math.max(most, await textures());
  }
  t.check('All forty fights run', bad.length === 0, bad.join());
  t.check('Only one fighter and one place are kept in memory', most <= 9, `${most} textures`);
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await seed(page, []);
  await inScene(page, 'MenuScene', 's.refreshMenu()');
  const at = await inScene(page, 'MenuScene', 'const i = s.items[0]; return [i.x, i.y]');
  await tapGame(page, ...at);
  await scene(page, 'RoadScene');
  await wait(page, 400);
  await shot(page, 'phone-map');
  await page.evaluate(() => window.game.scene.getScene('RoadScene').scene.start('EncounterScene', { id: 'china', at: 'before' }));
  await scene(page, 'EncounterScene');
  const long = await page.evaluate(async () => {
    const { REGIONS, ENDINGS, FAREWELL } = await import('/src/road/index.ts');
    const d = window.game.scene.getScene('EncounterScene').dialogue;
    const said = [...REGIONS.flatMap((r) => [r.intro, r.outro, ...[...r.masters, r.boss].flatMap((f) => [f.before, f.after, [['foe', f.lost]]])]), ...ENDINGS.map((e) => e.lines), FAREWELL].flat();
    return [said.length, said.filter(([, text]) => { d.say('X', '#ffffff', text); d.finish(); return d.line.y + d.line.height > d.frame.y + d.frame.h; }).map(([, text]) => text)];
  });
  t.check('Phone: every line of the road fits its box', long[1].length === 0, `${long[0]} lines ${long[1].join(' | ')}`);
  await page.evaluate(() => window.game.scene.getScene('EncounterScene').scene.start('RoadScene', {}));
  await scene(page, 'RoadScene');
  await tapGame(page, 488, 430);
  await wait(page, 200);
  t.check('Phone: a tap picks a card', (await inScene(page, 'RoadScene', 'return s.foe.id')) === 'china');
  await tapKey(page, 'Enter');
  await scene(page, 'EncounterScene');
  await wait(page, 700);
  await shot(page, 'phone-meeting');
  await tapKey(page, 'Escape');
  await wait(page, 300);
  await tapKey(page, 'Escape');
  await live(page);
  await wait(page, 500);
  await shot(page, 'phone-fight');
  await finish(page, 'foe');
  await scene(page, 'EncounterScene');
  await wait(page, 500);
  await tapKey(page, 'Escape');
  await wait(page, 300);
  await shot(page, 'phone-lost');
  const y = await inScene(page, 'EncounterScene', 'return s.choiceTexts[0].y');
  await tapGame(page, 640, y);
  await live(page);
  t.check('Phone: a tap tries again', (await fight(page, 'return s.foe.id')) === 'china');
  await finish(page, 'kai');
  await scene(page, 'EncounterScene');
  await wait(page, 500);
  await tapKey(page, 'Escape');
  await wait(page, 400);
  await shot(page, 'phone-won');
  await tapGame(page, 640, await inScene(page, 'EncounterScene', 'return s.choiceTexts[0].y'));
  await scene(page, 'RoadScene');
  t.check('Phone: the victory is saved', (await saved(page)).campaign.cleared.join() === 'china');
  await page.context().close();
}

/**
 * The whole road from a new save to the ending: the map, every word, and every fight really fought, with the CPU playing
 * Kai. Only the clock is cheated: the fights run many steps to a frame.
 */
async function journey(browser, url, t) {
  const page = await openGame(browser, url, t);
  const all = await order(page);
  await seed(page, [], 'easy');
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('RoadScene', {}));
  const done = await page.evaluate(async (ids) => {
    const { EnemyAI } = await import('/src/systems/EnemyAI.ts');
    const { scene } = window.game;
    const key = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, keyCode: { Enter: 13, Escape: 27 }[code] }));
    const fights = {};
    let odd = '';
    const until = performance.now() + 100000;
    let fought = null;
    while (performance.now() < until) {
      await new Promise((r) => setTimeout(r, 30));
      const s = scene.getScenes(true)[0];
      if (!s) continue;
      const name = s.scene.key;
      if (name === 'RoadScene' && !s.leaving) {
        if (window.zaikora.profile.save.campaign.cleared.length === ids.length) break;
        s.enter();
      } else if (name === 'EncounterScene' && !s.leaving) {
        if (s.lines.length) key('Escape');
        else if (s.choices.length) s.pick(0);
      } else if (name === 'FightScene') {
        if (fought !== s.road) {
          fought = s.road;
          fights[s.foe.id] = (fights[s.foe.id] ?? 0) + 1;
          s.demoAI = new EnemyAI(s.p1, s.p2, 2, { energy: (f) => s.energy.get(f), projectiles: () => s.combat.projectiles, timeLeft: () => s.timeLeft });
          if (Object.keys(fights).length !== ids.indexOf(s.foe.id) + 1) odd ||= s.foe.id;
        }
        for (let i = 0; i < 900 && s.phase !== 'matchOver'; i++) s.step();
      }
    }
    return { fights, odd, save: window.zaikora.profile.save.campaign };
  }, all);
  const tries = Object.values(done.fights).reduce((a, b) => a + b, 0);
  t.check('The whole road can be walked, in order, from a new save to an ending', done.save.cleared.length === 40 && done.save.ending === 'preserve' && !done.odd, `${done.save.cleared.length} won in ${tries} fights ${done.odd} ${done.save.ending}`);
  await page.close();
}

/** Signed in, with the real server and database behind it (needs TEST_MONGODB_URI). */
async function account(browser, url, t, server) {
  if (!server.api) return;
  const page = await openGame(browser, url, t);
  const who = `road${Date.now() % 1e8}`;
  const made = await page.evaluate(async (name) => {
    const { profile } = window.zaikora;
    const r = await profile.register(name, 'hunter22');
    for (const step of ['stranger', 'duel', 'chamber', 'warning']) await profile.advanceStory(step);
    return r;
  }, who);
  // The last act of Chapter 1, with a server that takes three seconds.
  await page.route('**/api/story/advance', async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('StoryScene', { at: 'warning' }));
  await scene(page, 'StoryScene');
  await wait(page, 300);
  await page.keyboard.press('Escape');
  const told = await page.waitForFunction(() => window.game.scene.getScene('StoryScene').hint.text === 'Saving…', null, { timeout: 2500 }).then(() => true, () => false);
  const closed = await page.waitForFunction(() => window.zaikora.profile.save.story.step === 'done', null, { timeout: 8000 }).then(() => true, () => false);
  t.check('Chapter 1 says it is saving when the server is slow, then goes on', told && closed);
  await page.waitForFunction(() => window.game.scene.getScene('StoryScene').menu, null, { timeout: 8000 });
  // A sleeping server: its answer is held back until the card has been seen.
  let wake;
  const awake = new Promise((r) => (wake = r));
  await page.route('**/api/road/clear', async (route) => {
    await awake;
    await route.continue();
  });
  await start(page, 'japan');
  await finish(page, 'kai');
  await skipWords(page);
  const says = (text) => page.waitForFunction((w) => window.game.scene.getScene('EncounterScene').panel.some((o) => o.text === w), text, { timeout: 5000 }).then(() => true, () => false);
  const waiting = (await says('Saving…')) && (await inScene(page, 'EncounterScene', 'return s.choices.length')) === 1;
  await shot(page, 'saving');
  wake();
  t.check('The reward shows at once while a slow server is still saving, and then says it is saved', waiting && (await says('Saved')));
  await page.reload();
  await scene(page, 'MenuScene');
  await wait(page, 400);
  const label = await inScene(page, 'MenuScene', 'return s.items[0].text');
  const back = await page.evaluate(() => [window.zaikora.profile.username, window.zaikora.profile.save.campaign.cleared.join(), window.zaikora.profile.save.coins]);
  t.check('Signed in: a victory reaches the server and is there after a reload', made.ok && label.includes('1/40') && back[0] === who && back[1] === 'japan' && back[2] === 140 /* and 100 for finishing Chapter 1 */, JSON.stringify([label, ...back]));
  await page.close();
}

// Separate suites, so that they can run side by side.
const suite = (name, ...parts) => async (browser, url, server) => {
  const t = new Suite(name);
  for (const part of parts) await part(browser, url, t, server);
  return t;
};
export const run = suite('road', firstSteps, phone);
export const fights = suite('road-fights', rules);
export const end = suite('road-end', ending, account);
export const walk = suite('road-walk', journey);
export const all = suite('road-all', everyone);
