// Stage 4 with real key presses: throws and escapes, launchers and air combos, and combo damage
// in a normal fight. SHOTS=<dir> saves screenshots.
import { Suite, fightState, openGame, place, setCpu, setCpuFn, startFight, tap, wait, waitForFight } from './harness.mjs';

const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/depth-${name}.png` });
};
/** Waits for a condition on the FightScene `s`. */
const until = (page, cond, ms = 3000) =>
  page.waitForFunction((c) => new Function('s', `return ${c}`)(window.game.scene.getScene('FightScene')), cond, { timeout: ms, polling: 4 }).then(() => true, () => false);
/** Freezes the fight on the first step where `cond` holds, for a picture; returns once frozen. */
async function freezeAt(page, cond, name) {
  await fight(page, `const r = s.r1.tick.bind(s.r1); const was = s.r1.tick; s.r1.tick = () => { r(); if (${cond}) { s.r1.tick = was; s.setPaused(true); s.pauseLayer.setVisible(false); } };`);
  return async () => {
    const ok = await until(page, 's.paused');
    await wait(page, 60);
    await shot(page, name);
    await fight(page, 's.setPaused(false);');
    return ok;
  };
}

export async function run(browser, url) {
  const t = new Suite('depth');
  const page = await openGame(browser, url, t);
  await startFight(page, { player: 'kaen' });
  let s;

  // ---------------------------------------------------------------- throws
  await place(page, 600, 665);
  await setCpu(page, 'block');
  await wait(page, 200);
  let picture = await freezeAt(page, 's.p1.holding && s.p1.stateTime >= 10', 'hold');
  await tap(page, 'f');
  t.check('F grabs a guarding opponent', await picture());
  picture = await freezeAt(page, "s.p2.state === 'knockdown' && s.p2.stateTime >= 6", 'slam');
  t.check('and throws them down', await picture());
  await wait(page, 300);
  s = await fightState(page);
  t.check('for 12 damage, with no combo and 6 energy', s.hp2 === 88 && s.hits.length === 0 && s.e1 === 6, `hp ${s.hp2}, energy ${s.e1}`);
  t.check('The health bar follows', Math.abs((await fight(page, 'return s.hud.health?.[1]?.value ?? s.p2.hp / 100;')) - 0.88) < 0.02);
  await wait(page, 1500);

  await place(page, 400, 700);
  await tap(page, 'f', 60);
  await shot(page, 'miss');
  await wait(page, 700);
  s = await fightState(page);
  t.check('From too far away it just misses', s.hp2 === 100 && s.p1 === 'idle', s.p1);

  const grabMe = "return { throw: s.p2.isActionable() && !s.__threw && (s.__threw = true) };";
  await fight(page, 's.__threw = false;');
  await place(page, 600, 665);
  await setCpuFn(page, grabMe);
  t.check('The CPU can grab too', await until(page, "s.p1.state === 'thrown'"));
  await tap(page, 'f');
  t.check('F in time breaks free', await until(page, "s.p1.state === 'throwBreak'", 500));
  await shot(page, 'escape');
  await wait(page, 500);
  s = await fightState(page);
  t.check('Nobody is hurt and they are apart', s.hp1 === 100 && s.hp2 === 100 && s.x2 - s.x1 > 110, `${s.x2 - s.x1} px`);
  // In range before the CPU may grab again, or its one grab can miss.
  await place(page, 600, 665);
  // The lowest health is kept: on a busy computer, practice may have refilled it by the time we look.
  await fight(page, "s.__low = 100; const step = s.step.bind(s); s.step = () => { step(); s.__low = Math.min(s.__low, s.p1.hp); }; s.__threw = false;");
  await setCpuFn(page, grabMe);
  await until(page, "s.p1.state === 'thrown' && s.p1.stateTime >= 9");
  await tap(page, 'f', 900);
  const low = await fight(page, 'return s.__low;');
  t.check('Too late, and the throw lands', low === 88, `hp ${low}`);
  await wait(page, 1200);

  // ---------------------------------------------------------------- scaling in a normal fight
  await place(page, 600, 690, 100);
  for (const [i, k] of ['j', 'j', 'k', 'l'].entries()) {
    if (i) await until(page, `s.__hits.length >= ${i}`);
    await tap(page, k);
  }
  await wait(page, 900);
  s = await fightState(page);
  t.check("Kaen's four-hit chain: the last hit does 80%", s.hits.map((h) => h.dmg).join() === '5,8,14,8', s.hits.map((h) => h.dmg).join());

  // ---------------------------------------------------------------- time runs out mid-throw
  await wait(page, 1500);
  await place(page, 600, 665);
  await tap(page, 'f');
  await until(page, 's.p1.holding && s.p1.stateTime >= 9');
  await fight(page, "s.endRound('time');");
  await wait(page, 700);
  s = await fightState(page);
  t.check('The bell during a throw lets both go', s.hp2 === 100 && !['throw', 'thrown'].includes(s.p1) && !['throw', 'thrown'].includes(s.p2), `${s.p1} / ${s.p2}`);

  // ---------------------------------------------------------------- launchers, in the Style Lab
  await fight(page, "s.scene.start('MenuScene');");
  await wait(page, 600);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('FightScene', { training: true, lab: true }));
  await waitForFight(page);
  await fight(page, 's.__hits = [];');
  await wait(page, 500);
  await shot(page, 'lab');
  await tap(page, 'e', 1000);

  const lift = async () => {
    await page.keyboard.down('s');
    await wait(page, 60);
    await tap(page, 'k');
    await page.keyboard.up('s');
  };
  await place(page, 560, 650, 100);
  await wait(page, 200);
  picture = await freezeAt(page, "s.p2.state === 'launched' && s.p2.stateTime >= 14", 'launched');
  await lift();
  t.check('S + K launches in Capoeira', await picture());
  await wait(page, 2200);

  // A slow frame: S + K pressed and let go before the game looks at the keys.
  await place(page, 560, 650, 100);
  await wait(page, 200);
  await page.evaluate(() => {
    const send = (type, key, keyCode) => window.dispatchEvent(new KeyboardEvent(type, { key, code: `Key${key.toUpperCase()}`, keyCode, bubbles: true }));
    send('keydown', 's', 83);
    send('keydown', 'k', 75);
    send('keyup', 'k', 75);
    send('keyup', 's', 83);
  });
  t.check('S + K still launches when both are released within one frame', await until(page, "s.p2.state === 'launched'", 1500));
  await wait(page, 2200);

  await place(page, 560, 650, 100);
  await wait(page, 200);
  picture = await freezeAt(page, "s.p1.move?.id === 'airKick' && s.p1.moveFrame >= 7", 'air-kick');
  await lift();
  await until(page, 's.__hits.length >= 1');
  await tap(page, 'w');
  await until(page, "s.p1.state === 'air'");
  await tap(page, 'j');
  await until(page, 's.__hits.length >= 2');
  await tap(page, 'u');
  t.check('Jump, punch, kick follow it up', await picture());
  await wait(page, 700);
  s = await fightState(page);
  t.check('All three hits land', s.hits.map((h) => h.move).join() === 'caArmada,airPunch,airKick', s.hits.map((h) => h.move).join());
  t.check('and the trial is ticked off', await fight(page, "return s.training.tracker.done.has('air1');"));
  await wait(page, 1500);

  await tap(page, 'e', 1000);
  await place(page, 560, 650, 100);
  await wait(page, 200);
  picture = await freezeAt(page, "s.p2.state === 'launched' && s.p1.move?.id === 'klHigh' && s.p1.moveFrame >= 9", 'kalari-follow');
  await lift();
  for (const [i, k] of ['j', 'u', 'i'].entries()) {
    await until(page, `s.__hits.length >= ${i + 1}`);
    await tap(page, k);
    if (k === 'u') await picture();
  }
  await wait(page, 900);
  s = await fightState(page);
  t.check('Kalaripayattu follows its launcher from the ground', s.hits.map((h) => h.move).join() === 'klLunge,klPalm,klHigh,klLeap', s.hits.map((h) => h.move).join());
  await wait(page, 1500);

  // The practice dummy that throws, and the readout.
  await tap(page, '9', 60);
  for (let i = 0; i < 5 && (await fight(page, 'return s.training.dummy;')) !== 'throw'; i++) await tap(page, '9', 60);
  await fight(page, 's.p2.opponent = s.p1;');
  await place(page, 560, 700, 100);
  t.check('The THROWS dummy walks up and grabs', await until(page, "s.p1.state === 'thrown'", 5000));
  await tap(page, 'f', 300);
  t.check('Escaping it ticks off the trial', await fight(page, "return s.training.tracker.done.has('escape');"));

  await page.close();
  return t;
}
