// Aethera answers what the player did: places before and after, who is there, and the stair behind the shelf.
import { Suite, openGame, tap, wait } from './harness.mjs';

const walk = (page, body) => page.evaluate((b) => new Function('s', 'profile', b)(window.game.scene.getScene('WalkScene'), window.zaikora.profile), body);
const until = (page, body) => page.waitForFunction((b) => new Function('s', b)(window.game.scene.getScene('WalkScene')), body, { timeout: 60000 });
const settled = (page, id) => until(page, `return window.game.scene.isActive('WalkScene') && s.here?.id === '${id}' && !s.leaving && !s.cameras.main.fadeEffect.isRunning`);

/** Goes to a place in a save that is this far. `done`: the whole story and every side quest. */
async function visit(page, at, { won = [], story = 3, quests = {}, choices = {}, done = false } = {}) {
  await page.evaluate(async ({ at, won, story, quests, choices, done }) => {
    const P = await import('/shared/progression.js');
    const p = window.zaikora.profile;
    let s = P.newSave();
    s.story.step = 'done';
    for (const id of [...P.ROAD.slice(0, 3).flat(), 'ashRider']) s = P.clearRoad(s, id).save;
    Object.assign(s, { aethera: P.AETHERA.filter((x) => done || x === 'ashRider' || won.includes(x)), choices });
    s.quests = done ? Object.fromEntries([...P.AETHERA_QUESTS, P.ECHOES].map((q) => [q.id, q.steps.length])) : { echoes: story, ...quests };
    if (done || story > 4) s.memories = P.MEMORIES.map((m) => m.id);
    p.save = P.sanitizeSave(s);
    p.persistGuest();
    window.game.scene.getScenes(true).find((x) => x.scene.key !== 'TouchScene').scene.start('WalkScene', { at });
  }, { at, won, story, quests, choices, done });
  await wait(page, 150);
  await settled(page, at);
}
const who = (page) => walk(page, "return [...s.locals.map((l) => l.person.id), ...s.marks.map((m) => m.thing.id)].join()");

export async function run(browser, url) {
  const t = new Suite('world');
  const page = await openGame(browser, url, t);
  const shot = async (name) => { await wait(page, 350); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/world-${name}.png` }); };

  await visit(page, 'market');
  t.check('At first the market is as it was', !/daroHome/.test(await who(page)) && (await walk(page, "return s.note.text")) === '', await who(page));
  await shot('market-before');
  await visit(page, 'market', { won: ['amara', 'kiran'], quests: { brother: 3 } });
  t.check('What came back is told once, and Daro is home', /Fallen District|begun to paint/.test(await walk(page, 'return s.note.text')) && /daroHome/.test(await who(page)), await walk(page, 'return s.note.text'));
  await shot('market-mid');
  await visit(page, 'kiran', { won: ['amara', 'kiran'], quests: { brother: 3 } });
  t.check('In the Fallen District somebody has a lamp out, and the man at the window has gone', /oda/.test(await who(page)) && !/daro/.test(await who(page)), await who(page));
  await shot('district');
  await visit(page, 'paths', { won: ['suriya'] });
  await shot('paths');

  await visit(page, 'archive', { won: ['amara', 'kiran', 'suriya'], story: 6, choices: { elira: 'show' } });
  await walk(page, 's.kai.x = 1080;');
  await until(page, "return s.near?.id === 'toStair'");
  await tap(page, 'Enter', 60);
  for (let i = 0; i < 20 && !(await walk(page, "return s.here.id === 'stair'")); i++) await tap(page, 'Enter', 120);
  await settled(page, 'stair');
  t.check('Behind the third shelf there is a stair', /herRefusal/.test(await who(page)), await who(page));
  await shot('stair');
  await visit(page, 'archive', { won: ['amara', 'kiran', 'suriya'], story: 6, choices: { elira: 'hide' } });
  t.check('And none for whoever said that it could wait', !/toStair/.test(await who(page)));

  for (const at of ['gate', 'market', 'amara', 'palace']) {
    await visit(page, at, { done: true, choices: { bram: 'send', elira: 'show', record: 'read' } });
    await shot(`end-${at}`);
  }
  t.check('At the end Wren is in the palace', /wrenHere/.test(await who(page)), await who(page));
  await page.close();
  return t;
}
