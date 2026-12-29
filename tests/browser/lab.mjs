// The Style Lab with real key presses: the menu entry and intro card, switching, combos across
// styles, the on-screen chips and trials. SHOTS=<dir> saves screenshots.
import { Suite, activeScenes, openGame, pickMenu, place, tap, wait, waitForFight } from './harness.mjs';

const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/lab-${name}.png` });
};
const state = (page) =>
  fight(
    page,
    `return { style: s.p1.style?.id, state: s.p1.state, combo: s.p1.combo, hits: s.__log?.length, hp2: s.p2.hp,
      done: [...(s.training?.tracker.done ?? [])], ready: s.hud.energyBars[0].readyText, fps: s.game.loop.actualFps };`,
  );

/** Presses each group of keys as soon as the hit before it lands, like a player confirming hits. */
async function combo(page, groups) {
  await place(page, 600, 690, 100);
  await fight(page, 's.__log = [];');
  for (let i = 0; i < groups.length; i++) {
    if (i) await page.waitForFunction((n) => window.game.scene.getScene('FightScene').__log.length >= n, i, { timeout: 3000, polling: 4 }).catch(() => {});
    for (const k of groups[i]) {
      await page.keyboard.down(k);
      await page.waitForTimeout(12);
      await page.keyboard.up(k);
    }
  }
  await wait(page, 900);
  return fight(page, 'return s.__log;');
}

export async function run(browser, url) {
  const t = new Suite('lab');
  const page = await openGame(browser, url, t, { controlsSeen: false });

  // ---------------------------------------------------------------- getting there
  await pickMenu(page, 'STYLE LAB');
  const item = await page.evaluate(() => { const m = window.game.scene.getScene('MenuScene'); return m.items[m.selected].text; });
  t.check('STYLE LAB is in the main menu', item === 'STYLE LAB', item);
  await shot(page, 'menu');
  await tap(page, 'Enter');
  await page.waitForFunction(() => window.game.scene.isActive('HeroSelectScene'), null, { timeout: 15000 });
  await wait(page, 700);
  await shot(page, 'heroes');
  await tap(page, 'Enter');
  await page.waitForFunction(() => window.game.scene.isActive('FightScene'), null, { timeout: 15000 });
  await wait(page, 900);
  t.check('The first visit opens with the intro card', await fight(page, 'return !!s.notice && s.noticeKind === "lab";'));
  await shot(page, 'intro');
  await tap(page, 'Enter', 200);
  await waitForFight(page);
  let st = await state(page);
  t.check('It starts in Karate, in practice with 13 combos and 5 more trials listed', st.style === 'karate' && (await fight(page, 'return s.training.tracker.trials.length;')) === 18, st.style);
  await fight(
    page,
    `s.__log = []; const onHit = s.onHit.bind(s); s.onHit = (h) => { s.__log.push([h.move.id, h.combo, h.damage]); onHit(h); };`,
  );
  await wait(page, 300);
  await shot(page, 'karate');

  // ---------------------------------------------------------------- switching from standing
  await tap(page, 'e', 60);
  st = await state(page);
  t.check('E switches to Capoeira', st.style === 'capoeira', `${st.style} ${st.state}`);
  t.check('The energy bar names its signature', /WHIRLWIND/.test(st.ready), st.ready);
  await tap(page, 'e', 250);
  st = await state(page);
  t.check('A second switch has to wait', st.style === 'capoeira', st.style);
  await wait(page, 900);
  await shot(page, 'capoeira');
  await tap(page, 'e', 1000);
  st = await state(page);
  t.check('Then E goes on to Kalaripayattu', st.style === 'kalaripayattu', st.style);
  await shot(page, 'kalari');
  await tap(page, 'q', 1000);
  await tap(page, 'q', 1000);
  st = await state(page);
  t.check('Q goes back the other way', st.style === 'karate', st.style);

  for (const [key, id] of [['3', 'kalaripayattu'], ['2', 'capoeira'], ['1', 'karate']]) {
    await tap(page, key, 1000);
    st = await state(page);
    t.check(`${key} goes straight to ${id}`, st.style === id, st.style);
  }

  // ---------------------------------------------------------------- combos, really played
  let log = await combo(page, [['j'], ['j'], ['i']]);
  t.check('Combo 1: J J I', log.map((h) => h[0]).join() === 'kaLead,kaReverse,kaRound' && log[2][1] === 3, JSON.stringify(log));
  await wait(page, 1200);
  log = await combo(page, [['u'], ['q', 'j'], ['j'], ['k']]);
  t.check('Combo 5 switches Karate to Kalaripayattu', log.map((h) => h[0]).join() === 'kaFront,klPalm,klDouble,klLunge' && log[3][1] === 4, JSON.stringify(log));
  t.check('It does the damage the bible lists (27)', log.reduce((n, h) => n + h[2], 0) === 27, String(log.reduce((n, h) => n + h[2], 0)));
  await wait(page, 1500);
  await tap(page, 'e', 1000);
  log = await combo(page, [['j'], ['j'], ['k'], ['e', 'j'], ['u'], ['k'], ['e', 'j'], ['j'], ['k'], ['l']]);
  t.check('Combo 13 uses all three: 10 hits, 50 damage', log.length === 10 && log[9][1] === 10 && log.reduce((n, h) => n + h[2], 0) === 50, JSON.stringify(log));
  st = await state(page);
  t.check('The combos are ticked off', ['r1', 'r5', 'r13'].every((id) => st.done.includes(id)), st.done.join());
  t.check('and saved apart from the fighters\' own trials', (await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /trials\..*\.lab$/.test(k)).length)) === 1);

  // A picture in the middle of a switch.
  await wait(page, 1500);
  await place(page, 600, 690, 100);
  await fight(page, "s.__stop = () => { if (s.p1.state === 'switch' && s.p1.stateTime >= 3) s.setPaused(true), s.pauseLayer.setVisible(false); }; const r = s.r1.tick.bind(s.r1); s.r1.tick = () => { r(); s.__stop(); };");
  await tap(page, 'j', 90);
  await tap(page, 'e', 500);
  const mid = await fight(page, 'return { state: s.p1.state, outline: s.r1.outline.filter((g) => g.root.visible).length };');
  t.check('A switch shows a coloured outline', mid.state === 'switch' && mid.outline === 4, JSON.stringify(mid));
  await shot(page, 'switch');

  // ---------------------------------------------------------------- slots: swapped on the pause screen, and saved
  await fight(page, 's.__stop = () => {}; s.setPaused(false);');
  await wait(page, 1500);
  await tap(page, '1', 1000);
  await tap(page, 'Escape', 300);
  await shot(page, 'pause');
  await tap(page, '1', 100);
  await tap(page, '3', 400);
  await shot(page, 'swapped');
  t.check('The style row behind the pause screen shows the new order', (await fight(page, 'return s.hud.chips.names[0].text;')).endsWith('KALARI'));
  await tap(page, 'Escape', 300);
  const slots = await fight(page, 'return { loadout: s.p1.loadout.join(), style: s.p1.style.id, keys: s.training.panel.rows[4].keys.text };');
  t.check('Two numbers on the pause screen swap two slots, and the style in use stays', slots.loadout === 'kalaripayattu,capoeira,karate' && slots.style === 'karate', JSON.stringify(slots));
  t.check('The combo list shows the new keys', slots.keys === 'U  ›  1  ›  J  J  K', slots.keys);
  await tap(page, '1', 1000);
  t.check('1 now gives Kalaripayattu', (await state(page)).style === 'kalaripayattu');
  t.check('The order is in the save', (await page.evaluate(() => Object.values(localStorage).some((v) => v.includes('"loadout":["kalaripayattu","capoeira","karate"]')))));

  // ---------------------------------------------------------------- a slow save says so, and never holds the player up
  await tap(page, 'Escape', 300);
  const slow = await fight(page, `
    const row = s.loadoutRow, real = row.onSave, sent = [], done = [];
    row.onSave = (l) => { sent.push(l.join()); return new Promise((r) => done.push(r)); };
    const before = row.loadout.join(), hint = () => row.hint.text;
    const swap = (a, b) => { row.handleKey('Digit' + a); row.handleKey('Digit' + b); };
    const turn = () => new Promise((r) => setTimeout(r, 30));
    swap(1, 3);
    const saving = hint();
    swap(1, 2); swap(2, 3);
    const during = sent.length, wanted = s.p1.loadout.join();
    return (async () => {
      done[0](null); await turn();
      const still = hint();
      done[1](null); await turn();
      const end = hint();
      row.onSave = real;
      swap(2, 3); await turn(); swap(1, 2); await turn(); swap(1, 3); await turn();
      return { saving, during, still, end, sent: sent.length, last: sent.at(-1) === wanted, back: s.p1.loadout.join() === before };
    })();`);
  t.check('A slow save shows Saving…', slow.saving === 'Saving…' && slow.still === 'Saving…' && slow.end === 'Saved', JSON.stringify(slow));
  t.check('More swaps work meanwhile: one request at a time, the newest order last', slow.during === 1 && slow.sent === 2 && slow.last && slow.back, JSON.stringify(slow));
  await tap(page, 'Escape', 300);

  // ---------------------------------------------------------------- Q means quit only while paused
  const before = (await state(page)).style;
  await tap(page, 'Escape', 200);
  await tap(page, 'e', 200);
  await tap(page, 'Escape', 400);
  t.check('E while paused does not switch style', (await state(page)).style === before, before);
  await tap(page, 'Escape', 200);
  await tap(page, 'q', 900);
  t.check('Q while paused quits to the menu', (await activeScenes(page)).includes('MenuScene'));

  // ---------------------------------------------------------------- nothing leaks out of the lab
  await page.evaluate(() => { localStorage.setItem('zaikora.controlsSeen', '1'); window.game.scene.getScene('MenuScene').scene.start('FightScene', { training: true, lab: true }); });
  await waitForFight(page);
  t.check('The intro card is shown only once', !(await fight(page, 'return !!s.notice;')));
  t.check('The next visit opens with slot 1', (await state(page)).style === 'kalaripayattu', (await state(page)).style);
  await fight(page, "s.scene.start('MenuScene');");
  await wait(page, 600);
  await page.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('FightScene', { difficulty: 'easy', player: 'kaen' }));
  await waitForFight(page);
  await tap(page, 'e', 60);
  await tap(page, '2', 100);
  const normal = await fight(page, 'return { style: s.p1.style, chips: !!s.hud.chips, state: s.p1.state };');
  t.check('A normal fight has no styles or chips, and E does nothing', normal.style === null && !normal.chips && normal.state !== 'switch', JSON.stringify(normal));

  await page.close();
  return t;
}
