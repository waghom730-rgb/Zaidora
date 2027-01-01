// Runs every browser suite against a fresh dev server. Exit code 1 on any failure or page error.
//   npm run test:browser            (starts its own Vite server)
//   BROWSER_GPU=1 node tests/browser/run.mjs flow   (macOS: one suite, drawn on the GPU; safe to run several at once)
//   BASE_URL=http://localhost:5173 npm run test:browser   (use a server that's already running)
import { launchBrowser, startServer } from './harness.mjs';
import * as aethera from './aethera.mjs';
import * as echo from './echo.mjs';
import * as announcer from './announcer.mjs';
import * as world from './world.mjs';
import * as veyr from './veyr.mjs';
import * as ledger from './ledger.mjs';
import * as joining from './joining.mjs';
import * as abilities from './abilities.mjs';
import * as tempest from './tempest.mjs';
import * as audio from './audio.mjs';
import * as challenges from './challenges.mjs';
import * as walk from './walk.mjs';
import * as second from './second.mjs';
import * as controls from './controls.mjs';
import * as cpu from './cpu.mjs';
import * as duel from './duel.mjs';
import * as masters from './masters.mjs';
import * as depth from './depth.mjs';
import * as engines from './engines.mjs';
import * as flow from './flow.mjs';
import * as online from './online.mjs';
import * as journey from './journey.mjs';
import * as lab from './lab.mjs';
import * as mastery from './mastery.mjs';
import * as progression from './progression.mjs';
import * as road from './road.mjs';
import * as specials from './specials.mjs';
import * as stability from './stability.mjs';
import * as story from './story.mjs';
import * as tales from './tales.mjs';
import * as touch from './touch.mjs';
import * as chapter1 from './chapter1.mjs';
import * as chapter2 from './chapter2.mjs';
import * as chapter3 from './chapter3.mjs';
import * as training from './training.mjs';
import * as ultimate from './ultimate.mjs';
import * as vfx from './vfx.mjs';

const only = process.argv.slice(2);
const suites = { flow, vfx, story, tales, 'tales-all': { run: tales.all }, road, 'road-fights': { run: road.fights }, 'road-end': { run: road.end }, 'road-all': { run: road.all }, 'road-walk': { run: road.walk }, controls, specials, stability, progression, audio, cpu, training, touch, lab, mastery, journey, chapter1, chapter2, chapter3, aethera, echo, announcer, world, veyr, ledger, joining, 'aethera-fights': { run: aethera.fights }, duel, masters, challenges, walk, second, depth, ultimate, blossom: { run: ultimate.blossom }, abilities, 'abilities-touch': { run: abilities.touch }, 'abilities-cpu': { run: abilities.cpu }, tempest, 'tempest-touch': { run: tempest.touch }, 'audio-moves': { run: audio.moveSounds }, online, 'online-team': { run: online.teams }, 'online-lost': { run: online.lost }, 'online-touch': { run: online.touch }, 'online-pad': { run: online.pad }, 'online-invite': { run: online.invite }, 'audio-themes': { run: audio.specialMusic }, engines };

const server = await startServer();
const browser = await launchBrowser();
let failed = 0;
let passed = 0;
try {
  for (const [name, suite] of Object.entries(suites)) {
    if (only.length && !only.includes(name)) continue;
    console.log(`\n${name}`);
    const result = await suite.run(browser, server.url, server);
    passed += result.passed;
    failed += result.failed;
    if (result.pageErrors.length) {
      failed++;
      console.log(`  FAIL  page errors: ${result.pageErrors.join(' | ')}`);
    }
  }
} catch (err) {
  failed++;
  console.error('\nSuite crashed:', err);
} finally {
  await browser.close();
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
