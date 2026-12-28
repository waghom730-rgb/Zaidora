// The story from the main menu to the end of the chapter, with real key presses.
import { Suite, activeScenes, openGame, tap, wait } from './harness.mjs';

const story = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')).story);
const isScene = (page, k) => page.waitForFunction((s) => window.game.scene.isActive(s), k, { timeout: 30000 });
const beat = (page) => page.evaluate(() => window.game.scene.getScene('StoryScene').index);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/story-${name}.png` });
};
/** Reads one line: the first press finishes it, the second moves on. */
async function read(page) {
  await tap(page, 'Enter', 60);
  await tap(page, 'Enter', 120);
}
/** Ends the duel by setting one side's health to nothing, round after round. */
async function endDuel(page, loser) {
  for (let r = 1; r <= 2; r++) {
    await page.waitForFunction((n) => { const s = window.game.scene.getScene('FightScene'); return s.sys.isActive() && s.phase === 'fight' && s.round === n; }, r, { timeout: 30000 });
    if (r === 1) await shot(page, `duel-${loser}`);
    await page.evaluate((l) => { const s = window.game.scene.getScene('FightScene'); s[l].hp = 0; s[l].setState('ko'); s.endRound('ko'); }, loser);
  }
  await isScene(page, 'StoryScene');
  await wait(page, 700);
}

export async function run(browser, url) {
  const t = new Suite('story');
  const page = await openGame(browser, url, t);
  await shot(page, 'menu');
  await tap(page, 'Enter');
  await isScene(page, 'StoryScene');
  await wait(page, 900);
  for (let i = 1; i <= 4; i++) {
    await tap(page, 'Enter', 700); // finish the line
    await shot(page, `opening-${i}`);
    if (i < 4) await tap(page, 'Enter', 300);
  }
  t.check('The opening has four pictures', (await beat(page)) === 3, `at ${await beat(page)}`);
  await tap(page, 'Enter');
  await isScene(page, 'HeroSelectScene');
  await wait(page, 700);
  await shot(page, 'heroes');
  await tap(page, 'd', 200); // Mira
  await tap(page, 'Enter', 250);
  await tap(page, 'd', 200); // Kalaripayattu
  await shot(page, 'base');
  await tap(page, 'Enter', 250);
  t.check('Nothing is saved before the permanent choice is confirmed', (await story(page)).step === 'new');
  await shot(page, 'confirm');
  await tap(page, 'Escape', 200);
  await tap(page, 'Enter', 200);
  await tap(page, 'Enter');
  await isScene(page, 'StoryScene');
  await wait(page, 700);
  t.check('Mira and Kalaripayattu are saved', JSON.stringify(await story(page)) === '{"hero":"mira","base":"kalaripayattu","step":"arrival"}', JSON.stringify(await story(page)));
  for (let i = 0; i < 4; i++) await read(page);
  await wait(page, 2200);
  await shot(page, 'arrival');
  await tap(page, 'Escape'); // skip the rest
  await isScene(page, 'FightScene');
  const names = await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); return [s.p1.def.name, s.p1.style.id, s.p2.def.name, s.p2.style.id].join(); });
  t.check('The duel is Mira (Kalaripayattu) against the master (Karate)', names === 'MIRA,kalaripayattu,THE MASTER,karate', names);

  await endDuel(page, 'p1');
  t.check('Losing gives a line of advice and keeps the save at the duel', (await story(page)).step === 'duel');
  await shot(page, 'lost');
  await tap(page, 'Escape');
  await isScene(page, 'FightScene');

  // Closing the browser during the fight costs only the fight.
  await page.reload();
  await isScene(page, 'MenuScene');
  await wait(page, 500);
  await tap(page, 'Enter');
  await isScene(page, 'StoryScene');
  await wait(page, 600);
  await tap(page, 'Escape');
  await isScene(page, 'FightScene');
  await endDuel(page, 'p2');
  t.check('Winning is saved at once', (await story(page)).step === 'teaching');
  for (let i = 0; i < 3; i++) await read(page);
  await wait(page, 700);
  await shot(page, 'learned');
  t.check('Karate is learned', await page.evaluate(() => window.game.scene.getScene('StoryScene').card.visible));
  await tap(page, 'Escape', 700);
  t.check('The story is saved to its current end', (await story(page)).step === 'done');
  await shot(page, 'end');
  await tap(page, 'Enter');
  await isScene(page, 'FightScene');
  const styles = await page.evaluate(() => window.game.scene.getScene('FightScene').p1.def.styles.join());
  t.check('The rematch adds Karate', styles === 'kalaripayattu,karate', styles);
  const matches = await page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')).stats.matches);
  t.check('Story duels are not counted as arcade matches', matches === 0, String(matches));
  t.check('Only the fight is running', (await activeScenes(page)).join() === 'FightScene', (await activeScenes(page)).join());
  await page.close();
  return t;
}
