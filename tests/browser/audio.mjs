// Audio in the real game: autoplay unlock, scene music, combat sounds, duplicate protection,
// pause, cleanup when a scene ends, settings and their persistence, hidden tabs, asset fallback,
// repeated matches, and offline-rendered levels.
import { Suite, installHooks, openGame, pickMenu, place, setCpuFn, startFight, tap, wait, waitForFight, startScene } from './harness.mjs';

const dbg = (page) => page.evaluate(() => window.zaikora.audio.debug());
const sceneActive = (page, key) => page.waitForFunction((k) => window.game.scene.isActive(k), key, { timeout: 30000 });

/** Output level at the master bus over about a second (an analyser tapped onto it). */
const level = (page) =>
  page.evaluate(async () => {
    const a = window.zaikora.audio;
    const an = a.ctx.createAnalyser();
    an.fftSize = 2048;
    a.master.connect(an);
    const buf = new Float32Array(an.fftSize);
    let peak = 0;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 50));
      an.getFloatTimeDomainData(buf);
      for (const v of buf) {
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
        n++;
      }
    }
    a.master.disconnect(an);
    return { peak: +peak.toFixed(4), rms: +Math.sqrt(sum / n).toFixed(4) };
  });

/** How loud a heavy blow of the fight comes out. Measured: a browser doesn't update the number of a gate nothing passes. */
const through = (page) =>
  page.evaluate(async () => {
    const a = window.zaikora.audio;
    const an = a.ctx.createAnalyser();
    an.fftSize = 2048;
    a.fightSfx.connect(an);
    const buf = new Float32Array(an.fftSize);
    let peak = 0;
    a.play('punchHeavy');
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 25));
      an.getFloatTimeDomainData(buf);
      for (const v of buf) peak = Math.max(peak, Math.abs(v));
    }
    a.fightSfx.disconnect(an);
    return peak;
  });

/** Ends the current match at once with the given result for the player. */
const endMatch = (page, win) =>
  page.evaluate((w) => {
    const s = window.game.scene.getScene('FightScene');
    s.wins = w ? [1, 0] : [0, 1];
    (w ? s.p2 : s.p1).hp = 0;
    s.endRound('ko');
  }, win);

export async function run(browser, url) {
  const t = new Suite('audio');
  const page = await openGame(browser, url, t);

  // Asset overrides, set before the first key press (effects load with the pre-render): a real
  // 0.25 s recording for one effect, missing files for another effect and for a track.
  await page.evaluate(async () => {
    const m = await import('/src/systems/AudioManager.ts');
    const sr = 22050;
    const n = Math.round(sr * 0.25);
    const dv = new DataView(new ArrayBuffer(44 + n * 2));
    const w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF');
    dv.setUint32(4, 36 + n * 2, true);
    w(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * 2, true);
    dv.setUint16(32, 2, true);
    dv.setUint16(34, 16, true);
    w(36, 'data');
    dv.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.sin((2 * Math.PI * 440 * i) / sr) * 8000, true);
    m.AUDIO_FILES.sfx.denied = URL.createObjectURL(new Blob([dv.buffer], { type: 'audio/wav' }));
    m.AUDIO_FILES.sfx.punchLight = '/no-such-sound.wav';
    m.AUDIO_FILES.music.select = '/no-such-track.ogg';
  });

  // ------------------------------------------------------------ autoplay
  let d = await dbg(page);
  t.check('no audio context before the first key press (browser autoplay rules)', d.state === 'none' && d.wanted === 'menu', `${d.state}, wants ${d.wanted}`);
  await tap(page, 'ArrowDown', 80);
  await tap(page, 'ArrowUp', 80);
  await page.waitForFunction(() => !['no', 'running'].includes(window.zaikora.audio.debug().prerender), null, { timeout: 30000 });
  d = await dbg(page);
  const sfxCount = await page.evaluate(async () => (await import('/src/systems/audio/sfx.ts')).CORE_SFX.length);
  t.check('the first key press unlocks audio and starts the menu theme', d.state === 'running' && d.track === 'menu', `${d.state}, ${d.track}`);
  t.check('the menus\' and the common effects are rendered after the first key press', d.prerender === 'done' && d.buffers === sfxCount, `${d.prerender}, ${d.buffers}/${sfxCount}`);
  const menuLevel = await level(page);
  t.check('the menu music is audible', menuLevel.rms > 0.003, `rms ${menuLevel.rms}, peak ${menuLevel.peak}`);

  const files = await page.evaluate(() => {
    const a = window.zaikora.audio;
    const peakOf = (b) => b.getChannelData(0).reduce((p, v) => Math.max(p, Math.abs(v)), 0);
    return {
      denied: a.buffers.get('denied')?.map((b) => +b.duration.toFixed(3)),
      punch: a.buffers.get('punchLight')?.length,
      normalised: [...a.buffers.entries()]
        .filter(([k]) => k !== 'denied')
        .every(([, list]) => list.every((b) => peakOf(b) > 0.2 && peakOf(b) <= 1.0001)),
    };
  });
  t.check('a recorded file replaces its generated effect', files.denied?.length === 1 && Math.abs(files.denied[0] - 0.25) < 0.01, JSON.stringify(files.denied));
  t.check('a missing effect file falls back to the generated sound', files.punch === 3, `${files.punch} variants`);
  t.check('rendered effects are normalised, not silent and not clipping', files.normalised);

  // ------------------------------------------------------------ menu → select → VS → fight, with real keys
  await pickMenu(page, 'ARCADE LADDER');
  await tap(page, 'Enter');
  await sceneActive(page, 'CharacterSelectScene');
  await wait(page, 1200);
  d = await dbg(page);
  const selectFile = await page.evaluate(() => window.zaikora.audio.trackFiles.get('select'));
  t.check('character select plays its theme (generated, as its file is missing)', d.track === 'select' && selectFile === null && d.tracksAlive <= 2, `${d.track}, file ${selectFile}`);
  const selectLevel = await level(page);
  t.check('the select theme is audible', selectLevel.rms > 0.003, `rms ${selectLevel.rms}`);

  await tap(page, 'Enter');
  await sceneActive(page, 'VersusScene');
  await wait(page, 300);
  d = await dbg(page);
  t.check('the VS screen lets the music go so its slam lands', d.track === null && d.wanted === null, `${d.track}`);
  await wait(page, 700);
  await tap(page, 'Enter');
  await waitForFight(page);
  await installHooks(page);
  d = await dbg(page);
  t.check('the fight plays the battle theme', d.track === 'battle', `${d.track}`);

  const ready = await page
    .waitForFunction(() => window.zaikora.audio.debug().queued === 0, null, { timeout: 30000 })
    .then(() => page.evaluate(async () => {
      const m = await import('/src/systems/audio/sfx.ts');
      const s = window.game.scene.getScene('FightScene');
      const have = window.zaikora.audio.buffers;
      const need = new Set([...m.CORE_SFX, ...m.fightSfx([s.p1, s.p2])]);
      return { missing: [...need].filter((n) => !have.has(n)), extra: [...have.keys()].filter((n) => !need.has(n)) };
    }));
  t.check('a fight has the effects it needs, and no others', !ready.missing.length && !ready.extra.length, JSON.stringify(ready));
  const late = await page.evaluate(async () => {
    const m = await import('/src/systems/audio/sfx.ts');
    const a = window.zaikora.audio;
    const name = m.SFX_NAMES.find((n) => !a.buffers.has(n));
    const live = a.debug().liveSynth;
    a.play(name);
    const heard = a.debug().liveSynth - live;
    for (let i = 0; i < 100 && !a.buffers.has(name); i++) await new Promise((r) => setTimeout(r, 50));
    return { name, heard, kept: a.buffers.has(name) };
  });
  t.check('one it did not ask for is heard all the same, and is ready the next time', late.heard === 1 && late.kept, JSON.stringify(late));

  // ------------------------------------------------------------ every place there is
  const places = await page.evaluate(async () => {
    const a = window.zaikora.audio;
    const m = await import('/src/systems/audio/ambience.ts');
    const an = a.ctx.createAnalyser();
    an.fftSize = 32768;
    a.ambienceBus.connect(an);
    const buf = new Float32Array(an.fftSize);
    const out = {};
    let slowest = 0;
    let held = 0;
    for (const id of Object.keys(m.AMBIENCE)) {
      const t0 = performance.now();
      a.goTo(id);
      slowest = Math.max(slowest, performance.now() - t0);
      const until = performance.now() + 4000;
      let rms = 0;
      while (performance.now() < until && rms < 0.0012) {
        await new Promise((r) => setTimeout(r, 60));
        an.getFloatTimeDomainData(buf);
        rms = Math.sqrt(buf.reduce((n, v) => n + v * v, 0) / buf.length);
      }
      out[id] = [a.debug().place, a.debug().room, +rms.toFixed(4)];
      held = Math.max(held, a.debug().around.beds);
    }
    const silent = Object.entries(out).filter(([id, [p, , r]]) => p !== id || r < 0.0012);
    const rooms = Object.entries(m.AMBIENCE).filter(([id, x]) => out[id][1] !== x.room);
    a.goTo('dojo');
    a.ambienceBus.disconnect(an);
    return { n: Object.keys(out).length, silent, rooms: rooms.length, held, slowest: +slowest.toFixed(1) };
  });
  t.check('every place is heard, with its own walls, and lets go of the one before', places.n === 51 && !places.silent.length && !places.rooms && places.held <= 3, JSON.stringify(places));

  // Combat sounds from the existing hit and fighter events.
  await page.evaluate(() => {
    const s = window.game.scene.getScene('FightScene');
    s.p1.x = 600;
    s.p2.x = 690;
  });
  const before = await dbg(page);
  for (let i = 0; i < 6; i++) await tap(page, 'j', 260);
  await tap(page, 'k', 400);
  const after = await dbg(page);
  const hits = await page.evaluate(() => window.game.scene.getScene('FightScene').__hits.length);
  t.check('punches and kicks make sounds', hits > 0 && after.played - before.played >= hits, `${after.played - before.played} sounds for ${hits} hits`);
  const fightLevel = await level(page);
  t.check('the fight is heard in its place', (await dbg(page)).place === 'dojo');
  t.check('the battle music is audible', fightLevel.rms > 0.003, `rms ${fightLevel.rms}, peak ${fightLevel.peak}`);
  t.check('nothing clips at the output', fightLevel.peak < 1, `peak ${fightLevel.peak}`);

  const dup = await page.evaluate(() => {
    const a = window.zaikora.audio;
    const b = a.debug().dropped;
    for (let i = 0; i < 10; i++) a.play('kickLight');
    return a.debug().dropped - b;
  });
  t.check('ten identical sounds in the same instant play once', dup === 9, `${dup} dropped`);
  const flood = await page.evaluate(() => {
    const a = window.zaikora.audio;
    const names = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy', 'block', 'parry', 'counter', 'fireball', 'fireballImpact', 'dash', 'step', 'jump', 'land', 'thud', 'getUp', 'powerup'];
    for (let r = 0; r < 4; r++) for (const n of names) a.play(n);
    return a.debug().voices;
  });
  t.check('a flood of sounds stays under the voice limit', flood <= 24, `${flood} voices`);

  // ------------------------------------------------------------ pause
  await tap(page, 'Escape', 500);
  d = await dbg(page);
  t.check('pausing lowers the music', d.gains.pause < 0.5, `pause gain ${d.gains.pause}`);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/audio-pause.png` });
  t.check('the place grows quieter too, and stays', d.place === 'dojo', `${d.place}`);
  const still = d.gameVoices;
  const paused = await through(page);
  t.check('…and silences the fight', still === 0 && paused < 0.001, `${still} sounding, a blow comes through at ${paused}`);
  await tap(page, 'ArrowDown', 80); // MUSIC
  await tap(page, 'ArrowLeft', 200);
  d = await dbg(page);
  t.check('the pause screen changes the music volume', d.settings.music === 0.6, `music ${d.settings.music}`);
  await tap(page, 'ArrowRight', 100);
  await tap(page, 'Escape', 500);
  let back2 = 0;
  t.check('after a pause the fight is heard at full strength again', (back2 = await through(page)) > 0.5, `peak ${back2}`);
  d = await dbg(page);
  t.check('resuming restores the music', d.gains.pause > 0.9 && d.settings.music === 0.7, `pause gain ${d.gains.pause}`);

  // ------------------------------------------------------------ scene end cuts the fight's sounds
  await tap(page, 'Escape', 300);
  const live = await page.evaluate(() => {
    const a = window.zaikora.audio;
    a.play('ko');
    a.play('fireball');
    return a.debug().gameVoices;
  });
  await tap(page, 'q');
  await sceneActive(page, 'MenuScene');
  await wait(page, 250);
  d = await dbg(page);
  t.check('and leaves the place where it was', d.place === null && d.room === 'open', `${d.place}, ${d.room}`);
  t.check('quitting a fight cuts its sounds at once', live >= 2 && d.gameVoices === 0, `${live} playing → ${d.gameVoices}`);
  t.check('…and the menu theme comes back, un-dipped', d.track === 'menu' && d.gains.pause > 0.9, `${d.track}`);
  await wait(page, 2800);
  d = await dbg(page);
  t.check('the battle music is freed once it has faded', d.tracksAlive === 1, `${d.tracksAlive} players alive`);

  // ------------------------------------------------------------ hidden tab
  const setHidden = (hidden) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { value: h, configurable: true });
      Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  const hid = await page
    .waitForFunction(() => window.zaikora.audio.debug().state === 'suspended', null, { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  t.check('a hidden tab suspends audio', hid);
  await setHidden(false);
  const back = await page
    .waitForFunction(() => window.zaikora.audio.debug().state === 'running', null, { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  t.check('…and showing it again resumes', back);

  // ------------------------------------------------------------ sound menu and persistence
  await pickMenu(page, 'SETTINGS');
  await tap(page, 'Enter', 250);
  const open = await page.evaluate(() => window.game.scene.getScene('MenuScene').soundLayer.visible);
  await tap(page, 'ArrowLeft', 120); // master 90 → 80
  await tap(page, 'ArrowDown', 60);
  await tap(page, 'ArrowDown', 60); // EFFECTS
  await tap(page, 'ArrowLeft', 120);
  await tap(page, 'ArrowLeft', 120); // 90 → 70
  await tap(page, 'ArrowDown', 60); // VOICES
  await tap(page, 'ArrowLeft', 120); // 90 → 80
  await tap(page, 'ArrowDown', 60); // AMBIENCE
  await tap(page, 'ArrowRight', 120); // 70 → 80
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/audio-settings.png` });
  await tap(page, 'ArrowDown', 60); // SOUND on/off
  await tap(page, 'Enter', 400);
  d = await dbg(page);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zaikora.audio') ?? 'null'));
  t.check(
    'the sound menu changes the settings and saves them on this device',
    open && saved?.master === 0.8 && saved?.sfx === 0.7 && saved?.voice === 0.8 && saved?.ambience === 0.8 && saved?.music === 0.7 && saved?.muted === true,
    JSON.stringify(saved),
  );
  t.check('muting silences and suspends audio', d.settings.muted && d.state === 'suspended', d.state);
  await tap(page, 'Escape', 300);

  await page.reload();
  await sceneActive(page, 'MenuScene');
  await wait(page, 400);
  d = await dbg(page);
  t.check('settings are restored on the next visit', d.settings.master === 0.8 && d.settings.sfx === 0.7 && d.settings.muted === true, JSON.stringify(d.settings));
  await tap(page, 'm', 500);
  d = await dbg(page);
  t.check('M turns sound back on from the menu', d.settings.muted === false && d.state === 'running' && d.track === 'menu', `${d.state}, ${d.track}`);
  const label = await page.evaluate(() => window.game.scene.getScene('MenuScene').items.find((i) => i.text.includes('SETTINGS')).text);
  t.check('the SOUND menu item shows the level', label.includes('80%'), label);

  // M twice in quick succession: a suspend still in flight mustn't leave the game silent.
  await tap(page, 'm', 10);
  await tap(page, 'm', 600);
  d = await dbg(page);
  t.check('M pressed twice quickly ends with sound on', d.settings.muted === false && d.state === 'running', d.state);
  await page.keyboard.down('Meta');
  await tap(page, 'm', 200);
  await page.keyboard.up('Meta');
  d = await dbg(page);
  t.check('Cmd+M (minimise) does not toggle sound', d.settings.muted === false, String(d.settings.muted));

  // Scene changes while muted: nothing may queue up on the frozen clock and burst out on unmute.
  await tap(page, 'm', 400);
  const go = async (from, to, data) => {
    await startScene(page, to, data, from);
    await sceneActive(page, to);
    await wait(page, 300);
  };
  const versus = { difficulty: 'normal', player: 'yoru', mode: 'versus' };
  await go('MenuScene', 'CharacterSelectScene', versus);
  await go('CharacterSelectScene', 'VersusScene', versus);
  await go('VersusScene', 'FightScene', versus);
  const mutedState = await dbg(page);
  await tap(page, 'm', 600);
  d = await dbg(page);
  t.check(
    'changing scenes while muted queues nothing; unmuting starts just the current track',
    mutedState.state === 'suspended' && mutedState.tracksAlive === 0 && d.track === 'battle' && d.tracksAlive === 1,
    `muted: ${mutedState.state}, ${mutedState.tracksAlive} alive → ${d.track}, ${d.tracksAlive} alive`,
  );

  // ------------------------------------------------------------ results music and repeated matches
  let ok = true;
  let most = 0;
  const seen = [];
  for (const win of [true, false, true, false]) {
    await waitForFight(page);
    await installHooks(page);
    await endMatch(page, win);
    await sceneActive(page, 'ResultScene');
    await wait(page, 600);
    d = await dbg(page);
    seen.push(d.track);
    most = Math.max(most, d.tracksAlive, d.voices);
    if (d.track !== (win ? 'victory' : 'defeat')) ok = false;
    await page.waitForFunction(() => window.game.scene.getScene('ResultScene').saved, null, { timeout: 30000 });
    await tap(page, 'Enter'); // rematch
  }
  await waitForFight(page);
  t.check('a win plays the victory theme, a loss the defeat theme, every time', ok, seen.join(', '));
  d = await dbg(page);
  t.check('rematches go back to the battle theme', d.track === 'battle', `${d.track}`);
  await wait(page, 2800);
  d = await dbg(page);
  t.check('after four matches only one track and a handful of voices are alive', d.tracksAlive === 1 && most <= 24, `${d.tracksAlive} tracks; most players/voices seen ${most}`);

  // ------------------------------------------------------------ every track, rendered offline
  const tracks = await page.evaluate(async () => {
    const m = await import('/src/systems/audio/music.ts');
    const out = {};
    for (const name of Object.keys(m.TRACKS)) {
      const b = await m.renderTrack(name, 12, 22050);
      let peak = 0;
      let sum = 0;
      let n = 0;
      for (let c = 0; c < b.numberOfChannels; c++) {
        for (const v of b.getChannelData(c)) {
          peak = Math.max(peak, Math.abs(v));
          sum += v * v;
          n++;
        }
      }
      out[name] = [+peak.toFixed(3), +Math.sqrt(sum / n).toFixed(4)];
    }
    return out;
  });
  const goodTracks = Object.values(tracks).every(([peak, rms]) => peak < 1.15 && rms > 0.01);
  t.check('every track renders with sound and without clipping', goodTracks, JSON.stringify(tracks));

  await page.close();

  // ------------------------------------------------------------ M on the sign-in screen
  // Nobody is signed in there; saving sound on/off then must not write over the guest's progress.
  const login = await openGame(browser, url, t, { guest: false });
  const marker = JSON.stringify({ coins: 4321, note: 'guest progress' });
  await login.evaluate((m) => {
    localStorage.setItem('zaikora.guestSave', m);
    document.activeElement?.blur();
  }, marker);
  await tap(login, 'm', 300);
  const after2 = await login.evaluate(() => ({ save: localStorage.getItem('zaikora.guestSave'), muted: window.zaikora.audio.muted }));
  t.check('M on the sign-in screen mutes without touching the guest save', after2.muted === true && after2.save === marker, after2.save?.slice(0, 60));
  await login.close();

  return t;
}

// ---------------------------------------------------------------- every move and combo
// Written out independently of sfx.ts: the swing and the limb each move should sound like.
const MOVE_SOUND = {
  jab: ['punchSwing', 'punch'],
  cross: ['punchSwing', 'punch'],
  airPunch: ['punchSwing', 'punch'],
  frontKick: ['kickSwing', 'kick'],
  lowKick: ['kickSwing', 'kick'],
  airKick: ['kickSwing', 'kick'],
  roundhouse: ['heavySwing', 'kick'],
  flameStrike: ['heavySwing', 'punch'],
  shadowSlash: ['heavySwing', 'punch'],
  shadowDash: ['dash', 'punch'],
  fireball: [null, 'fireball'],
};
const EVENT_SOUND = { projectile: 'fireball', jump: 'jump', land: 'land', dash: 'step', evade: 'step', groundImpact: 'thud', getUp: 'getUp', specialStart: 'powerup' };

/**
 * Plays every move and combo for both fighters against a standing CPU (plus a block, a parry
 * and a counter hit) and checks that each swing, hit and body event asks for the right sound.
 */
export async function moveSounds(browser, url) {
  const t = new Suite('audio-moves');
  const page = await openGame(browser, url, t);
  await tap(page, 'ArrowDown', 60); // unlock audio
  const problems = [];
  const heard = new Set();
  const counts = { swings: 0, hits: 0, events: 0 };
  const hurt = new Set();

  for (const player of ['kaen', 'yoru']) {
    await startFight(page, { player });
    await page.evaluate(() => {
      const s = window.game.scene.getScene('FightScene');
      const a = window.zaikora.audio;
      if (!a.__logged) {
        const play = a.play.bind(a);
        a.play = (name, o) => {
          window.__sndLog?.push(['snd', name]);
          play(name, o);
        };
        a.__logged = true;
      }
      window.__sndLog = s.__log = [];
      if (s.__moveLog) return; // the scene object is reused between fights: wrap it only once
      s.__moveLog = true;
      const onHit = s.onHit.bind(s);
      s.onHit = (h) => {
        s.__log.push(['hit', h.move.id, h.blocked, !!h.parried, h.counter, h.projectile, h.move.heavy || h.ko || h.counter, h.defender.def.id]);
        onHit(h);
      };
      const drain = s.drainEvents.bind(s);
      s.drainEvents = (f) => {
        if (f.events.length) s.__log.push(['ev', f.def.id, f.move?.id ?? null, [...f.events]]);
        drain(f);
      };
    });

    const close = () => place(page, 600, 690);
    const routes = [
      ['J', ['j']],
      ['J, J', ['j', 'j']],
      ['J, J, U', ['j', 'j', 'u']],
      ['U', ['u']],
      ['U, I', ['u', 'i']],
      ['K', ['k']],
      ['J, K', ['j', 'k']],
      ['U, K', ['u', 'k']],
      ['I', ['i']],
    ];
    for (const [, keys] of routes) {
      await close();
      await wait(page, 120);
      for (const k of keys) await tap(page, k, 110);
      await wait(page, 1700); // let knockdowns finish (ground impact, get-up)
    }
    // Low kick from a crouch.
    await close();
    await page.keyboard.down('s');
    await wait(page, 120);
    await tap(page, 'u', 700);
    await page.keyboard.up('s');
    // Air punch and air kick: jump in place right next to the CPU.
    for (const k of ['j', 'u']) {
      await place(page, 640, 700);
      await wait(page, 120);
      await tap(page, 'w', 140);
      await tap(page, k, 900);
    }
    // Special (Fireball / Shadow Dash) with a full bar.
    await place(page, 500, player === 'kaen' ? 900 : 800, 100, 0);
    await wait(page, 150);
    await tap(page, 'l', 1700);
    // Blocked jab.
    await close();
    await setCpuFn(page, 'return { block: true };');
    await wait(page, 200);
    await tap(page, 'j', 600);
    // Parried jab: the CPU presses block just before the jab becomes active.
    await close();
    await setCpuFn(page, 'const p = s.p1; return { block: p.state === "attack" && !!p.move && p.moveFrame >= p.move.startup - 3 };');
    await wait(page, 150);
    await tap(page, 'j', 900);
    // Counter hit: jab the CPU while its heavy attack is starting up.
    await close();
    await setCpuFn(page, 'if (s.__heavyDone) return {}; if (s.p2.state === "idle") { s.__heavyDone = true; return { heavy: true }; } return {};');
    await wait(page, 60);
    await tap(page, 'j', 1200);

    const log = await page.evaluate(() => window.game.scene.getScene('FightScene').__log);
    // Each hit or event is followed directly by the sounds it asked for.
    for (let i = 0; i < log.length; i++) {
      const e = log[i];
      if (e[0] === 'snd') continue;
      const sounds = [];
      for (let j = i + 1; j < log.length && log[j][0] === 'snd'; j++) sounds.push(log[j][1]);
      sounds.forEach((n) => heard.add(n));
      const need = [];
      if (e[0] === 'hit') {
        counts.hits++;
        const [, move, blocked, parried, counter, projectile, heavy, defender] = e;
        if (parried) need.push('parry');
        else if (blocked) need.push(projectile ? 'shotBlock' : 'block');
        else {
          const limb = projectile ? 'fireball' : (MOVE_SOUND[move]?.[1] ?? `a known move, not ${move}`);
          need.push(limb === 'fireball' ? 'fireballImpact' : `${limb}${heavy ? 'Heavy' : 'Light'}`);
          if (counter) need.push('counter');
          if (sounds.some((n) => n.startsWith('hurt'))) hurt.add(defender);
        }
      } else {
        const [, , move, events] = e;
        for (const ev of events) {
          counts.events++;
          if (ev === 'whoosh') {
            counts.swings++;
            // An attack cut short in the same frame has no move left; the game then uses the punch swing.
            need.push(move ? (MOVE_SOUND[move]?.[0] ?? `a known move, not ${move}`) : 'punchSwing');
          } else if (EVENT_SOUND[ev]) need.push(EVENT_SOUND[ev]);
        }
      }
      for (const n of need) if (!sounds.includes(n)) problems.push(`${player}: ${JSON.stringify(e)} → ${sounds.join('+') || 'nothing'} (wanted ${n})`);
    }
  }

  const moves = Object.keys(MOVE_SOUND);
  const swingsHeard = ['punchSwing', 'kickSwing', 'heavySwing', 'dash', 'fireball'].filter((n) => heard.has(n));
  const impactsHeard = ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy', 'fireballImpact'].filter((n) => heard.has(n));
  t.check(
    'every move and combo, for both fighters, asks for its own swing and impact',
    problems.length === 0 && counts.swings >= 30 && counts.hits >= 30,
    problems.length ? problems.slice(0, 4).join(' | ') : `${counts.swings} swings, ${counts.hits} hits, ${moves.length} moves`,
  );
  t.check('all swing and impact sounds were heard', swingsHeard.length === 5 && impactsHeard.length === 5, [...swingsHeard, ...impactsHeard].join(', '));
  t.check(
    'block, parry, counter, knockdown, get-up, jump, land and power-up sounds were heard',
    ['block', 'parry', 'counter', 'thud', 'getUp', 'jump', 'land', 'powerup'].every((n) => heard.has(n)),
    ['block', 'parry', 'counter', 'thud', 'getUp', 'jump', 'land', 'powerup'].filter((n) => !heard.has(n)).join(', ') || 'all',
  );
  t.check('both fighters react to being hit with their own voice', hurt.has('kaen') && hurt.has('yoru') && heard.has('hurtKaen') && heard.has('hurtYoru'), [...hurt].join(', '));
  await page.close();
  return t;
}

// ---------------------------------------------------------------- special-move themes
/** Each fighter's special brings in their theme, the battle track drops under it and returns. */
export async function specialMusic(browser, url) {
  const t = new Suite('audio-themes');
  const page = await openGame(browser, url, t);
  await tap(page, 'ArrowDown', 60); // unlock audio
  await page.waitForFunction(() => window.zaikora.audio.debug().prerender === 'done', null, { timeout: 30000 });
  const rendered = await page.evaluate(() =>
    [...window.zaikora.audio.themes.entries()].map(([name, b]) => {
      const d = b.getChannelData(0);
      const rms = (from, to) => Math.sqrt(d.slice(from * b.sampleRate, to * b.sampleRate).reduce((n, v) => n + v * v, 0) / ((to - from) * b.sampleRate));
      return { name, body: rms(0.2, 3), end: rms(b.duration - 0.05, b.duration), peak: d.reduce((p, v) => Math.max(p, Math.abs(v)), 0) };
    }),
  );
  t.check(
    'both special themes are rendered: audible, not clipping, ending in silence',
    rendered.length === 2 && rendered.every((r) => r.body > 0.03 && r.peak <= 0.851 && r.end < 0.002),
    rendered.map((r) => `${r.name} rms ${r.body.toFixed(3)} end ${r.end.toFixed(4)}`).join(', '),
  );

  for (const player of ['kaen', 'yoru']) {
    await startFight(page, { player });
    await place(page, 400, 1000, 100, 0);
    await wait(page, 150);
    await tap(page, 'l', 450);
    let d = await dbg(page);
    t.check(`${player}'s special plays their theme and drops the battle music under it`, d.theme === player && d.track === 'battle' && d.gains.special < 0.35, `${d.theme}, battle at ${d.gains.special?.toFixed(2)}`);
    const lvl = await level(page);
    t.check(`…without clipping (${player})`, lvl.peak < 1 && lvl.rms > 0.01, `peak ${lvl.peak}, rms ${lvl.rms}`);
    const back = await page
      .waitForFunction(() => ((d) => d.theme === null && d.gains.special > 0.95)(window.zaikora.audio.debug()), null, { timeout: 8000 })
      .then(() => true, () => false);
    t.check(`…then the battle music swells back (${player})`, back);
  }

  // No energy, no theme.
  await place(page, 400, 1000, 0, 0);
  await tap(page, 'l', 200);
  let d = await dbg(page);
  t.check('a special without energy plays no theme', d.theme === null, `${d.theme}`);

  // The CPU's special replaces the player's theme; leaving the fight cuts it.
  await place(page, 400, 1000, 100, 100);
  await tap(page, 'l', 700);
  await setCpuFn(page, 'return { special: s.p2.state === "idle" && s.energy.get(s.p2) === 100 };');
  await wait(page, 350);
  d = await dbg(page);
  t.check("the CPU's special takes the music over", d.theme === 'kaen', `${d.theme}`);
  await startScene(page, 'MenuScene', {}, 'FightScene');
  await sceneActive(page, 'MenuScene');
  await wait(page, 900);
  d = await dbg(page);
  t.check('leaving the fight cuts the theme and restores the music level', d.theme === null && d.gains.special > 0.95 && d.track === 'menu', `${d.theme}, ${d.gains.special}`);
  await page.close();
  return t;
}

// ---------------------------------------------------------------- Aethera, and spoken lines
/** The echoes, the kingdom's places, the guardian's music as it grows, and the announcer's call. */
export async function aethera(browser, url) {
  const t = new Suite('audio-aethera');
  const page = await openGame(browser, url, t);
  await tap(page, 'ArrowDown', 60); // unlock audio
  await page.waitForFunction(() => window.zaikora.audio.debug().prerender === 'done', null, { timeout: 30000 });

  const places = await page.evaluate(async () => {
    const a = window.zaikora.audio;
    const { AETHERA } = await import('/src/systems/audio/aethera.ts');
    const an = a.ctx.createAnalyser();
    an.fftSize = 32768;
    a.ambienceBus.connect(an);
    const buf = new Float32Array(an.fftSize);
    const bad = [];
    for (const [id, x] of Object.entries(AETHERA)) {
      a.goTo(id);
      const until = performance.now() + 4000;
      let rms = 0;
      while (performance.now() < until && rms < 0.0012) {
        await new Promise((r) => setTimeout(r, 60));
        an.getFloatTimeDomainData(buf);
        rms = Math.sqrt(buf.reduce((n, v) => n + v * v, 0) / buf.length);
      }
      const d = a.debug();
      if (d.place !== id || d.room !== x.room || rms < 0.0012) bad.push([id, d.place, d.room, rms]);
    }
    a.goTo(null);
    a.ambienceBus.disconnect(an);
    return { n: Object.keys(AETHERA).length, bad };
  });
  t.check('all thirteen places of Aethera are heard, each with its own walls', places.n === 13 && !places.bad.length, JSON.stringify(places));

  await page.evaluate(async () => {
    const { ECHO_SFX } = await import('/src/systems/audio/sfx.ts');
    window.zaikora.audio.prepare(ECHO_SFX);
  });
  const ready = await page.waitForFunction(() => ['echoOn', 'echoOff', 'echoRight', 'echoWrong', 'echoWhole'].every((n) => window.zaikora.audio.buffers.has(n)), null, { timeout: 10000 }).then(() => true, () => false);
  const heard = await page.evaluate(async () => {
    const a = window.zaikora.audio;
    const before = a.debug().played;
    for (const n of ['echoOn', 'echoRight', 'echoWrong', 'echoWhole', 'echoOff']) a.play(n);
    return a.debug().played - before;
  });
  t.check('the five echoes can be made ready, and are heard', ready && heard === 5, `${ready}, ${heard}`);

  // Lines: a spoken line is stood in for by a tone of a known length.
  await page.evaluate(() => {
    const line = (seconds, f) => {
      const rate = 22050;
      const n = Math.round(seconds * rate);
      const v = new DataView(new ArrayBuffer(44 + n * 2));
      const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
      text(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); text(8, 'WAVEfmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      text(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin((i / rate) * f * 2 * Math.PI) * 9000, true);
      return URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' }));
    };
    window.__lines = { long: line(1.6, 300), short: line(0.5, 500), other: line(1.6, 400) };
    window.zaikora.audio.loadLines(Object.values(window.__lines));
  });
  await wait(page, 400);
  const say = (which, duck = true) => page.evaluate(([w, d]) => window.zaikora.audio.say(window.__lines[w], { duck: d }), [which, duck]);
  const which = async () => {
    const [d, l] = await page.evaluate(() => [window.zaikora.audio.debug(), window.__lines]);
    return { line: Object.keys(l).find((k) => l[k] === d.line) ?? d.line, dip: d.gains.say, lines: d.lines };
  };
  await say('long');
  await wait(page, 350);
  let d = await which();
  t.check('a line is spoken, and the music goes down under it', d.line === 'long' && d.dip < 0.5 && d.lines === 3, JSON.stringify(d));
  const loud = await page.evaluate(async () => {
    const a = window.zaikora.audio;
    const an = a.ctx.createAnalyser();
    a.voiceBus.connect(an);
    const buf = new Float32Array(an.fftSize);
    await new Promise((r) => setTimeout(r, 80));
    an.getFloatTimeDomainData(buf);
    a.voiceBus.disconnect(an);
    return buf.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
  });
  t.check('it comes out at the volume of the voices, whatever its recording was', loud > 0.6 && loud < 0.95, `${loud.toFixed(2)}`);
  await say('other');
  await wait(page, 150);
  d = await which();
  t.check('a new line replaces the one being spoken', d.line === 'other', JSON.stringify(d));
  await wait(page, 2900);
  d = await which();
  t.check('when it ends the music comes back', d.line === null && d.dip > 0.95, JSON.stringify(d));
  await say('short', false);
  await wait(page, 200);
  d = await which();
  t.check('a line can be spoken without touching the music', d.line === 'short' && d.dip > 0.95, JSON.stringify(d));
  await page.evaluate(() => window.zaikora.audio.setMuted(true));
  await wait(page, 300);
  await say('long');
  await wait(page, 200);
  await page.evaluate(() => window.zaikora.audio.setMuted(false));
  await wait(page, 700);
  d = await which();
  t.check('nothing is said while muted, nor made up for afterwards', d.line === null, JSON.stringify(d));

  // Two asked for at once, neither loaded: only the second may be heard.
  const race = await page.evaluate(async () => {
    const a = window.zaikora.audio;
    const { long, other } = window.__lines;
    a.lines.clear();
    a.say(long);
    a.say(other);
    await new Promise((r) => setTimeout(r, 350));
    return a.debug().line === other;
  });
  t.check('of two lines asked for at once the later is spoken', race);

  // The guardian.
  await page.evaluate(() => {
    const a = window.zaikora.audio;
    a.music('guardian', 0.1);
    a.intensity(3);
  });
  await wait(page, 600);
  let g = await dbg(page);
  t.check("the guardian's music plays, as far along as it is told", g.track === 'guardian' && g.intensity === 3, `${g.track} ${g.intensity}`);
  await page.evaluate(() => window.zaikora.audio.intensity(99));
  g = await dbg(page);
  t.check('and no further than there is music for', g.intensity === 3, `${g.intensity}`);

  // A pause and the end of a fight stop a line.
  await startFight(page);
  g = await dbg(page);
  t.check('another scene begins again from the quiet beginning', g.intensity === 0, `${g.intensity}`);
  await say('long');
  await wait(page, 120);
  const spoken = (await which()).line;
  await page.evaluate(() => window.zaikora.audio.setPaused(true));
  await wait(page, 150);
  d = await which();
  t.check('a pause stops the line', spoken === 'long' && d.line === null, `${spoken}, ${JSON.stringify(d)}`);
  await page.evaluate(() => window.zaikora.audio.setPaused(false));
  await say('long');
  await wait(page, 120);
  await startScene(page, 'MenuScene', {}, 'FightScene');
  await sceneActive(page, 'MenuScene');
  await wait(page, 500);
  d = await which();
  t.check('leaving the fight stops it too, and gives the music back', d.line === null && d.dip > 0.9, JSON.stringify(d));
  await page.close();
  return t;
}
