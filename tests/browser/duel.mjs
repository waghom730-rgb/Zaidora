// The weapon duel with Ravi Varma in the real game: the meeting, the lesson, every button, parry and disarm, his last
// test, the victory, and no sword left afterwards. SHOTS=<dir> saves screenshots.
import { Suite, installHooks, openGame, place, startScene, tap, wait, waitForFight } from './harness.mjs';
import { openPhone } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/duel-${name}.png` });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const fight = (page, body) => inScene(page, 'FightScene', body);
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && !window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning, key, { timeout: 30000 });
const inPhase = (page, phase) => page.waitForFunction((p) => { const s = window.game.scene.getScene('FightScene'); return s.sys.isActive() && s.phase === p; }, phase, { timeout: 30000 });
const until = (page, body, ms = 8000) => page.waitForFunction((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body, { timeout: ms }).then(() => true, () => false);
const open = "profile.save.story.step = 'done'; for (const id of ['japan', 'china', 'korea', 'gatekeeper', 'thailand', 'philippines', 'indonesia', 'twinfang']) profile.clearRoad(id);";
const meet = async (page) => {
  await startScene(page, 'EncounterScene', { id: 'india', at: 'before' });
  await scene(page, 'EncounterScene');
};

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', open);

  // ---------------------------------------------------------------- the meeting
  await meet(page);
  await tap(page, 'Escape', 400); // the region's first words
  t.check('Ravi Varma receives Kai, his own sword and shield in hand', await inScene(page, 'EncounterScene', "const r = s.actors.get('foe').show.rigs[0]; return r.f.def.name === 'RAVI VARMA' && r.gear.sword.visible && !s.actors.get('kai').show.rigs[0].gear"));
  const said = await inScene(page, 'EncounterScene', "return s.lines.map((l) => l[1]).join(' ')");
  t.check('He lends the twin of it, and speaks of distance first', /second sword and a second shield/.test(said) && /the space between us/.test(said));
  await shot(page, 'meeting');
  await tap(page, 'Escape');

  // ---------------------------------------------------------------- the lesson
  await inPhase(page, 'lesson');
  await installHooks(page);
  t.check('A lesson comes first, both of them armed alike', await fight(page, "return s.p1.weapon === s.p2.weapon && !!s.r1.gear && !!s.r2.gear && s.hud.goalText.text.startsWith('LESSON 1 / 4')"), await fight(page, 'return s.hud.goalText.text'));
  await fight(page, 's.p1.x = 560; s.p2.x = 690;');
  await shot(page, 'lesson');
  const time = await fight(page, 'return s.timeLeft');
  for (let i = 0; i < 12 && (await fight(page, 'return s.lesson.index')) === 0; i++) {
    await tap(page, 'j', 600);
    await fight(page, 's.p1.x = s.p2.x - 130;');
  }
  t.check('Three cuts, and it goes on to the shield', (await fight(page, 'return s.lesson.part.id')) === 'shield');
  await page.keyboard.down('Space');
  const shielded = await until(page, "return s.lesson?.part.id === 'parry'", 15000);
  await page.keyboard.up('Space');
  t.check('Two cuts on the shield, and on to the parry', shielded, await fight(page, 'return s.lesson?.part.id + s.lesson?.progress + JSON.stringify(s.__hits.slice(-3))'));
  t.check('Nobody is hurt and no time passes', await fight(page, `return s.p1.hp === s.p1.mods.maxHp && s.p2.hp === s.p2.mods.maxHp && s.timeLeft === ${time}`));
  await tap(page, 'Enter', 100);
  t.check('ENTER skips the rest, and the duel is counted in', await fight(page, "return s.lesson === null && s.phase === 'intro' && !s.road.trial.teaching"));
  await waitForFight(page);
  await installHooks(page);
  t.check('It begins from the beginning', await fight(page, 'return s.p1.hp === s.p1.mods.maxHp && s.p2.hp === s.p2.mods.maxHp && s.road.trial.index === 0'));

  // ---------------------------------------------------------------- the buttons
  const steer = "s.road.trial.steer = (i) => i;";
  await fight(page, steer);
  for (const [name, keys, id] of [['quick cut', ['j'], 'vpCrescent'], ['rising cut', ['u'], 'vpRising'], ['falling cut', ['k'], 'vpFalling'], ['turning cut', ['i'], 'vpTurning'], ['shield bash', ['f'], 'vpBash'], ['great cut', ['s', 'k'], 'vpAgni'], ['three cuts', ['l'], 'vpSerpent']]) {
    await place(page, 420, 900, 100, 0);
    for (const k of keys) await page.keyboard.down(k);
    await wait(page, 60);
    for (const k of keys) await page.keyboard.up(k);
    t.check(`${keys.join('+')}: ${name}`, await until(page, `return s.__trace.some((r) => r[1] === '${id}')`, 2000), await fight(page, 'return s.__trace.slice(-1).join()'));
    await until(page, "return s.p1.state === 'idle'", 3000);
  }
  await place(page, 420, 900, 100, 0);
  for (const k of ['r', 'z', 'x', '1', '3', 'e']) await tap(page, k, 60);
  t.check('Ultimate, abilities and other martial arts rest', await fight(page, "return s.p1.style.id === 'kalaripayattu' && !s.__trace.some((r) => r[1]) && !s.combat.cinematic"));

  // ---------------------------------------------------------------- shield, parry, disarm, clash
  await place(page, 520, 645);
  await fight(page, "s.__n = 0; s.controls.poll = () => ({ ...s.__idle, block: true }); s.__cpu = () => ({ ...s.__idle, heavy: s.__n++ === 5 });");
  t.check('The shield takes the cut, and a little comes through', (await until(page, "return s.__hits.some((h) => h.blocked)", 3000)) && (await fight(page, 'return s.p1.hp >= 96 && s.p1.hp < 100')), await fight(page, 'return s.p1.hp + JSON.stringify(s.__hits)'));
  await place(page, 520, 645);
  await fight(page, "s.__n = 0; s.controls.poll = () => ({ ...s.__idle, block: s.p2.move?.id === 'vpFalling' && s.p2.moveFrame >= 17 && s.p2.state === 'attack', throw: s.p2.state === 'parried' && s.__n % 4 === 0 }); s.__cpu = () => ({ ...s.__idle, heavy: s.__n++ === 5 });");
  t.check('A parry, then the shield: his sword is struck away', await until(page, 'return s.p2.disarmed > 0', 4000), await fight(page, 'return JSON.stringify(s.__hits)'));
  await wait(page, 700);
  await shot(page, 'disarmed');
  t.check('It lies on the ground, not in his hand', await fight(page, 'const g = s.r2.gear; return s.p2.disarmed > 0 && !g.sword.visible && g.fallen.visible && Math.abs(g.fallen.y - 637) < 3'), await fight(page, 'return s.r2.gear.fallen.y + " " + s.p2.disarmed'));
  t.check('and he takes it up again', (await until(page, 'return s.p2.disarmed === 0', 6000)) && (await fight(page, 's.controls.poll = () => s.__idle; return true')) && (await until(page, 'return s.r2.gear.sword.visible && !s.r2.gear.fallen.visible', 1000)));
  await place(page, 500, 660);
  await fight(page, "s.__n = 0; s.__m = 0; s.__cpu = () => ({ ...s.__idle, heavy: s.__n++ === 5 }); s.controls.poll = () => ({ ...s.__idle, heavy: s.__m++ === 5 });");
  t.check('Two cuts at once: the swords clash, and nobody is hurt', (await until(page, "return s.p1.state === 'clash' && s.p2.state === 'clash'", 3000)) && (await fight(page, 'return s.p1.hp === 100 && s.p2.hp === 100')));
  await shot(page, 'clash');

  // ---------------------------------------------------------------- his last test
  await fight(page, "delete s.road.trial.steer; s.controls.poll = () => s.__idle; s.p1.hp = 100; s.road.trial.pause = 0; for (const n of [1, 2]) { s.p2.damageRule(200, s.p2.move ?? { id: 'vpCrescent' }, s.p1); s.p2.hp = s.p2.mods.maxHp * (n === 1 ? 0.66 : 0.33); if (n === 1) s.road.trial.pause = 0; }");
  t.check('The last phase is his last test', (await fight(page, 'return s.road.trial.index')) === 2);
  t.check('AGNI VYUHA is named before it comes, with what to do', await until(page, "return /^AGNI VYUHA.*SHIELD UP/.test(s.hud.goalText.text)", 12000), await fight(page, 'return s.hud.goalText.text'));
  await shot(page, 'agni');

  // ---------------------------------------------------------------- after it
  const before = JSON.stringify(await inScene(page, 'MenuScene', 'return Object.keys(profile.save).sort()'));
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  t.check('He takes the sword back', await inScene(page, 'EncounterScene', "return s.lines.some((l) => /sword goes back on the wall/.test(l[1])) && !s.actors.get('kai').show.rigs[0].gear"));
  t.check('The seal is won once, and nothing new is kept in the save', JSON.stringify(await inScene(page, 'EncounterScene', 'return Object.keys(profile.save).sort()')) === before && (await inScene(page, 'EncounterScene', "return profile.save.campaign.cleared.filter((id) => id === 'india').length === 1 && !/weapon|sword/i.test(JSON.stringify(profile.save))")));
  const coins = await inScene(page, 'EncounterScene', 'return profile.save.coins');
  await meet(page);
  await tap(page, 'Escape');
  await waitForFight(page);
  t.check('A rematch goes straight to the duel', await fight(page, "return s.lesson === null && !!s.p1.weapon"));
  await fight(page, "s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  t.check('and does not pay for the seal again', (await inScene(page, 'EncounterScene', "return profile.save.campaign.cleared.filter((id) => id === 'india').length")) === 1, `${coins} -> ${await inScene(page, 'EncounterScene', 'return profile.save.coins')}`);
  await startScene(page, 'FightScene', { road: 'france' });
  await waitForFight(page);
  t.check('The next master is met with bare hands, every art and ability back', await fight(page, "return !s.p1.weapon && !s.p2.weapon && !s.r1.gear && s.p1.moves.punch !== 'vpCrescent' && !!s.hud.chips && s.p1.kit.length === 4"));
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', open);
  await startScene(page, 'FightScene', { road: 'india', lesson: true });
  await inPhase(page, 'lesson');
  await wait(page, 300);
  const labels = () => page.evaluate(() => [...document.querySelectorAll('button, [class*=touch] *')].filter((e) => e.offsetParent && !e.children.length).map((e) => e.textContent.trim()).filter(Boolean).join('|'));
  t.check('Phone: the lesson can be skipped with a button', (await labels()).includes('SKIP THE LESSON'), await labels());
  // The signs for the shield bash and the throw (src/systems/touchIcons.ts).
  t.check('Phone: the throw button is called what it does with a shield', (await labels()).split('|').includes('\ue909') && !(await labels()).includes('\ue906'), await labels());
  await shot(page, 'phone-lesson');
  t.check('Phone: no buttons for what rests', await fight(page, "return ['style1', 'ability1', 'ultimate'].every((a) => !s.hasAction(a)) && s.hasAction('throw')"));
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('duel');
  await desk(browser, url, t);
  await phone(browser, url, t);
  return t;
}
