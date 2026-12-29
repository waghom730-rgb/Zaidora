// Chapter 1 in the real game: from the prologue's end onto the road, the people, a quest from start to end, and the chapter's end.
import { Suite, activeScenes, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/chapter1-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const walk = (page, body) => inScene(page, 'WalkScene', body);
const place = (page, region, spot) => page.waitForFunction(([r, p]) => { const s = window.game.scene.getScene('WalkScene'); return window.game.scene.isActive('WalkScene') && s.region === r && s.spot === p && !s.leaving && !s.cameras.main.fadeEffect.isRunning; }, [region, spot], { timeout: 30000 });
const words = (page, key) => inScene(page, key, "return s.children.list.filter((o) => o.text && o.visible).map((o) => o.text).join(' | ')");
/** Beside someone, and through everything they say. */
async function hear(page, x) {
  await walk(page, `s.kai.x = ${x};`);
  await wait(page, 80);
  await tap(page, 'Enter', 120);
  for (let i = 0; i < 40 && (await walk(page, 'return s.talking')); i++) await tap(page, 'Enter', 50);
}

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', "profile.save.story.step = 'done'; profile.persistGuest(); s.scene.start('StoryScene', {});");
  await scene(page, 'StoryScene');
  t.check('The prologue ends by offering Chapter 1', /PROLOGUE COMPLETE/.test(await words(page, 'StoryScene')) && /CHAPTER 1: {2}THE THREE GATES/.test(await words(page, 'StoryScene')));
  await tap(page, 'Enter');
  await place(page, 0, 0);
  t.check('and it begins on foot, from the left', (await walk(page, 'return s.kai.x')) < 200);
  await wait(page, 300);
  await shot(page, 'start');
  t.check('The goal of the chapter is on screen, and somebody is waiting', /CHAPTER 1 {3}Earn the three seals {2}0\/3/.test(await walk(page, 'return s.tracker.text')) && (await walk(page, 'return s.locals[0].mark.text')) === '!');

  await walk(page, 's.kai.x = 360;');
  await wait(page, 80);
  t.check('Beside someone, their name', (await walk(page, 'return s.prompt.text')).startsWith('TOMO'));
  await tap(page, 'Enter', 500);
  await shot(page, 'talk');
  t.check('They speak, one line at a time', await walk(page, 'return s.talking && s.talk.line === 0 && s.dialogue.nameText.text.startsWith("TOMO")'));
  await tap(page, 'Escape', 150);
  t.check('Escape skips to the end, and the quest is taken', await walk(page, "return !s.talking && profile.save.quests.letter === 1 && s.note.text === 'New quest:  The Winter Letter' && s.tracker.text.includes('The Winter Letter:  Take the letter')"), await walk(page, 'return s.note.text + s.tracker.text'));
  await shot(page, 'quest');
  await page.reload();
  await scene(page, 'MenuScene');
  t.check('It is saved', (await inScene(page, 'MenuScene', 'return profile.save.quests.letter')) === 1);

  await inScene(page, 'MenuScene', "s.scene.start('WalkScene', { at: 'korea' })");
  await place(page, 0, 2);
  t.check('Whoever it is for is marked', (await walk(page, 'return s.locals[0].mark.text')) === '?');
  await hear(page, 380);
  await wait(page, 100);
  await shot(page, 'letter-done');
  t.check('Delivered: it says what it brought, and leaves the list', /done.*\+60 XP {2}\+40 coins/.test(await walk(page, 'return s.note.text')) && !(await walk(page, 'return s.tracker.text')).includes('Letter'), await walk(page, 'return s.note.text'));

  await walk(page, "s.scene.start('WalkScene', { at: 'china' })");
  await wait(page, 200);
  await place(page, 0, 1);
  await hear(page, 600);
  await shot(page, 'bo');
  await walk(page, 's.kai.x = 420;');
  await wait(page, 80);
  t.check('The stone beside the child can still be read', (await walk(page, 'return s.prompt.text')).startsWith('A carved stone'));
  // Two parries in a fight, by the game's own log.
  await walk(page, "s.scene.start('FightScene', { road: 'china' })");
  await scene(page, 'FightScene');
  await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0; const m = s.log.marks(); s.log.marks = () => ({ ...m, hits: 20, parries: 2 }); s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  t.check('A real fight with two parries counts', (await inScene(page, 'EncounterScene', 'return profile.save.quests.parry')) === 2);
  await tap(page, 'Escape', 200);
  await tap(page, 'Enter');
  await place(page, 0, 1);
  await hear(page, 600);
  t.check('and Bo is told', (await walk(page, 'return profile.save.quests.parry')) === 3);

  // The commander, the pictures and the end of the chapter.
  await walk(page, "for (const id of ['japan', 'korea']) profile.clearRoad(id); s.scene.start('WalkScene', { at: 'gatekeeper' });");
  await wait(page, 200);
  await place(page, 0, 3);
  await hear(page, 400);
  await shot(page, 'pass');
  await walk(page, "s.scene.start('EncounterScene', { id: 'gatekeeper', at: 'after' })");
  await scene(page, 'EncounterScene');
  await tap(page, 'Escape', 200); // his words
  await tap(page, 'Enter', 200); // the reward
  await tap(page, 'Escape', 700); // the region's last words
  await wait(page, 700);
  await shot(page, 'order');
  t.check('The chapter closes with the Order, only heard', await inScene(page, 'EncounterScene', "return !!s.picture && s.picture.texture.key === 'story-order' && s.lines.length === 5"));
  for (let i = 0; i < 2; i++) await tap(page, 'Enter', 60);
  t.check('and the messenger speaks', (await inScene(page, 'EncounterScene', 'return s.dialogue.nameText.text')) === 'SHADOW MESSENGER', await inScene(page, 'EncounterScene', 'return s.dialogue.nameText.text'));
  await tap(page, 'Escape', 700);
  await shot(page, 'road');
  await tap(page, 'Escape', 300);
  const card = await words(page, 'EncounterScene');
  await shot(page, 'card');
  t.check('Then it is counted up', ['CHAPTER 1 COMPLETE', 'Side quests  2/3', 'A carved stone still to find', 'CHAPTER 2:  '].every((w) => card.includes(w)), card);
  await tap(page, 's', 80);
  await tap(page, 'Enter');
  await place(page, 0, 3);
  await hear(page, 400);
  t.check('Staying behind, the last quest can be finished', (await walk(page, 'return profile.save.quests.pass')) === 2);
  await walk(page, "s.scene.start('EncounterScene', { id: 'gatekeeper', at: 'after' })");
  await scene(page, 'EncounterScene');
  for (const k of ['Escape', 'Enter', 'Escape', 'Escape', 'Escape', 'Enter']) await tap(page, k, 350);
  await place(page, 1, 0);
  t.check('and the way on leads into Chapter 2, on foot', (await activeScenes(page)).join() === 'WalkScene' && (await walk(page, 'return s.tracker.text')).startsWith('CHAPTER 2'));
  t.check('where two new people are waiting', (await walk(page, "return s.locals.map((l) => l.mark.text).join('')")) === '!!');
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', "profile.save.story.step = 'done'; s.scene.start('WalkScene', { at: 'japan', from: 'left' });");
  await place(page, 0, 0);
  await tapGame(page, 430, 540);
  await page.waitForFunction(() => window.game.scene.getScene('WalkScene').talking, null, { timeout: 15000 });
  await wait(page, 600);
  await shot(page, 'phone-talk');
  t.check('Phone: a tap walks to someone and they speak', (await walk(page, 'return s.talk.person.id')) === 'tomo');
  for (let i = 0; i < 20 && (await walk(page, 'return s.talking')); i++) { await tapGame(page, 640, 300); await wait(page, 60); }
  await wait(page, 100);
  await shot(page, 'phone-quest');
  t.check('Phone: taps go through it, and the quest is taken', (await walk(page, 'return profile.save.quests.letter')) === 1);
  await inScene(page, 'WalkScene', "for (const id of ['japan', 'china', 'korea', 'gatekeeper']) profile.clearRoad(id); s.scene.start('EncounterScene', { id: 'gatekeeper', at: 'after' })");
  await scene(page, 'EncounterScene');
  await inScene(page, 'EncounterScene', 's.closing([])');
  await wait(page, 300);
  await shot(page, 'phone-card');
  const over = await inScene(page, 'EncounterScene', 'const [a, b] = s.choiceTexts; return [a.y, b.y, s.panel.filter((o) => o.text && o.y > 280 && o.y < 440).map((o) => o.y + o.height / 2)].flat()');
  t.check('Phone: the card holds its words above its buttons', Math.max(...over.slice(2)) < over[0] - 34 && over[1] + 34 < 610, over.join());
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('chapter1');
  await desk(browser, url, t);
  await phone(browser, url, t);
  return t;
}
