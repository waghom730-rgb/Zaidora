// Training mode, arena choice and achievements, with real key presses.
import { Suite, activeScenes, fightState, openGame, place, tap, wait, waitForFight } from './harness.mjs';

const training = (page) =>
  page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    const t = s.training;
    return { on: !!t, dummy: t?.dummy, full: t?.fullEnergy, done: [...(t?.tracker.done ?? [])], last: t?.meter.last, phase: s.phase, hp2: s.p2.hp, e1: s.energy.get(s.p1), timer: s.hud.timerText.text, list: t?.panel.list.visible, p2: s.p2.state, arena: s.arenaId };
  });

export async function run(browser, url) {
  const t = new Suite('training');
  const page = await openGame(browser, url, t);

  // Menu → TRAINING → pick the second arena → straight into practice.
  await tap(page, 's', 120);
  await tap(page, 's', 120);
  await tap(page, 'Enter', 800);
  await tap(page, 's', 300);
  const picked = await page.evaluate(() => window.game.scene.getScene('CharacterSelectScene').arenaId);
  t.check('W / S changes the arena on character select', picked === 'kalari', picked);
  await tap(page, 'Enter');
  await waitForFight(page);
  let s = await training(page);
  t.check('Training starts without a VS screen, in the chosen arena, with no clock', s.on && s.arena === 'kalari' && s.timer === '∞', `${s.arena} ${s.timer}`);
  t.check('Energy starts full', s.e1 === 100, String(s.e1));

  // J, J, K on the standing dummy completes the first trial and fills the readout.
  await place(page, 600, 690);
  await wait(page, 120);
  await tap(page, 'j', 110);
  await tap(page, 'j', 110);
  await tap(page, 'k', 700);
  s = await training(page);
  t.check('J, J, K ticks off "Knockdown string"', s.done.includes('jjk'), s.done.join());
  t.check('The readout shows the last attack', s.last?.move === 'Roundhouse' || s.last?.damage > 0, JSON.stringify(s.last));
  await wait(page, 1600);
  s = await training(page);
  t.check('The dummy gets its health back', s.hp2 === 100, String(s.hp2));

  // A knockout blow doesn't end anything.
  await place(page, 600, 690);
  await page.evaluate(() => { window.game.scene.getScene('FightScene').p2.hp = 2; });
  await wait(page, 80);
  await tap(page, 'j', 1500);
  s = await training(page);
  const st = await fightState(page);
  t.check('A knockout blow never ends the practice', s.phase === 'fight' && s.p2 !== 'ko' && s.hp2 === 100 && st.wins.join() === '0,0', `${s.phase} ${s.p2} ${s.hp2}`);

  // Keys: dummy mode, energy, move list, reset.
  await tap(page, '1', 500);
  s = await training(page);
  t.check('1 makes the dummy block', s.dummy === 'block' && s.p2 === 'block', `${s.dummy}/${s.p2}`);
  await place(page, 600, 690);
  await page.evaluate(() => { const f = window.game.scene.getScene('FightScene').p2; f.guard = 5; f.guardRest = 999; });
  await wait(page, 500);
  await page.evaluate(() => { const f = window.game.scene.getScene('FightScene').p2; f.guard = 5; });
  await tap(page, 'k', 500);
  s = await training(page);
  t.check('Breaking its guard counts as a trial', s.done.includes('break'), s.done.join());
  await tap(page, '2', 200);
  s = await training(page);
  t.check('2 switches off endless energy', !s.full && s.e1 < 100, String(s.e1));
  await tap(page, 'Tab', 200);
  s = await training(page);
  t.check('Tab hides the move list', s.list === false);
  await tap(page, 'r', 300);
  const x = await page.evaluate(() => window.game.scene.getScene('FightScene').p1.x);
  s = await training(page);
  t.check('R puts both fighters back at the start, still in practice', x < 500 && s.phase === 'fight', `x ${x}`);

  // Trials are remembered, nothing is recorded, and the next real fight is normal.
  await tap(page, 'Escape', 300);
  await tap(page, 'q', 900);
  t.check('Quit returns to the menu', (await activeScenes(page)).includes('MenuScene'), (await activeScenes(page)).join());
  const kept = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('zaikora.trials.')).map(([, v]) => v).join());
  t.check('Finished trials are saved', kept.includes('jjk') && kept.includes('break'), kept);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('FightScene', { difficulty: 'easy', player: 'kaen', arena: 'roda' }));
  await waitForFight(page);
  s = await training(page);
  t.check('A normal fight afterwards has its clock and no training panel', !s.on && /^\d+$/.test(s.timer) && s.arena === 'roda', `${s.timer} ${s.arena}`);

  // Winning it earns the first achievement, shown on the results screen and the profile.
  await page.evaluate(() => {
    const f = window.game.scene.getScene('FightScene');
    f.wins[0] = 1;
    f.p2.hp = 0;
  });
  await page.waitForFunction(() => window.game.scene.isActive('ResultScene'), null, { timeout: 30000 });
  await page.waitForFunction(() => window.game.scene.getScene('ResultScene').children.list.some((o) => /Achievement.*First Victory/.test(o.text ?? '')), null, { timeout: 8000 }).then(
    () => t.check('The results screen announces the new achievement', true),
    () => t.check('The results screen announces the new achievement', false),
  );
  await page.evaluate(() => window.game.scene.getScene('ResultScene').scene.start('ProfileScene'));
  await wait(page, 700);
  await tap(page, 'Tab', 300);
  const awards = await page.evaluate(() => {
    const p = window.game.scene.getScene('ProfileScene');
    return { shown: p.awards.visible, first: p.awards.list.some((o) => /★\s+First Victory/.test(o.text ?? '')), records: p.records.some((r) => r.visible) };
  });
  t.check('Tab on the profile shows achievements with First Victory earned', awards.shown && awards.first && !awards.records, JSON.stringify(awards));

  await page.close();
  return t;
}
