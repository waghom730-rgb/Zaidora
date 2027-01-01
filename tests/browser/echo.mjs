// Echo Vision in the real game: all five memories, with keys and on a phone, and the decisions that follow from them.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame, tapKey } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/echo-${name}.png` });
const walk = (page, body) => page.evaluate((b) => new Function('s', 'profile', b)(window.game.scene.getScene('WalkScene'), window.zaikora.profile), body);
const until = (page, body) => page.waitForFunction((b) => new Function('s', b)(window.game.scene.getScene('WalkScene')), body, { timeout: 60000 });
const settled = (page, id) => until(page, `return window.game.scene.isActive('WalkScene') && s.here?.id === '${id}' && !s.leaving && !s.cameras.main.fadeEffect.isRunning`);
/** A place of Aethera, in a save made with the game's own rules: the archive is open and Bram has his battle back. */
async function visit(page, at, story = 5) {
  await page.evaluate(async ({ at, story }) => {
    const P = await import('/shared/progression.js');
    const p = window.zaikora.profile;
    let s = P.newSave();
    s.story.step = 'done';
    const win = (...ids) => ids.forEach((id) => (s = P.clearRoad(s, id).save));
    win(...P.ROAD.slice(0, 3).flat(), 'ashRider');
    s.quests.echoes = 3;
    win('amara', 'kiran', 'suriya');
    s.quests.echoes = story;
    if (story > 9) win('veyr');
    s.quests.oldSoldier = 3;
    s.quests.southWall = 1;
    p.save = P.sanitizeSave(s);
    p.persistGuest();
    const now = window.game.scene.getScenes(true).find((x) => x.scene.key !== 'TouchScene');
    now.scene.start('WalkScene', { at });
  }, { at, story });
  await wait(page, 150);
  await settled(page, at);
}
const courtyard = (page) => visit(page, 'amara');
const look = async (page) => { await tap(page, 'v'); await until(page, 'return s.echo.on && s.echo.shown === 1'); };
/** Through whatever is being said, until `body`. */
const listen = async (page, body = 'return !s.talking') => { for (let i = 0; i < 40 && !(await walk(page, body)); i++) await tap(page, 'Enter', 60); };
const ready = (page) => until(page, "return s.kai.state === 'idle'");

async function keys(browser, url, t) {
  const page = await openGame(browser, url, t);
  await courtyard(page);
  const before = await walk(page, 'return JSON.stringify(profile.save)');
  await shot(page, 'off');
  await tap(page, 'v');
  await until(page, 'return s.echo.on && s.echo.shown === 1');
  await wait(page, 300);
  await shot(page, 'on');
  t.check('V darkens the room and shows three echoes', await walk(page, 'return s.echo.shades.length === 3 && s.echo.shades.every((x) => x.rig.root.alpha > 0.3) && s.masterRig.root.alpha < 0.3'));
  await until(page, "return s.echo.shades.some((x) => x.fighter.state === 'attack')");
  t.check('They repeat their movements, each in its own place', await walk(page, 'return s.echo.shades.every((x) => x.fighter.x === x.shade.x)'));

  const stand = async (id) => { await ready(page); await walk(page, `s.kai.x = s.echo.memory.shades.find((x) => x.id === '${id}').x - 40; s.prompt.setText('');`); await until(page, 'return s.prompt.text'); };
  await stand('sweep');
  t.check('Beside one the game says what to press', /sweeping low[^]*ENTER/.test(await walk(page, 'return s.prompt.text')), await walk(page, 'return s.prompt.text'));
  await tap(page, 'Enter');
  await until(page, "return s.kai.state === 'attack'");
  t.check('The hero does the movement, and a wrong start gives a hint', await walk(page, 'return s.echo.recall.misses === 1 && s.note.text === s.echo.memory.hints[0]'));

  await stand('strike');
  await tap(page, 'Enter', 60);
  await stand('sweep');
  await tap(page, 'Enter', 60);
  t.check('Two right ones are kept', await walk(page, 'return s.echo.recall.found.length === 2'));
  await shot(page, 'two');
  await stand('kick');
  await tap(page, 'Enter', 60);
  await until(page, 'return s.talking && s.echo.whole');
  await wait(page, 900);
  await shot(page, 'whole');
  for (let i = 0; i < 24 && (await walk(page, 'return s.talking')); i++) await tap(page, 'Enter', 60);
  await wait(page, 2700);
  await shot(page, 'after');
  t.check('The third makes the memory whole, and it can be read to the end', await walk(page, 'return !s.talking && s.echo.whole && s.echo.shades.every((x) => x.rig.root.alpha === 0)'));
  await tap(page, 'Escape');
  await until(page, 'return !s.echo.on && s.echo.shown === 0');
  t.check('Escape only ends Echo Vision, and the room is as before', await walk(page, "return !s.leaving && s.masterRig.root.alpha === 1 && s.friends.every((f) => f.rig.root.alpha === 1)"));
  t.check('The memory is saved and paid once, and nothing else in the save has moved', await walk(page, `const was = ${before}, now = profile.save; return now.memories.join() === 'lesson' && now.xp + now.level > was.xp + was.level && JSON.stringify([was.quests, was.aethera, was.campaign]) === JSON.stringify([now.quests, now.aethera, now.campaign]);`));
  await tap(page, 'v');
  await until(page, 'return s.echo.on && s.note.text');
  t.check('Looking again shows what was found, not the puzzle', await walk(page, "return s.echo.whole && s.note.text === s.echo.memory.after && !s.prompt.text"));
  await tap(page, 'v');
  await tap(page, 'Tab');
  t.check("A controller's Back button (Tab) opens it too", await walk(page, 'return s.echo.on'));
  await walk(page, "s.scene.start('WalkScene', { at: 'gate' })");
  await wait(page, 100);
  await settled(page, 'gate');
  await tap(page, 'v');
  t.check('A place with nothing to remember is not changed', await walk(page, 'return s.echo === null'));
  await page.close();
}

/** The four others: by what is on the screen, with one mistake each. */
async function others(browser, url, t) {
  const page = await openGame(browser, url, t);
  const stand = async (x) => { await ready(page); await walk(page, `s.kai.x = ${x}; s.prompt.setText('');`); await until(page, 'return s.prompt.text'); };
  const wrongFirst = async (x, name) => {
    await stand(x);
    await tap(page, 'Enter', 60);
    t.check(`${name}: a wrong answer gives a hint`, await walk(page, 'return s.echo.recall.misses === 1 && s.note.text === s.echo.memory.hints[0]'), await walk(page, 'return s.note.text'));
  };
  const kept = async (id) => {
    await until(page, 'return s.talking && s.echo.whole');
    await listen(page);
    t.check(`${id}: solved, told and saved`, await walk(page, `return profile.save.memories.includes('${id}') && /Memory kept/.test(s.note.text)`), await walk(page, 'return s.note.text'));
  };

  await visit(page, 'kiran');
  await look(page);
  await wait(page, 300);
  await shot(page, 'street');
  await wrongFirst(330, 'The street');
  await stand(680);
  await tap(page, 'Enter', 60);
  await kept('street');

  await visit(page, 'palace');
  await look(page);
  await wait(page, 300);
  await shot(page, 'window');
  await wrongFirst(980, 'The window');
  await stand(590);
  await tap(page, 'Enter', 60);
  await kept('wren');

  await visit(page, 'archive');
  await look(page);
  await wait(page, 300);
  await shot(page, 'report');
  await wrongFirst(320, 'The report');
  for (const x of [675, 1080, 320]) { await stand(x); await tap(page, 'Enter', 60); }
  await kept('report');

  await visit(page, 'market');
  await look(page);
  await wrongFirst(560, 'The south wall');
  await until(page, 'return s.echo.recall.turned(s.echo.time)');
  await shot(page, 'wall');
  // A picture takes longer than the moment lasts: answer the next one.
  await until(page, 'return !s.echo.recall.turned(s.echo.time)');
  await until(page, 'return s.echo.recall.turned(s.echo.time)');
  await tap(page, 'Enter', 30);
  await kept('southWall');
  t.check('The quest goes on to what Bram should hear', await walk(page, "return profile.save.quests.southWall === 2 && /Bram/.test(s.tracker.text)"));

  // The question itself: it can wait, and once answered it is answered.
  await tap(page, 'v');
  await stand(500);
  await tap(page, 'Enter', 60);
  await listen(page, 'return !!s.panel');
  await wait(page, 200);
  await shot(page, 'question');
  await tap(page, 'Escape', 60);
  t.check('A decision can wait', await walk(page, "return !s.talking && !s.panel && !('bram' in profile.save.choices)"));
  await tap(page, 'Enter', 60);
  await listen(page, 'return !!s.panel');
  await tap(page, 's', 60);
  await tap(page, 'Enter', 60);
  t.check('Choosing is saved at once', await walk(page, "return profile.save.choices.bram === 'send' && profile.save.quests.southWall === 3"));
  await listen(page);
  await tap(page, 'Enter', 60);
  t.check('Bram speaks of it afterwards', await walk(page, "return s.talk?.words[0][1].startsWith('He told me himself')"));
  await listen(page);

  // The last record: the question comes between hearing it and the end of the story.
  await visit(page, 'veyr', 9);
  await walk(page, "profile.save = { ...profile.save, aethera: [...profile.save.aethera.filter((x) => x !== 'veyr'), 'veyr'] };");
  await walk(page, 's.kai.x = 500; s.track();');
  await tap(page, 'Enter', 60);
  await listen(page, 'return !!s.panel');
  t.check('The last record asks what should become of it', await walk(page, "return profile.save.quests.echoes === 10 && !!s.panel"));
  await tap(page, 'Enter', 60);
  await listen(page, 'return s.leaving');
  await page.waitForFunction(() => window.game.scene.isActive('EncounterScene'), null, { timeout: 20000 });
  t.check('And then the story ends as it did', await walk(page, "return profile.save.choices.record === 'read'"));
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await courtyard(page);
  await tapKey(page, 'KeyV');
  await until(page, 'return s.echo.on && s.echo.shown === 1');
  await wait(page, 300);
  await shot(page, 'phone');
  for (const x of [1090, 330, 640]) {
    const n = await walk(page, 'return s.echo.recall.found.length');
    await ready(page);
    await tapGame(page, x, 520);
    await until(page, `return s.echo.recall.found.length > ${n}`);
  }
  t.check('By touch: tapping the echoes in order walks there and solves it', await walk(page, 'return s.echo.whole && s.echo.recall.misses === 0'));
  await visit(page, 'market');
  await tapKey(page, 'KeyV');
  await until(page, 'return s.echo.on && s.echo.shown === 1');
  await tapGame(page, 700, 520);
  await until(page, 'return Math.abs(s.kai.x - 560) < 12');
  await until(page, 'return s.echo.recall.turned(s.echo.time)');
  await tapGame(page, 700, 520);
  await until(page, 'return s.echo.whole');
  t.check('By touch: the moment can be answered with one tap', true);
  await page.close();
}

export async function run(browser, url) {
  const t = new Suite('echo');
  await Promise.all([keys(browser, url, t), others(browser, url, t), phone(browser, url, t)]);
  return t;
}
