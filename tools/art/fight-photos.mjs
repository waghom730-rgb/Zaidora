// Photographs Kai's drawn moves at the moment of the blow in a real fight, and checks that every drawing of each is shown.
//   SHOTS=<dir> BROWSER_GPU=1 node tools/art/fight-photos.mjs   (ONLY=kaDragon,kaLunge for some of them)
import fs from 'node:fs';
import { launchBrowser, openGame, place, setCpu, startScene, startServer, Suite, wait, waitForFight, installHooks } from '../../tests/browser/harness.mjs';
const MOVES = process.env.ONLY?.split(',') ?? ['kaLead', 'kaRound', 'kaReverse', 'kaFront', 'lowKick', 'kaLunge', 'kaDragon', 'kaSide', 'kaBreaker'];
const server = await startServer(), browser = await launchBrowser(), t = new Suite('kai-moves');
try {
  const page = await openGame(browser, `${server.url.replace(/\/$/, '')}/?newart=1`, t);
  await page.evaluate(() => { const { profile } = window.zaikora; profile.save.story.step = 'done'; });
  await startScene(page, 'FightScene', { road: 'japan' });
  await waitForFight(page);
  await installHooks(page);
  await setCpu(page, 'idle');
  const about = await page.evaluate(() => { const s = window.game.scene.getScene('FightScene'); return { style: s.p1.style.id, sheet: !!s.r1.drawing }; });
  t.check('Kai stands in Karate with the drawn sheet', about.style === 'karate' && about.sheet, JSON.stringify(about));
  for (const id of MOVES) {
    await place(page, 560, 675, 100, 100);
    await wait(page, 350);
    const end = await page.evaluate(async (id) => {
      const { MOVES } = await import('/src/combat/moves.ts');
      const s = window.game.scene.getScene('FightScene'), m = MOVES[id], hp = s.p2.hp, seen = [];
      let photo = null, last = 0; const states = [], hp1 = s.p1.hp;
      s.p1.startMove(m, id === 'lowKick');
      return new Promise((done) => {
        const end = (more) => { s.events.off('postupdate', look); done({ last, states, hurt: hp1 - s.p1.hp, seen, hit: hp - s.p2.hp, photo: photo && photo !== true ? photo : null, ...more }); };
        const look = () => {
          const d = s.r1.drawing, both = `${s.p1.state}/${s.p2.state}`; if (states.at(-1) !== both) states.push(both);
          if (s.p1.state === 'attack') {
            const n = d.visible ? d.frame.name : 'JOINTED';
            if (seen.at(-1) !== n) seen.push(n);
            last = s.p1.moveFrame;
            if (!photo && s.p1.moveFrame >= m.startup + 1) { photo = true; s.game.renderer.snapshot((img) => { photo = img.src; }); }
          } else if (photo && photo !== true) end();
        };
        s.events.on('postupdate', look);
        setTimeout(() => end({ timeout: true, state: s.p1.state, frame: s.p1.moveFrame }), 3000);
      });
    }, id);
    if (process.env.SHOTS && end.photo) fs.writeFileSync(`${process.env.SHOTS}/${id}.png`, Buffer.from(end.photo.split(',')[1], 'base64'));
    delete end.photo;
    const drawn = (end.seen ?? []).filter((n) => n.startsWith(`kai_karate_${id}_`)).length;
    t.check(`${id}: every drawing is shown and it lands`, drawn >= 6 && !(end.seen ?? ['x']).includes('JOINTED') && end.hit > 0, JSON.stringify({ ...end, seen: end.seen.length }));
  }
} finally { await browser.close(); await server.close(); }
console.log(`${t.passed} passed, ${t.failed} failed`, t.pageErrors.join(' | '));
