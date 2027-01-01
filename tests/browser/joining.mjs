// The three fragments go into the waystone: everybody in their place, the words, and the stone afterwards.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone } from './touch.mjs';

const walk = (page, body) => page.evaluate((b) => new Function('s', 'profile', b)(window.game.scene.getScene('WalkScene'), window.zaikora.profile), body);
const until = (page, body) => page.waitForFunction((b) => new Function('s', 'profile', b)(window.game.scene.getScene('WalkScene'), window.zaikora.profile), body, { timeout: 60000, polling: 30 });

async function visit(page, walker) {
  await page.evaluate(async (walker) => {
    const P = await import('/shared/progression.js');
    const p = window.zaikora.profile;
    const s = P.newSave();
    s.story.step = 'done';
    s.campaign.cleared = P.ROAD.slice(0, 3).flat();
    Object.assign(s, { aethera: ['ashRider', 'amara', 'kiran', 'suriya'], quests: { echoes: 3 } });
    s.settings.walker = walker;
    p.save = P.sanitizeSave(s);
    p.persistGuest();
    window.game.scene.getScenes(true).find((x) => x.scene.key !== 'TouchScene').scene.start('WalkScene', { at: 'paths' });
  }, walker);
  await until(page, `return window.game.scene.isActive('WalkScene') && s.here?.id === 'paths' && s.kai?.def.id === '${walker}' && profile.save.quests.echoes === 3 && !s.cameras.main.fadeEffect.isRunning`);
  await walk(page, 's.kai.x = 830;');
  await until(page, "return s.near?.id === 'waystone'");
}
const faces = (page) => walk(page, "return [s.kaiRig, ...s.friends.map((f) => f.rig)].map((r) => r.f.def.id + ':' + (r.mood ?? '-') + ':' + r.drive.posture).join()");

export async function run(browser, url) {
  const t = new Suite('joining');
  const page = await openGame(browser, url, t);
  const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/joining-${name}.png` }); };

  await visit(page, 'kai');
  await tap(page, 'Enter', 100);
  t.check('The scene begins without a word', await walk(page, 'return !!s.joining && !s.joining.reading && s.talking'));
  await until(page, 'return s.joining.at > 24 && s.joining.at < 60');
  t.check('The first holds out a fragment', await walk(page, "return s.kaiRig.drive.posture === 'offer' || s.joining.at >= 60"));
  await shot(page, 'offer');
  await until(page, 'return s.joining.at > 110');
  await shot(page, 'second');
  await until(page, 'return s.joining.reading');
  const x = await walk(page, 'return [s.kai.x, ...s.friends.map((f) => f.fighter.x)].join()');
  t.check('All three stand round the stone', x === '782,1022,682', x);
  await wait(page, 1700);
  await shot(page, 'reading');
  await tap(page, 'Enter', 100);
  await tap(page, 'Enter', 700);
  const mira = await faces(page);
  t.check('Mira is worried, and points', /mira:worried:point/.test(mira), mira);
  await shot(page, 'mira');
  await tap(page, 'Enter', 60);
  await tap(page, 'Enter', 900);
  const ren = await faces(page);
  t.check('Ren kneels to read, and Mira has put her arm down', /ren:thoughtful:kneel/.test(ren) && /mira:-:easy/.test(ren), ren);
  await shot(page, 'ren');
  await tap(page, 'Enter', 60);
  await tap(page, 'Enter', 700);
  await shot(page, 'kai');
  for (let i = 0; i < 6 && (await walk(page, 'return s.talking')); i++) await tap(page, 'Enter', 150);
  t.check('The step is saved, and everybody is as before', (await walk(page, 'return profile.save.quests.echoes === 4 && !s.joining && !s.talking')) && !/worried|glad|kneel|point/.test(await faces(page)), await faces(page));
  await wait(page, 900);
  t.check('The picture is back where it was', await walk(page, 'const c = s.cameras.main; return Math.abs(c.zoom - 1) < 0.01 && Math.abs(c.scrollX) < 1 && Math.abs(c.scrollY) < 1'));
  await shot(page, 'after');
  await page.keyboard.down('d');
  await until(page, 'return s.kai.x > 860');
  await page.keyboard.up('d');
  t.check('And the player can walk again', true);

  await visit(page, 'mira');
  await tap(page, 'Enter', 100);
  await tap(page, 'Escape', 300);
  t.check('Whoever is in a hurry gets to the words at once', await walk(page, 'return s.joining?.reading && s.talking'));
  await tap(page, 'Escape', 200);
  t.check('And past them, with the step saved', await walk(page, 'return profile.save.quests.echoes === 4 && !s.talking'));
  await page.close();

  const phone = await openPhone(browser, url, t);
  await visit(phone, 'ren');
  await walk(phone, 's.act();');
  await until(phone, 'return s.joining?.reading');
  await wait(phone, 1200);
  await shot(phone, 'phone');
  t.check('On a phone too', await walk(phone, 'return s.talking && s.joining.reading'));
  await phone.close();
  return t;
}
