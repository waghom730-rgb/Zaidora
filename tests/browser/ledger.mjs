// How a fight was fought, right after it, and the page of Aethera in the Journey.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone } from './touch.mjs';

const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && !window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning, key, { timeout: 40000 });

async function fresh(page, mid) {
  await page.evaluate(async (mid) => {
    const P = await import('/shared/progression.js');
    const p = window.zaikora.profile;
    const s = P.newSave();
    s.story.step = 'done';
    s.campaign.cleared = P.ROAD.slice(0, 3).flat();
    if (mid) Object.assign(s, { aethera: ['ashRider', 'amara', 'kiran'], quests: { echoes: 3, brother: 3, oldSoldier: 3, southWall: 3, monument: 2, keeping: 2 }, memories: ['lesson', 'southWall'], choices: { bram: 'send' }, grades: { ashRider: 3, amara: 5, kiran: 6 } });
    p.save = P.sanitizeSave(s);
    p.persistGuest();
  }, mid);
}
const words = (page, key, list) => inScene(page, key, `return s.${list}.filter((o) => o.text).map((o) => o.text).join(' | ')`);

export async function run(browser, url) {
  const t = new Suite('ledger');
  const page = await openGame(browser, url, t);
  const shot = async (p, name) => { await wait(p, 300); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ledger-${name}.png` }); };

  await fresh(page, true);
  // A victory against somebody beaten before, better than the last one.
  await inScene(page, 'MenuScene', `
    profile.finishFight({ activity: 'road', id: 'ashRider', outcome: 'win', difficulty: 'normal', hits: 20, combos: 2, parries: 2, counters: 0, switches: 0, styles: ['karate', 'capoeira'], taken: 0.6 });
    s.scene.start('EncounterScene', { id: 'ashRider', at: 'after' });`);
  await scene(page, 'EncounterScene');
  await tap(page, 'Escape', 300);
  await page.waitForFunction(() => window.game.scene.getScene('EncounterScene').choices.length > 0);
  const after = await words(page, 'EncounterScene', 'panel');
  t.check('After a victory: each of the six things, and a new best', ['✓ | Victory', '✓ | Two different combos', '· | Switch inside a combo', '· | Lose under 40% health', 'A NEW BEST'].every((w) => after.includes(w)), after);
  await shot(page, 'after');

  await inScene(page, 'EncounterScene', "s.scene.start('JourneyScene', { page: 3 });");
  await scene(page, 'JourneyScene');
  await tap(page, 'Tab', 200);
  const book = await words(page, 'JourneyScene', 'shown');
  t.check('TAB leads on to the page of Aethera', (await inScene(page, 'JourneyScene', 'return s.page')) === 4 && ['WHAT THE PLACES REMEMBER', 'The South Wall', 'Send him to Teren', 'The Missing Brother', 'KIRAN'].every((w) => book.includes(w)), book);
  t.check('What has not been found stays a question mark', !/VEYR|The Last Bell|THE UNBROKEN RECORD/.test(book));
  await shot(page, 'page');
  for (const k of ['d', 's', 'Enter']) await tap(page, k, 60);
  t.check('There is nothing to choose there, and TAB goes round', (await inScene(page, 'JourneyScene', 'return s.page')) === 4);
  await tap(page, 'Tab', 200);
  t.check('And back to the missions', (await inScene(page, 'JourneyScene', 'return s.page')) === 0);
  await page.close();

  const phone = await openPhone(browser, url, t);
  await fresh(phone, true);
  await inScene(phone, 'MenuScene', "s.scene.start('JourneyScene', { page: 4 });");
  await scene(phone, 'JourneyScene');
  await shot(phone, 'phone');
  await phone.close();

  const early = await openGame(browser, url, t);
  await early.evaluate(() => window.game.scene.getScene('MenuScene').scene.start('JourneyScene', { page: 3 }));
  await scene(early, 'JourneyScene');
  await tap(early, 'Tab', 200);
  t.check('A new player has no such page', (await inScene(early, 'JourneyScene', 'return s.page')) === 0 && !/AETHERA/.test(await words(early, 'JourneyScene', 'shown')));
  await early.close();
  return t;
}
