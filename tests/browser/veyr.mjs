// The guardian phase by phase, and the fight after the story: armour, light, the turning floor.
import { Suite, openGame, wait } from './harness.mjs';

const fight = (page, body) => page.evaluate((b) => new Function('s', 'profile', b)(window.game.scene.getScene('FightScene'), window.zaikora.profile), body);
const until = (page, body) => page.waitForFunction((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body, { timeout: 60000, polling: 16 });
const STILL = "const none = { left: false, right: false, up: false, down: false, punch: false, kick: false, heavy: false, heavyKick: false, special: false, throw: false, dash: false, block: false }; s.ai.getInput = () => none; s.road.trial.piece.use(undefined);";

/** One blow that ends the phase. */
const next = (page) => fight(page, `const r = s.road.trial; r.pause = 0; s.p2.hp -= s.p2.damageRule(9999, null, s.p1); ${STILL}`);

export async function run(browser, url) {
  const t = new Suite('veyr');
  const page = await openGame(browser, url, t);
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/veyr-${name}.png` }); };
  await page.evaluate(async () => {
    const P = await import('/shared/progression.js');
    const p = window.zaikora.profile;
    const s = P.newSave();
    s.story.step = 'done';
    s.campaign.cleared = P.ROAD.slice(0, 3).flat();
    s.aethera = [...P.AETHERA];
    s.quests = { echoes: P.ECHOES.steps.length };
    p.save = P.sanitizeSave(s);
    p.persistGuest();
    window.game.scene.getScene('MenuScene').scene.start('FightScene', { road: 'veyr' });
  });
  await until(page, "return s.phase === 'fight'");
  await fight(page, STILL);
  await wait(page, 400);
  await shot('1');
  const art = () => fight(page, 'return s.r2.parts.torso.texture.key + "," + s.r2.parts.head.texture.key.split(":head")[0] + "," + s.hud.portraits[1].face.texture.key.split(":head")[0]');
  t.check('The guardian begins in whole armour', (await art()).startsWith('road:veyr:torso'), await art());
  for (const i of [1, 2, 3]) {
    await next(page);
    await wait(page, 180);
    await shot(`${i + 1}-change`);
    t.check(`Phase ${i + 1}: body, head and portrait change together`, (await art()) === `road:veyr:${i}:torso,road:veyr:${i},road:veyr:${i}`, await art());
    await until(page, 'return s.road.trial.pause === 0');
    await fight(page, STILL);
    if (i === 1) {
      await until(page, 'return s.road.trial.echoes.length === 2 && s.road.copies.length === 2');
      t.check('The copies wear the same broken armour', await fight(page, "return s.road.copies.every((c) => c.rig.parts.torso.texture.key === 'road:veyr:1:torso')"));
    }
    if (i === 2) {
      const from = await fight(page, 'return s.road.turned');
      await until(page, 'return s.road.trial.turning > 20');
      await shot('3-turning');
      t.check('The floor has turned, and says that it will turn back', (await fight(page, 'return s.road.turned')) !== from);
    }
    await wait(page, 900);
    await shot(`${i + 1}`);
    if (i === 3) t.check('With no rule left the banner is empty', (await fight(page, 'return s.road.trial.active.length')) === 0 && !(await fight(page, 'return s.hud.goalText.visible')), await fight(page, 'return s.hud.goalText.text'));
    t.check(`Phase ${i + 1} has a light of its own`, await fight(page, `return Math.abs(s.road.light.alpha - s.foe.phases[${i}].light.alpha) < 0.02`), await fight(page, 'return s.road.light.alpha'));
  }

  await fight(page, "s.scene.start('JourneyScene', { page: 1 });");
  await page.waitForFunction(() => window.game.scene.isActive('JourneyScene'));
  await wait(page, 600);
  await shot('challenges');
  await page.evaluate(() => window.game.scene.getScene('JourneyScene').turn(2));
  await wait(page, 200);
  await shot('titles');
  await page.evaluate(() => { const j = window.game.scene.getScene('JourneyScene'); j.turn(1); j.scene.start('ChallengeScene', { run: { id: 'recordTrial', foes: ['veyrUnbroken'], won: 0, health: 1 } }); });
  await page.waitForFunction(() => window.game.scene.isActive('ChallengeScene'));
  await wait(page, 600);
  await shot('unbroken-card');
  await page.evaluate(() => window.game.scene.getScene('ChallengeScene').choices[0].run());
  await until(page, "return window.game.scene.isActive('FightScene') && s.foe?.id === 'veyrUnbroken' && s.phase === 'fight'");
  await fight(page, STILL);
  await wait(page, 500);
  await shot('unbroken');
  t.check('The Unbroken Record is fought in the same chamber', (await art()).startsWith('road:veyrUnbroken:torso'), await art());
  await page.close();
  return t;
}
