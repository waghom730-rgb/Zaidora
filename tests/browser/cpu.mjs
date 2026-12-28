// The real CPU opponent in the real fight scene (the other suites replace it with a stand-in).
import { Suite, openGame, tap, wait, waitForFight } from './harness.mjs';

export async function run(browser, url) {
  const t = new Suite('cpu');
  const page = await openGame(browser, url, t);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('FightScene', { difficulty: 'hard', player: 'kaen' }));
  await waitForFight(page);
  await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    s.p1.mods.maxHp = s.p1.hp = 900; // outlast the round so there's time to show a habit
    s.p2.mods.maxHp = s.p2.hp = 900;
    window.__cpu = { states: new Set(), moves: new Set() };
    const step = s.step.bind(s);
    s.step = () => {
      step();
      window.__cpu.states.add(s.p2.state);
      if (s.p2.move) window.__cpu.moves.add(s.p2.move.id);
    };
  });
  const habit = () => page.evaluate(() => window.game.scene.getScene('FightScene').ai.reads.habit('neutral', 'jab'));
  const before = await habit();
  await page.keyboard.down('d');
  for (let i = 0; i < 45; i++) await tap(page, 'j', 160);
  await page.keyboard.up('d');
  const after = await habit();
  const seen = await page.evaluate(() => ({ states: [...window.__cpu.states], moves: [...window.__cpu.moves] }));
  t.check('the CPU learns that the player keeps jabbing', before === 0 && after > 0.4, `${before} → ${after.toFixed(2)}`);
  const defence = seen.states.filter((x) => ['block', 'blockstun', 'parry', 'backdash'].includes(x));
  t.check('it both defends and attacks', defence.length > 0 && seen.moves.length >= 1, `${defence.join(', ')} | ${seen.moves.join(', ')}`);
  const clock = await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    return [s.ai.ctx.timeLeft(), s.timeLeft];
  });
  t.check('it can see the round clock', clock[0] === clock[1] && clock[0] > 0, clock.join(' / '));

  await page.evaluate(() => window.game.scene.getScene('FightScene').endRound('time'));
  await waitForFight(page, 2);
  t.check('it still remembers in round 2', (await habit()) > 0.4, (await habit()).toFixed(2));
  await page.evaluate(() => window.game.scene.getScene('FightScene').scene.start('MenuScene'));
  await wait(page, 500);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('FightScene', { difficulty: 'hard', player: 'kaen' }));
  await waitForFight(page);
  t.check('a new match starts with no assumptions', (await habit()) === 0);
  await page.close();
  return t;
}
