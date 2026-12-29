// Challenges in the real game: a lesson from the board to its reward, a survival run that carries its wounds, leaving, and a phone.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/challenge-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const words = (page) => inScene(page, 'ChallengeScene', "return s.children.list.filter((o) => o.text).map((o) => o.text).join(' | ')");
const board = (page) => inScene(page, 'JourneyScene', "return s.shown.filter((o) => o.text).map((o) => o.text).join(' | ')");

/** Along the board with real keys, to the challenge with this id. */
async function walkTo(page, id) {
  const to = await page.evaluate(async (id) => (await import('/shared/progression.js')).challenges(window.zaikora.profile.save).findIndex((c) => c.id === id), id);
  for (let i = 0; i < 30; i++) {
    const at = await inScene(page, 'JourneyScene', 'return s.picked;');
    if (at === to) return;
    await tap(page, to - at >= 3 ? 's' : to > at ? 'd' : 'a', 80);
  }
  throw new Error(`Cannot reach ${id}`);
}

/** The fight ends now, with this much health left. */
async function end(page, won, health) {
  await scene(page, 'FightScene');
  await inScene(page, 'FightScene', `
    s.phase = 'fight'; s.phaseTimer = 0;
    ${health ? `s.p1.hp = Math.round(s.p1.mods.maxHp * ${health});` : ''}
    const f = ${won ? 's.p2' : 's.p1'}; f.hp = 0; f.setState('ko');`);
  await scene(page, 'ChallengeScene');
  await wait(page, 150);
}

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', "profile.save.story.step = 'done'; for (const id of ['japan', 'china', 'korea', 'gatekeeper']) profile.clearRoad(id); profile.persistGuest(); s.scene.start('JourneyScene');");
  await scene(page, 'JourneyScene');
  await tap(page, 'Tab', 200);
  const list = await board(page);
  t.check('The board lists what is open and how to open the rest', ['Lesson: Change', 'Survival', 'Three Gates Cup', 'Finish the lesson before', 'Defeat three commanders'].every((w) => list.includes(w)), list.slice(0, 200));
  await shot(page, 'board');
  await tap(page, 'd', 80);
  await tap(page, 'Enter', 300);
  t.check('A closed one does not begin', await page.evaluate(() => window.game.scene.isActive('JourneyScene')));
  await tap(page, 'a', 80);
  await tap(page, 'Enter');
  await scene(page, 'ChallengeScene');
  t.check('It says who is waiting and what to do', /LESSON: CHANGE.*DEVRAN.*THE WARD.*FIGHT/.test(await words(page)), await words(page));
  await shot(page, 'lesson');
  await tap(page, 'Enter');
  await scene(page, 'FightScene');
  t.check('The lesson has its rule', (await inScene(page, 'FightScene', "return [s.foe.id, s.road.trial.active.map((r) => r.k).join(), s.arenaId].join('|')")) === 'devranChange|ward|dojo');
  await wait(page, 700);
  await shot(page, 'lesson-fight');
  await end(page, false);
  t.check('Lost: his advice, and another try', /NOT YET.*switch.*AGAIN.*LEAVE/.test(await words(page)), await words(page));
  t.check('and nothing is paid', (await inScene(page, 'ChallengeScene', 'return JSON.stringify(profile.save.challenges)')) === '{}');
  await shot(page, 'lost');
  await tap(page, 'Enter');
  await end(page, true);
  const won = await words(page);
  t.check('Won: the reward is on the card', /WELL FOUGHT/.test(won) && won.includes('+60 XP  +40 coins'), won);
  await shot(page, 'won');
  await tap(page, 'Enter');
  await scene(page, 'JourneyScene');
  t.check('Back on the board the next lesson is open', (await board(page)).includes('Lesson: Take Hold | OPEN'), (await board(page)).slice(0, 220));

  // Survival: the wounds come along, a quarter heals.
  await walkTo(page, 'survival');
  await tap(page, 'Enter');
  await scene(page, 'ChallengeScene');
  t.check('Survival begins at full health', /SURVIVAL.*FIGHT 1.*HEALTH 100%/.test(await words(page)), await words(page));
  await tap(page, 'Enter');
  await end(page, true, 0.4);
  t.check('After a victory at 40% the next fight starts with 70%', /FIGHT 2.*HEALTH 70%/.test(await words(page)), await words(page));
  await shot(page, 'survival');
  await tap(page, 'Enter');
  await scene(page, 'FightScene');
  t.check('and it really does', (await inScene(page, 'FightScene', 'return Math.round(100 * s.p1.hp / s.p1.mods.maxHp)')) === 70, String(await inScene(page, 'FightScene', 'return s.p1.hp + "/" + s.p1.mods.maxHp')));
  await wait(page, 600);
  await shot(page, 'survival-fight');
  await end(page, true, 0.9);
  await tap(page, 'Enter');
  await end(page, true, 0.9);
  t.check('The third victory pays its tier', (await words(page)).includes('+80 XP  +50 coins'), await words(page));
  await tap(page, 'Enter');
  await end(page, false);
  t.check('A defeat ends the run and keeps the best', /THE RUN ENDS.*3 IN A ROW      BEST 3/.test(await words(page)), await words(page));
  await shot(page, 'survival-end');
  await tap(page, 'Enter');
  await scene(page, 'FightScene');
  t.check('Again starts from the first fight, at full health', (await inScene(page, 'FightScene', "return [s.run.won, s.p1.hp === s.p1.mods.maxHp].join()")) === '0,true');
  await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0;");
  await tap(page, 'Escape', 250);
  await tap(page, 'q', 900);
  await scene(page, 'JourneyScene');
  t.check('Leaving a fight goes back to the challenges', (await inScene(page, 'JourneyScene', 'return s.page')) === 1);

  // The road itself is as it was.
  await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('FightScene', { road: 'japan' }));
  await scene(page, 'FightScene');
  t.check('A road fight after it carries nothing over', (await inScene(page, 'FightScene', 'return [s.run, s.p1.hp === s.p1.mods.maxHp].join()')) === ',true');
  await page.reload();
  await scene(page, 'MenuScene');
  t.check('After a reload the results are still there', (await inScene(page, 'MenuScene', 'return JSON.stringify(profile.save.challenges)')) === '{"lesson1":1,"survival":3}', await inScene(page, 'MenuScene', 'return JSON.stringify(profile.save.challenges)'));
  // Everyone off the road, and one of each kind, can be shown and fought.
  await inScene(page, 'MenuScene', 'profile.save.challenges = { lesson1: 1, lesson2: 1, lesson3: 1 };');
  for (const [id, foes] of [['shrine', ['echo']], ['lesson2', ['devranHold']], ['lesson3', ['devranAnswer']], ['cup1', ['japan', 'china', 'korea']]]) {
    await page.evaluate(([id, foes]) => window.game.scene.getScenes(true)[0].scene.start('ChallengeScene', { run: { id, foes, won: 0, health: 1 } }), [id, foes]);
    await scene(page, 'ChallengeScene');
    await shot(page, id);
    await tap(page, 'Enter');
    await scene(page, 'FightScene');
    await wait(page, 500);
    if (id === 'shrine') await shot(page, 'shrine-fight');
    t.check(`${id} is fought`, (await inScene(page, 'FightScene', 'return s.foe.id')) === foes[0]);
  }
  await page.close();
}

/** A fusion trial: shut, then opened by the fusion, and answered with the real keys. */
async function trials(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', "profile.save.story.step = 'done'; profile.save.styles.fusions = ['coiledDragon']; profile.persistGuest(); s.scene.start('JourneyScene', { page: 1 });");
  await scene(page, 'JourneyScene');
  const list = await board(page);
  t.check('The trial of a known fusion is open, the other says what it needs', /Trial: Coiled Dragon \| OPEN/.test(list) && list.includes('Discover Monsoon Wheel'), list.slice(0, 420));
  await shot(page, 'trials-board');
  await tap(page, 'd', 80);
  await tap(page, 's', 80);
  await tap(page, 'Enter');
  await scene(page, 'ChallengeScene');
  t.check('It is The Echo again, with its one rule', /TRIAL: COILED DRAGON.*THE ECHO.*JOINED PATHS/.test(await words(page)), await words(page));
  await tap(page, 'Enter');
  await scene(page, 'FightScene');
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').phase === 'fight', null, { timeout: 30000 });
  await inScene(page, 'FightScene', 's.ai.getInput = () => ({});');
  await wait(page, 300);
  await shot(page, 'trial-rule');
  t.check('Closed at first', await inScene(page, 'FightScene', 'return s.road.trial.fortified && s.p1.fusions.length === 1'));
  await inScene(page, 'FightScene', "s.p1.x = 560; s.p2.x = 640; s.energy.add(s.p1, 100); s.p1.equip(['karate', 'capoeira', 'kalaripayattu'], true);");
  // Heavy, back one slot to Kalaripayattu, special: on the steps a quick player would press them.
  await inScene(page, 'FightScene', `
    const poll = s.controls.poll.bind(s.controls);
    let n = 0, at = -1;
    s.controls.poll = () => {
      const i = { ...poll() };
      n++;
      if (n === 5) i.heavy = true;
      if (at < 0 && s.p1.moveLanded) { at = n; i.stylePrev = true; }
      if (at > 0 && (n === at + 4 || n === at + 8)) i.special = true;
      return i;
    };`);
  await page.waitForFunction(() => window.game.scene.getScene('FightScene').road?.trial.open > 0, null, { timeout: 8000 }).catch(() => {});
  t.check('Coiled Dragon opens the way', await inScene(page, 'FightScene', 'return s.road.trial.open > 0'), await inScene(page, 'FightScene', 'return s.p1.state + " " + s.p1.move?.id + " " + s.p1.style.id'));
  await shot(page, 'trial-open');
  await end(page, true);
  t.check('Won: the reward', (await words(page)).includes('+150 XP  +100 coins  +2 shards'), await words(page));
  await page.context().close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', "profile.save.story.step = 'done'; s.scene.start('JourneyScene');");
  await scene(page, 'JourneyScene');
  await tapKey(page, 'Tab');
  await wait(page, 200);
  await shot(page, 'phone-board');
  await tapGame(page, 240, 208);
  await scene(page, 'ChallengeScene');
  await wait(page, 200);
  await shot(page, 'phone-lesson');
  await tapGame(page, 495, 513);
  await scene(page, 'FightScene');
  t.check('Phone: two taps begin a lesson', (await inScene(page, 'FightScene', 'return s.foe.id')) === 'devranChange');
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('challenges');
  await desk(browser, url, t);
  await trials(browser, url, t);
  await phone(browser, url, t);
  return t;
}
