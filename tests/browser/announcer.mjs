// The arena's voice in a real match: every call at its moment, really played, and silent when the game is muted.
import { Suite, installHooks, openGame, pickMenu, place, tap, wait, waitForFight } from './harness.mjs';

export async function run(browser, url) {
  const t = new Suite('announcer');
  const page = await openGame(browser, url, t);
  await page.evaluate(async () => {
    const { announcer } = await import('/src/systems/announcer.ts');
    window.__calls = [];
    window.__played = [];
    const call = announcer.call.bind(announcer);
    announcer.call = (c) => { if (c) window.__calls.push(c); call(c); };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const p = play.call(this);
      p.then(() => window.__played.push(this.src.split('/').pop()), (e) => window.__played.push(`refused: ${e.message}`));
      return p;
    };
  });
  const calls = () => page.evaluate(() => window.__calls.splice(0).join());
  const until = (n) => page.waitForFunction((k) => window.__calls.length >= k, n, { timeout: 40000 });
  await pickMenu(page, 'VERSUS');
  await tap(page, 'Enter', 700);
  await tap(page, 'd', 150);
  await tap(page, 'Enter');
  await page.waitForFunction(() => window.game.scene.isActive('FightScene'), null, { timeout: 30000 });
  await waitForFight(page);
  await installHooks(page);
  let c = await calls();
  t.check('"Round one", then "Fight"', c === 'round1,fight', c);
  const played = await page.evaluate(() => window.__played.join());
  t.check('The recordings really play', played === 'round1.mp3,fight.mp3', played);

  const knock = async (who) => {
    await place(page, 600, 700);
    await page.evaluate((w) => {
      const s = window.game.scene.getScene('FightScene');
      s.p1.hp = w === 'p1' ? 0 : 60;
      s.p2.hp = w === 'p2' ? 0 : 60;
      s[w].setState('knockdown');
      s.endRound('ko');
    }, who);
  };
  await knock('p2');
  await until(2);
  c = await calls();
  t.check('"K.O.", then "You win"', c === 'ko,youWin', c);
  await until(2);
  c = await calls();
  t.check('"Round two", then "Fight"', c === 'round2,fight', c);
  await waitForFight(page);
  // Muted: called, but not heard.
  await page.evaluate(() => (window.__played.length = 0));
  await tap(page, 'm', 100);
  await knock('p1');
  await until(2);
  c = await calls();
  t.check('"K.O.", then "You lose", and with the sound off nothing plays', c === 'ko,youLose' && (await page.evaluate(() => window.__played.length)) === 0, c);
  await tap(page, 'm', 100);
  await until(2);
  c = await calls();
  t.check('"Final round" when both need one more', c === 'finalRound,fight', c);
  await waitForFight(page);
  await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    s.p1.hp = s.p2.hp = 50;
    s.endRound('time');
  });
  await until(2);
  c = await calls();
  t.check('"Time is up", then "Draw game"', c === 'timeUp,draw', c);
  await wait(page, 200);
  await page.close();
  return t;
}
