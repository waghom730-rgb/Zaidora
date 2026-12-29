// Chapter 1 from the main menu to the end, with real key presses for everything but the blows of the duel.
import { Suite, activeScenes, openGame, tap, wait } from './harness.mjs';

const step = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')).story.step);
const isScene = (page, k) => page.waitForFunction((s) => window.game.scene.isActive(s), k, { timeout: 30000 });
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/story-${name}.png` });
};
const line = (page) => page.evaluate(() => { const s = window.game.scene.getScene('StoryScene'); return s.lines[s.index]?.beat.text ?? ''; });
/** Waits until the story plays the given act (or, for 'done', shows its closing menu). */
async function act(page, at) {
  await page.waitForFunction((a) => { const s = window.game.scene.getScene('StoryScene'); return s.sys.isActive() && s.at === a && (s.menu || s.index >= 0); }, at, { timeout: 30000 });
  await wait(page, 600);
}
/** Reads on until the line that begins with `text` is up, and finishes typing it. */
async function readTo(page, text) {
  for (let i = 0; i < 40; i++) {
    if ((await line(page)).startsWith(text)) return tap(page, 'Enter', 120);
    await tap(page, 'Enter', 90);
  }
  throw new Error(`Never reached "${text}"`);
}
const duel = (page) => page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); return { index: s.duel?.index, progress: s.duel?.progress, phase: s.phase, hp: s.p2.hp, style: s.p1.style.id }; });
const live = (page) => page.waitForFunction(() => { const s = window.game.scene.getScene('FightScene'); return s.sys.isActive() && s.phase === 'fight'; }, null, { timeout: 30000 });

export async function run(browser, url) {
  const t = new Suite('story');
  const page = await openGame(browser, url, t);
  await tap(page, 'Enter');
  await act(page, 'new');
  await shot(page, '1-seals');
  await readTo(page, 'For generations');
  await shot(page, '1-crack');
  await readTo(page, 'Your fists are strong');
  await wait(page, 300);
  await shot(page, '1-village');
  await readTo(page, 'One is enough');
  await tap(page, 'Enter');
  await act(page, 'stranger');
  t.check('Act 1 is saved when it ends', (await step(page)) === 'stranger', await step(page));
  await readTo(page, 'Under your shrine');
  await shot(page, '2-stranger');
  await readTo(page, 'If you want the shrine');
  await wait(page, 520);
  await shot(page, '2-clash');
  await wait(page, 1500);
  const x = await page.evaluate(() => window.game.scene.getScene('StoryScene').actors.kai.show.fighters[0].x);
  t.check('Kai is thrown back to where he stood', Math.round(x) === 390, String(x));

  // Closing the browser goes back to the start of the act.
  await page.reload();
  await isScene(page, 'MenuScene');
  await wait(page, 500);
  await tap(page, 'Enter');
  await act(page, 'stranger');
  t.check('Reloading continues at the saved act', (await line(page)).startsWith('That evening'));
  await tap(page, 'Escape');
  await act(page, 'duel');
  await readTo(page, 'You followed me');
  await wait(page, 300);
  await shot(page, '3-ruins');
  await tap(page, 'Escape');
  await isScene(page, 'FightScene');
  await live(page);
  await wait(page, 300);
  await shot(page, '3-duel');
  const who = await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); return [s.p1.def.name, s.p1.def.styles.length, s.p2.def.id].join(); });
  t.check('Kai fights the stranger with all three martial arts', who === 'KAI,3,stranger', who);

  // Real blows: he stands still while Kai walks up and lands five.
  await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); s.makeAI = () => ({ getInput: () => ({ ...s.idleInput }), reset() {}, readOf: () => 0 }); s.idleInput = Object.fromEntries(Object.keys(s.ai.getInput()).map((k) => [k, false])); s.ai = s.makeAI(); s.p2.x = s.p1.x + 110; });
  for (let i = 0; i < 25 && (await duel(page)).index === 0; i++) {
    await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); if (s.p2.state === 'idle') s.p2.x = s.p1.x + 100; });
    await tap(page, 'j', 330);
  }
  t.check('Landing five hits passes the first exchange', (await duel(page)).index === 1, JSON.stringify(await duel(page)));
  t.check('His health comes back for the next exchange', (await duel(page)).hp === 100, String((await duel(page)).hp));

  // Losing: Kai gets a line of advice and starts again from the same exchange.
  await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); s.p1.hp = 0; s.p1.setState('ko'); });
  await act(page, 'duel');
  t.check('Losing gives advice for that exchange', (await line(page)).startsWith('I need to stop walking'), await line(page));
  await shot(page, '3-lost');
  await tap(page, 'Escape');
  await isScene(page, 'FightScene');
  await live(page);
  t.check('The duel goes on from the same exchange', (await duel(page)).index === 1);

  // On to the last exchange. One martial art is not enough to end it.
  await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    s.duel.next(); s.duel.next(); s.duel.next(); s.startExchange(s.duel);
    s.makeAI = () => null;
    s.idleInput = Object.fromEntries(Object.keys(s.ai.getInput()).map((k) => [k, false]));
    s.ai = { getInput: () => ({ ...s.idleInput }), reset() {}, readOf: () => 0 };
    s.p2.hp = 31;
  });
  // Paced: he sees through a rush.
  const strike = async (n) => {
    for (let i = 0; i < n && (await duel(page)).phase === 'fight'; i++) {
      await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); if (s.p2.isActionable()) s.p2.x = s.p1.x + 100; });
      await tap(page, 'j', 900);
    }
  };
  await strike(5);
  const one = await duel(page);
  t.check('With one martial art he stays at 30 health and fights on', one.phase === 'fight' && one.hp === 30, JSON.stringify(one));
  await wait(page, 500);
  await tap(page, 'e', 500);
  await shot(page, '3-last');
  await strike(8);
  const two = await duel(page);
  t.check('With a second one, but no special, he still fights on', two.phase === 'fight' && two.hp === 30 && two.progress === 2, JSON.stringify(two));
  for (let i = 0; i < 8 && (await duel(page)).phase === 'fight'; i++) {
    await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); s.energy.add(s.p1, 100); if (s.p2.isActionable()) s.p2.x = s.p1.x + 100; });
    await tap(page, 'l', 900);
  }
  const three = await duel(page);
  t.check('With a special the duel ends, and he is not knocked out', three.phase === 'matchOver' && three.hp === 30, JSON.stringify(three));
  await wait(page, 500);
  await shot(page, '3-pulse');

  // The scene object is reused: take the stand-in opponent out again.
  await page.evaluate(() => { delete window.game.scene.getScene('FightScene').makeAI; });
  await act(page, 'chamber');
  t.check('Winning is saved', (await step(page)) === 'chamber', await step(page));
  await shot(page, '4-withdraw');
  await readTo(page, 'Kalaripayattu.');
  await wait(page, 900);
  await shot(page, '4-chamber');
  await tap(page, 'Escape');
  await act(page, 'warning');
  await readTo(page, 'A young fighter');
  await shot(page, '5-order');
  await readTo(page, 'Now I think');
  await shot(page, '5-road');
  await tap(page, 'Enter');
  await act(page, 'done');
  t.check('The chapter is saved as finished', (await step(page)) === 'done', await step(page));
  await wait(page, 500);
  await shot(page, '6-end');

  t.check('The road comes next', await page.evaluate(() => window.game.scene.getScene('StoryScene').choices()[0].label === 'CHAPTER 1:  THE THREE GATES'));
  await tap(page, 's', 100);
  await tap(page, 'Enter');
  await isScene(page, 'FightScene');
  t.check('Only the rematch is running', (await activeScenes(page)).join() === 'FightScene', (await activeScenes(page)).join());
  const matches = await page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')).stats.matches);
  t.check('Story duels are not counted as arcade matches', matches === 0, String(matches));
  await live(page);
  await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); s.p1.hp = 0; s.p1.setState('ko'); });
  await act(page, 'done');
  await tap(page, 's', 100);
  await tap(page, 's', 100);
  await tap(page, 'Enter');
  await act(page, 'new');
  await tap(page, 'Escape');
  await act(page, 'stranger');
  t.check('Playing the chapter again does not undo the save', (await step(page)) === 'done', await step(page));
  await page.close();
  return t;
}
