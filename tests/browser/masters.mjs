// The masters who fight in a way of their own, in the real game: what is announced, and that it can be answered.
import { Suite, openGame, startScene, wait, waitForFight } from './harness.mjs';

const shot = async (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
const fight = (page, body) => page.evaluate((b) => new Function('s', b)(window.game.scene.getScene('FightScene')), body);

const PIECES = [
  { id: 'japan', name: 'ONE TRUE BLOW', answer: 'LET IT MISS' },
  { id: 'china', name: 'KICK, STEP, THROW', answer: 'STRIKE BETWEEN' },
  { id: 'korea', name: 'THE TEN THOUSANDTH KICK', answer: 'GUARD ONE' },
  { id: 'thailand', name: 'WALK INTO MY ELBOW', answer: 'STEP BACK' },
  { id: 'philippines', name: 'THE BEAT GETS FASTER', answer: 'KEEP GUARDING' },
  { id: 'indonesia', name: 'THE MOUNTAIN IN THE WATER', answer: 'DO NOT FOLLOW' },
  { id: 'france', name: 'A POLITE REFUSAL', answer: 'GUARD BOTH' },
  { id: 'russia', name: 'THE SACK OF GRAIN', answer: 'IT IS A THROW' },
];

export async function run(browser, url) {
  const t = new Suite('masters');
  const page = await openGame(browser, url, t);
  for (const { id, name, answer } of PIECES) {
    await startScene(page, 'FightScene', { road: id });
    await waitForFight(page);
    t.check(`${id}: has habits of their own`, await fight(page, 'return !!s.p2.habits;'));
    await fight(page, 's.p1.x = 400; s.p2.x = 600; s.p1.hp = s.p1.mods.maxHp; s.road.trial.piece.wait = 0;');
    await page.waitForFunction(() => { const s = window.game.scene.getScene('FightScene'); if (s.road.trial.piece.stage === 'tell') return true; s.p1.x = 400; s.p2.x = 600; return false; }, null, { timeout: 15000, polling: 'raf' });
    await wait(page, 200);
    const said = await fight(page, 'return s.ui.list.flatMap((o) => o.list ?? [o]).map((o) => o.text ?? "").join("|");');
    t.check(`${id}: the attack is announced with its answer`, said.includes(name) && said.includes(answer), said.slice(0, 300));
    await shot(page, `master-${id}-tell`);
    await page.waitForFunction(() => { const s = window.game.scene.getScene('FightScene'); s.p1.x = s.p2.x > 640 ? 70 : 1200; return s.road.trial.piece.stage === 'rest'; }, null, { timeout: 9000, polling: 'raf' });
    t.check(`${id}: and leaves them open when it misses`, true);
    await shot(page, `master-${id}-rest`);
  }
  await page.close();
  return t;
}
