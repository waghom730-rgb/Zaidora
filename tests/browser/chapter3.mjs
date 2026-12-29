// Chapter 3 in the real game: its people, the evidence after a fight, the way home for Nadya, the notice, the two closing
// pictures, and a phone. SHOTS=<dir> saves screenshots.
import { Suite, openGame, tap, wait } from './harness.mjs';
import { openPhone, tapGame } from './touch.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/chapter3-${name}.png` });
const scene = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k) && window.game.scene.getScene(k).cameras.main.fadeEffect.isRunning === false, key, { timeout: 30000 });
const inScene = (page, key, body) => page.evaluate(([k, b]) => new Function('s', 'profile', b)(window.game.scene.getScene(k), window.zaikora.profile), [key, body]);
const walk = (page, body) => inScene(page, 'WalkScene', body);
const place = (page, region, spot) => page.waitForFunction(([r, p]) => { const s = window.game.scene.getScene('WalkScene'); return window.game.scene.isActive('WalkScene') && s.region === r && s.spot === p && !s.leaving && !s.cameras.main.fadeEffect.isRunning; }, [region, spot], { timeout: 30000 });
const words = (page, key) => inScene(page, key, "return s.children.list.filter((o) => o.text && o.visible).map((o) => o.text).join(' | ')");
const SPOTS = ['india', 'france', 'russia', 'judge'];
const open = "profile.save.story.step = 'done'; for (const id of ['japan', 'china', 'korea', 'gatekeeper', 'thailand', 'philippines', 'indonesia', 'twinfang']) profile.clearRoad(id);";

async function go(page, spot) {
  await page.evaluate((at) => window.game.scene.getScenes(true)[0].scene.start('WalkScene', { at }), SPOTS[spot]);
  await wait(page, 200);
  await place(page, 2, spot);
}
/** Beside this person with the real prompt, and through everything they say. `pic`: a picture of the first line. */
async function hear(page, id, pic) {
  await walk(page, `s.kai.x = s.locals.find((l) => l.person.id === '${id}').person.x + 80;`);
  await wait(page, 80);
  await tap(page, 'Enter', 120);
  const who = await walk(page, 'return s.talk?.person.id');
  if (pic) {
    await wait(page, 700);
    await shot(page, pic);
  }
  for (let i = 0; i < 60 && (await walk(page, 'return s.talking')); i++) await tap(page, 'Enter', 50);
  return who === id;
}
const step = (page, q) => walk(page, `return profile.save.quests.${q} ?? 0`);
const note = (page) => walk(page, 'return s.note.text');

async function desk(browser, url, t) {
  const page = await openGame(browser, url, t);
  await inScene(page, 'MenuScene', open);
  await go(page, 0);
  t.check('Two people outside the closed kalari, both with something new', (await walk(page, 'return s.locals.map((l) => l.person.id + l.mark.text).join()')) === 'unni!,devika!');
  t.check('Unni asks about the notice', (await hear(page, 'unni', 'unni')) && (await step(page, 'notice')) === 1);
  t.check('Devika asks for evidence', (await hear(page, 'devika', 'devika')) && (await step(page, 'evidence')) === 1);
  await walk(page, 's.kai.x = 460;');
  await wait(page, 80);
  t.check('The stone between them can be read', (await walk(page, 'return s.prompt.text')).startsWith('A carved stone'));

  // A fight here, counted by the game's own log.
  await walk(page, "s.scene.start('FightScene', { road: 'india' })");
  await scene(page, 'FightScene');
  await inScene(page, 'FightScene', "s.phase = 'fight'; s.phaseTimer = 0; const m = s.log.marks(); s.log.marks = () => ({ ...m, hits: 20, styles: ['karate', 'capoeira', 'kalaripayattu'] }); s.p2.hp = 0; s.p2.setState('ko');");
  await scene(page, 'EncounterScene');
  t.check('A fight with all three arts counts', (await inScene(page, 'EncounterScene', 'return profile.save.quests.evidence')) === 2);

  await go(page, 1);
  t.check('Nadya asks her question', (await hear(page, 'nadya', 'nadya')) && (await step(page, 'grain')) === 1);
  await walk(page, "profile.clearRoad('france')");
  await go(page, 2);
  t.check('Baba Zoya answers it', (await hear(page, 'zoya', 'zoya')) && (await step(page, 'grain')) === 2);
  await go(page, 1);
  t.check('and Nadya hears it', (await hear(page, 'nadya')) && (await step(page, 'grain')) === 3 && /\+110 XP {2}\+80 coins/.test(await note(page)), await note(page));
  await walk(page, "profile.clearRoad('russia')");
  await go(page, 3);
  t.check('The clerk takes the evidence', (await hear(page, 'clerk', 'clerk')) && (await step(page, 'evidence')) === 3 && /\+130 XP {2}\+90 coins {2}\+1 shard/.test(await note(page)), await note(page));
  t.check('and Mira has something to ask', (await hear(page, 'mira', 'mira')) && (await step(page, 'mask')) === 1);

  // The Iron Judge, and the chapter's end.
  await walk(page, "s.scene.start('EncounterScene', { id: 'judge', at: 'after' })");
  await scene(page, 'EncounterScene');
  await tap(page, 'Escape', 200); // the last words
  await tap(page, 'Enter', 200); // the reward
  await tap(page, 'Escape', 1200); // the region's last words
  await shot(page, 'lighthouse');
  t.check('The chapter closes at a dark lighthouse', await inScene(page, 'EncounterScene', "return s.picture?.texture.key === 'story-lighthouse' && s.lines.length === 5"));
  await tap(page, 'Escape', 1200);
  await shot(page, 'camp');
  t.check('then by a fire, where Mira speaks under her name', (await inScene(page, 'EncounterScene', 'return s.picture?.texture.key + s.dialogue.nameText.text')) === 'story-campMIRA');
  await tap(page, 'Escape', 300);
  const card = await words(page, 'EncounterScene');
  await shot(page, 'card');
  t.check('Then it is counted up', ['CHAPTER 3 COMPLETE', 'Side quests  2/4', 'CHAPTER 4:  THE SEA OF ANSWERS'].every((w) => card.includes(w)), card);
  await tap(page, 's', 80);
  await tap(page, 'Enter');
  await place(page, 2, 3);
  await go(page, 0);
  t.check('Back at the kalari, the notice comes down', (await hear(page, 'unni')) && (await step(page, 'notice')) === 2, await note(page));
  await page.reload();
  await scene(page, 'MenuScene');
  t.check('It is all saved', (await inScene(page, 'MenuScene', 'const q = profile.save.quests; return [q.evidence, q.grain, q.notice].join()')) === '3,3,2');
  await page.close();
}

async function phone(browser, url, t) {
  const page = await openPhone(browser, url, t);
  await inScene(page, 'MenuScene', `${open} s.scene.start('WalkScene', { at: 'india', from: 'left' });`);
  await place(page, 2, 0);
  await tapGame(page, 690, 540);
  await page.waitForFunction(() => window.game.scene.getScene('WalkScene').talking, null, { timeout: 15000 });
  await wait(page, 600);
  await shot(page, 'phone-talk');
  t.check('Phone: a tap walks to Devika, past Unni and the stone', (await walk(page, 'return s.talk.person.id')) === 'devika');
  for (let i = 0; i < 30 && (await walk(page, 'return s.talking')); i++) { await tapGame(page, 640, 300); await wait(page, 60); }
  t.check('Phone: and the quest is taken', (await step(page, 'evidence')) === 1);
  await page.context().close();
}

export async function run(browser, url) {
  const t = new Suite('chapter3');
  await desk(browser, url, t);
  await phone(browser, url, t);
  return t;
}
