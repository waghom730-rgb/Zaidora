// Mira's and Ren's own stories: choosing a chapter, winning, losing, the last chapters, all ten fights, and touch.
import { Suite, activeScenes, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/tales-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', b)(window.game.scene.getScene(k)), [key, body]);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.guestSave')));
const open = (page, key, data = {}) => page.evaluate(([k, d]) => window.game.scene.getScenes(true)[0].scene.start(k, d), [key, data]);
const lists = (page) => page.evaluate(async () => { const P = await import('/shared/progression.js'); return { road: P.ROAD.flat(), ...P.TALES }; });
const seed = (page, cleared, tales) => page.evaluate(([c, t]) => {
  const { profile } = window.zaikora;
  profile.save.story.step = 'done';
  profile.save.campaign.cleared = c;
  profile.save.tales = t;
  profile.persistGuest();
}, [cleared, tales]);
/** The fight begins at once, against someone who only stands there. */
async function live(page) {
  await scene(page, 'FightScene');
  await inScene(page, 'FightScene', `
    s.phase = 'fight'; s.phaseTimer = 0;
    for (const f of [s.p1, s.p2]) f.setState('idle');
    const none = Object.fromEntries(Object.keys(s.ai.getInput()).map((k) => [k, false])); s.ai = { getInput: () => ({ ...none }), reset() {}, readOf: () => 0 };`);
}
const finish = async (page, who) => {
  await inScene(page, 'FightScene', `s.${who}.hp = 0; s.${who}.setState('ko');`);
  await scene(page, 'EncounterScene');
  await wait(page, 200);
};

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  const { road, mira, ren } = await lists(page);
  await seed(page, [], []);
  await open(page, 'RoadScene');
  await scene(page, 'RoadScene');
  await wait(page, 200);
  await tap(page, 't');
  await scene(page, 'TalesScene');
  t.check('T on the map opens the two stories', (await activeScenes(page)).join() === 'TalesScene');
  await shot(page, 'new');
  await tap(page, 'd', 100);
  await tap(page, 'Enter', 500);
  t.check('A chapter waits for the one before it', (await activeScenes(page)).join() === 'TalesScene' && (await inScene(page, 'TalesScene', 'return s.hint.text')).includes('chapter before'));
  await tap(page, 'a', 100);
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  await wait(page, 200);
  t.check('The first chapter begins with the story itself', (await inScene(page, 'EncounterScene', 'return s.title.text')) === 'THE THIRTY-FIRST NOTE');
  for (let i = 0; i < 40 && !(await inScene(page, 'EncounterScene', 'return s.leaving')); i++) await tap(page, 'Enter', 60);
  await live(page);
  const who = await inScene(page, 'FightScene', 'return [s.p1.def.name, !!s.p1.def.ultimate, s.p1.mods.maxHp, s.p2.def.name, s.arenaId].join()');
  t.check('Mira herself fights, without her ultimate yet', who === 'MIRA,false,100,DEVIKA,road:miraDevika', who);

  await finish(page, 'p1');
  await tap(page, 'Escape', 200);
  await tap(page, 's', 80);
  await tap(page, 's', 80);
  await tap(page, 'Enter');
  await scene(page, 'TalesScene');
  t.check('After a loss, the way back leads to the stories, with nothing won', (await saved(page)).tales.length === 0 && (await inScene(page, 'TalesScene', 'return s.foe.id')) === 'miraDevika');
  await tap(page, 'Enter');
  await scene(page, 'EncounterScene');
  await open(page, 'FightScene', { road: 'miraDevika' });
  await live(page);
  await finish(page, 'p2');
  const save = await saved(page);
  t.check('Winning is saved, and does not count for the road', save.tales.join() === 'miraDevika' && !save.campaign.cleared.length && save.coins >= 40);
  await tap(page, 'Escape', 300);
  await shot(page, 'won');
  await tap(page, 'Enter');
  await scene(page, 'TalesScene');
  t.check('The next chapter is waiting', (await inScene(page, 'TalesScene', 'return s.foe.id')) === 'miraBell');

  await seed(page, [], mira.slice(0, 3));
  await open(page, 'FightScene', { road: 'miraEcho' });
  await live(page);
  await finish(page, 'p2');
  await tap(page, 'Escape', 300);
  await shot(page, 'blossom');
  t.check('Beating her echo opens Flow Blossom', await inScene(page, 'EncounterScene', 'return s.awakened && s.panel.some((o) => o.text?.includes("Flow Blossom"))'));
  await tap(page, 'Enter');
  await scene(page, 'TalesScene');
  await shot(page, 'waits');
  t.check('The last chapter says what it is waiting for', (await inScene(page, 'TalesScene', 's.row = 0; s.card = 4; s.refresh(); return s.hint.text')).includes('Kai\'s road'));

  await seed(page, road, [...mira.slice(0, 4), ...ren.slice(0, 4)]);
  await open(page, 'FightScene', { road: 'miraKai' });
  await live(page);
  await inScene(page, 'FightScene', 's.p1.x = 560; s.p2.x = 640; s.energy.add(s.p1, 100);');
  await wait(page, 100);
  const hp = await inScene(page, 'FightScene', 'return s.p2.hp');
  await tap(page, 'r', 6000);
  t.check('In the last one she can use it, on Kai', (await inScene(page, 'FightScene', 'return s.p2.hp')) < hp && (await inScene(page, 'FightScene', 'return s.p1.def.ultimate')) === 'flowBlossom');
  await tap(page, 'Escape', 300);
  await tap(page, 'q');
  await scene(page, 'TalesScene');
  t.check('Leaving a fight returns to its chapter', (await inScene(page, 'TalesScene', 'return s.foe.id')) === 'miraKai');
  await open(page, 'FightScene', { road: 'renOrin' });
  await live(page);
  await finish(page, 'p2');
  await tap(page, 'Escape', 300);
  await tap(page, 'Enter', 400);
  t.check('The last chapter closes the story', (await inScene(page, 'EncounterScene', 'return s.title.text + s.lines.length')) === 'A SONG WITHOUT AN ENDING3');
  await tap(page, 'Escape');
  await scene(page, 'TalesScene');

  await page.close();
}

/** Each of the ten fights with its own CPU. */
async function everyone(browser, url, t) {
  const page = await openGame(browser, url, t);
  const { road, mira, ren } = await lists(page);
  await seed(page, road, [...mira, ...ren]);
  const bad = [];
  let most = 0;
  for (const id of [...mira, ...ren]) {
    await open(page, 'FightScene', { road: id });
    await scene(page, 'FightScene');
    await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0; s.p1.x = 520; s.p2.x = 720; s.energy.add(s.p2, 100);");
    await wait(page, 1000);
    await shot(page, `fight-${id}`);
    if (!(await inScene(page, 'FightScene', `return s.foe?.id === '${id}' && s.p1.def.name === '${id.startsWith('mira') ? 'MIRA' : 'REN'}' && Number.isFinite(s.p1.x + s.p2.x + s.p1.hp + s.p2.hp)`))) bad.push(id);
    await open(page, 'EncounterScene', { id, at: 'before' });
    await scene(page, 'EncounterScene');
    most = Math.max(most, await page.evaluate(() => window.game.textures.getTextureKeys().filter((k) => k.startsWith('road:') || k.startsWith('arena-road:')).length));
  }
  t.check('All ten fights run, and leave nothing behind', !bad.length && most <= 9, `${bad.join()} ${most} textures`);
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await seed(page, [], []);
  await open(page, 'RoadScene');
  await scene(page, 'RoadScene');
  await wait(page, 400);
  await shot(page, 'phone-road');
  await tapKey(page, 'KeyT');
  await scene(page, 'TalesScene');
  await wait(page, 300);
  await shot(page, 'phone');
  await tapGame(page, 320, 470);
  await wait(page, 200);
  t.check('Phone: a tap picks Ren\'s story', (await inScene(page, 'TalesScene', 'return s.foe.id')) === 'renScout');
  await tapGame(page, 320, 470);
  await scene(page, 'EncounterScene');
  const long = await page.evaluate(async () => {
    const { TALES } = await import('/src/road/index.ts');
    const d = window.game.scene.getScene('EncounterScene').dialogue;
    const said = TALES.flatMap((x) => [...x.intro, ...x.outro, ...x.parts.flatMap((f) => [...f.before, ...f.after, ['foe', f.lost]])]);
    return said.filter(([, text]) => { d.say('X', '#ffffff', text); d.finish(); return d.line.y + d.line.height > d.frame.y + d.frame.h; }).map(([, text]) => text);
  });
  t.check('Phone: every line fits its box', long.length === 0, long.join(' | '));
  await tapKey(page, 'Escape');
  await wait(page, 300);
  await tapKey(page, 'Escape');
  await live(page);
  await finish(page, 'p2');
  await tapKey(page, 'Escape');
  await wait(page, 400);
  await tapGame(page, 640, await inScene(page, 'EncounterScene', 'return s.choiceTexts[0].y'));
  await scene(page, 'TalesScene');
  t.check('Phone: the chapter is won and saved', (await saved(page)).tales.join() === 'renScout');
  await page.context().close();
}

// Separate suites, so that they can run side by side.
const suite = (name, ...parts) => async (browser, url) => {
  const t = new Suite(name);
  for (const part of parts) await part(browser, url, t);
  return t;
};
export const run = suite('tales', desk, phone);
export const all = suite('tales-all', everyone);
