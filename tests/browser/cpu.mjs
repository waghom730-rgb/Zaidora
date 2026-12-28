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

  // ---------------------------------------------------------------- one martial art, over and over
  await page.evaluate(() => {
    const m = window.game.scene.getScene('FightScene');
    m.scene.start('FightScene', { training: true, lab: true, difficulty: 'normal' });
  });
  await wait(page, 500);
  await waitForFight(page);
  const look = () => page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    return { dummy: s.training.dummy, style: s.p1.style.id, read: s.ai.readOf(s.p1.style.id), warning: s.hud.chips.warning.visible };
  });
  for (let i = 0; i < 6 && (await look()).dummy !== 'cpu'; i++) await tap(page, '9', 60);
  /** Swings from close by until `done`, however the fight pushes the two around. */
  const swing = async (done, most) => {
    for (let i = 0; i < most && !done(await look()); i++) {
      await page.evaluate(() => {
        const s = window.game.scene.getScene('FightScene');
        if (s.p1.isActionable() && s.p1.x < s.p2.x) s.p1.x = Math.max(120, s.p2.x - 110);
      });
      await tap(page, 'u', 420);
    }
    return look();
  };
  const stuck = await swing((l) => l.warning, 60);
  t.check('the CPU reads one style used over and over, and the player is told', stuck.warning && stuck.style === 'karate' && stuck.read >= 0.75, JSON.stringify(stuck));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cpu-read.png` });
  for (let i = 0; i < 12 && (await look()).style === 'karate'; i++) await tap(page, '2', 250);
  const changed = await look();
  t.check('changing style clears it', changed.style === 'capoeira' && !changed.warning && changed.read < 0.3, JSON.stringify(changed));
  while ((await look()).dummy === 'cpu') await tap(page, '9', 60);
  t.check('a dummy that does not fight never warns', !(await look()).warning);

  await page.close();
  return t;
}
