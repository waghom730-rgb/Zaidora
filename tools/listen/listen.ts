// The listening page: every sound of the game, to be played one by one and judged. Built by build.mjs into one file.
import { AETHERA } from '../../src/systems/audio/aethera';
import { AMBIENCE, AmbiencePlayer, DETAILS, ROOMS, roomImpulse } from '../../src/systems/audio/ambience';
import { FIGHTING } from '../../src/systems/audio/fighting';
import { MusicPlayer, TRACKS, type TrackName } from '../../src/systems/audio/music';
import { ECHO_SFX, SFX, SFX_NAMES, type Sfx } from '../../src/systems/audio/sfx';
import type { SfxSpec } from '../../src/systems/audio/spec';
import { FOES } from '../../src/road';
import { ARENAS } from '../../src/arena/arenas';

const GROUPS: [string, string, Sfx[]][] = [
  ['Karate', 'Short and sharp, with the sleeve cracking at the end.', ['karateSwing', 'karateGreat', 'karateHit', 'breathKarate']],
  ['Capoeira', 'A leg coming round, and more than one turn.', ['spinSwing', 'spinLong', 'switchCapoeira']],
  ['Kalaripayattu', 'Low, from a planted foot; an open hand.', ['kalariSwing', 'kalariSurge', 'palmHit', 'switchKalari']],
  ['Kai', 'Crimson: a deep drum and fire.', ['hitKai', 'chargeKai', 'tempestStep', 'hurtKai', 'abWave', 'waveImpact', 'tpCharge', 'ultRoar']],
  ['Mira', 'A bowl answering softly.', ['hitMira', 'chargeMira', 'hurtMira', 'abMoon', 'moonImpact', 'abHarmony', 'healTick', 'ultBloom']],
  ['Ren', 'The blow, then the wind of it.', ['hitRen', 'chargeRen', 'hurtRen', 'abShift', 'abDisc', 'windImpact', 'ultNorth']],
  ['Kaen and Yoru', 'Fire catching; sound drawn in.', ['hitKaen', 'hurtKaen', 'fireball', 'fireballImpact', 'hitYoru', 'hurtYoru', 'dash']],
  ['The masters', 'An older man, and someone behind a mask.', ['hurtElder', 'hurtShade']],
  ["Ravi's duel", 'Drawn, crossed, turned aside, and Agni Vyuha.', ['swordDraw', 'bladeSwing', 'bladeHeavy', 'bladeHit', 'steelClash', 'shieldBlock', 'bashSwing', 'bashHit', 'swordParry', 'agniCharge', 'agniSwing', 'agniHit', 'bladeGround', 'swordDrop']],
  ['Wrestling', 'Cloth and belt, and a heavy body put down.', ['gripCloth', 'slamHeavy', 'throwGrab', 'throwSlam', 'throwEscape']],
  ['Echo Vision (Aethera)', 'Old glass, far away. “Right” gives another note each time.', [...ECHO_SFX]],
  ['Feet', 'One step on each floor.', ['footWood', 'footSand', 'footGrass', 'footStone', 'footSnow', 'footMat', 'step', 'jump', 'land']],
  ['Guard and blows', '', ['punchLight', 'punchHeavy', 'kickLight', 'kickHeavy', 'block', 'guardHeavy', 'parry', 'counter', 'guardBreak', 'thud', 'ko']],
];
const words = (s: string): string => s.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^ab /, 'ability: ').replace(/^tp /, 'tempest: ').replace(/^ult /, 'ultimate: ');
const isNew = (n: string): boolean => n in FIGHTING;

let ctx: AudioContext | null = null;
let around: AmbiencePlayer | null = null;
let music: MusicPlayer | null = null;
const made = new Map<string, Promise<AudioBuffer[]>>();
async function render(s: SfxSpec): Promise<AudioBuffer[]> {
  const out: AudioBuffer[] = [];
  for (let v = 0; v < s.variants; v++) {
    const off = new OfflineAudioContext(1, Math.ceil(s.dur * 44100), 44100);
    s.render(off, off.destination, 0, v);
    const b = await off.startRendering();
    const d = b.getChannelData(0);
    const peak = d.reduce((p, x) => Math.max(p, Math.abs(x)), 0) || 1;
    for (let i = 0; i < d.length; i++) d[i] *= s.level / peak;
    out.push(b);
  }
  return out;
}
function start(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    // As loud beside the effects as in the game at its usual settings.
    const g = ctx.createGain();
    g.gain.value = 0.6;
    g.connect(ctx.destination);
    around = new AmbiencePlayer(ctx, g, render);
    // A little under the effects, as in the game.
    const m = ctx.createGain();
    m.gain.value = 0.55;
    m.connect(ctx.destination);
    music = new MusicPlayer(ctx, m);
  }
  void ctx.resume();
  return ctx;
}
let echo: ConvolverNode | null = null;
let echoLevel = 0;
const turn = new Map<string, number>();
async function play(key: string, s: SfxSpec): Promise<void> {
  const c = start();
  if (!made.has(key)) made.set(key, render(s));
  const takes = await made.get(key)!;
  const n = turn.get(key) ?? 0;
  turn.set(key, n + 1);
  const src = c.createBufferSource();
  src.buffer = takes[n % takes.length];
  src.connect(c.destination);
  if (echo) {
    const g = c.createGain();
    g.gain.value = echoLevel;
    src.connect(g).connect(echo);
  }
  src.start();
}

// ------------------------------------------------------------------ what the listener thinks

const KEY = 'zaikora.listening';
const said: Record<string, 'good' | 'bad'> = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
})();
const total = document.getElementById('total')!;
function judge(key: string, what: 'good' | 'bad', row: HTMLElement): void {
  if (said[key] === what) delete said[key];
  else said[key] = what;
  try {
    localStorage.setItem(KEY, JSON.stringify(said));
  } catch {
    // Kept for this visit only.
  }
  paint(key, row);
}
function paint(key: string, row: HTMLElement): void {
  for (const b of row.querySelectorAll<HTMLButtonElement>('[data-say]')) b.setAttribute('aria-pressed', String(said[key] === b.dataset.say));
  const all = document.querySelectorAll('.row').length;
  const v = Object.values(said);
  total.textContent = `${v.length} of ${all} judged: ${v.filter((x) => x === 'good').length} good, ${v.filter((x) => x === 'bad').length} to redo`;
}
const button = (text: string, label: string, on: () => void): HTMLButtonElement => {
  const b = document.createElement('button');
  b.textContent = text;
  b.setAttribute('aria-label', label);
  b.onclick = on;
  return b;
};
function row(key: string, name: string, about: string, on: (b: HTMLButtonElement) => void): HTMLElement {
  const r = document.createElement('div');
  r.className = 'row';
  const p = button('▶', `Play ${name}`, () => on(p));
  p.className = 'play';
  const t = document.createElement('div');
  t.className = 'name';
  t.append(name);
  const small = document.createElement('small');
  small.textContent = about;
  t.append(small);
  r.append(p, t);
  for (const [what, text] of [['good', 'Good'], ['bad', 'Redo']] as const) {
    const b = button(text, `${name}: ${text}`, () => judge(key, what, r));
    b.dataset.say = what;
    r.append(b);
  }
  queueMicrotask(() => paint(key, r));
  return r;
}
function section(title: string, about: string, into: string): HTMLElement {
  const d = document.createElement('details');
  const s = document.createElement('summary');
  s.textContent = title;
  const p = document.createElement('p');
  p.textContent = about;
  d.append(s, p);
  document.getElementById(into)!.append(d);
  return d;
}

for (const [title, about, names] of GROUPS) {
  const s = section(title, about, 'effects');
  for (const n of names) s.append(row(n, words(n), `${SFX[n].variants > 1 ? `${SFX[n].variants} versions, press again` : 'one version'}${isNew(n) ? '  ·  new' : ''}`, () => void play(n, SFX[n])));
}
const listed = new Set(GROUPS.flatMap(([, , n]) => n));
const rest = section('Everything else', 'Abilities, the match, and the menus.', 'effects');
for (const n of SFX_NAMES) if (!listed.has(n)) rest.append(row(n, words(n), `${SFX[n].variants > 1 ? `${SFX[n].variants} versions` : 'one version'}`, () => void play(n, SFX[n])));

let playing: HTMLButtonElement | null = null;
const roads = section('The 51 places', 'Let each one run for half a minute: some things are heard only now and then. Blows from the lists above echo as they would there.', 'places');
const kingdom = section('Aethera: 13 places of the fourth chapter', 'Not in the game yet.', 'places');
const KINGDOM: Record<string, string> = { ashRider: 'The Pass Above Aethera', aeGate: 'The gate', aeMarket: 'The market', aePaths: 'The meeting of the paths', amara: 'The Courtyard of Repeating Steps', kiran: 'The Fallen District', suriya: 'The Forest That Moves', aePalace: 'The palace', aeArchive: 'The archive', veyr: 'The Chamber of Echoes', aeWaterfall: 'Behind the waterfall', aeShrine: 'The night shrine', aeStair: 'The hidden stair' };
for (const [id, a] of Object.entries({ ...AMBIENCE, ...AETHERA })) {
  const foe = FOES.get(id.slice(5));
  const name = foe ? `${foe.place}` : (ARENAS as Record<string, { name: string }>)[id]?.name ?? KINGDOM[id.slice(5)] ?? id;
  (id in AETHERA ? kingdom : roads).append(row(`place:${id}`, name, [foe?.name, ...a.beds.map(([b]) => words(b)), ...a.now.map(([d]) => words(d))].filter(Boolean).join(', '), (b) => {
    const c = start();
    const again = playing === b;
    if (playing) playing.textContent = '▶';
    playing = again ? null : b;
    around!.go(again ? null : id);
    echo?.disconnect();
    echo = null;
    const r = ROOMS[a.room];
    if (!again && a.room !== 'open' && r) {
      echo = c.createConvolver();
      echo.buffer = roomImpulse(c, a.room);
      echo.connect(c.destination);
      echoLevel = r.level;
    }
    if (!again) b.textContent = '■';
  }));
}
const tunes = section('Music', "Each piece from its beginning. The guardian's grows with the fight: press the next phase while it plays.", 'places');
let tune: HTMLButtonElement | null = null;
const TUNES: [TrackName, number, string][] = Object.values(TRACKS).flatMap((t): [TrackName, number, string][] => (t.name === 'guardian' ? [0, 1, 2, 3].map((n) => [t.name, n, `${t.title}, phase ${n + 1}`]) : [[t.name, 0, t.title]]));
for (const [name, phase, title] of TUNES) {
  tunes.append(row(`music:${name}${phase || ''}`, title, name, (b) => {
    start();
    const again = tune === b;
    if (tune) tune.textContent = '▶';
    tune = again ? null : b;
    music!.intensity = phase;
    if (again) music!.stop(0.4);
    else {
      music!.play(name, 0.4);
      b.textContent = '■';
    }
  }));
}
const inst = section('Instruments and details by themselves', 'So that nobody has to wait for them.', 'places');
for (const [n, s] of Object.entries(DETAILS)) inst.append(row(`detail:${n}`, words(n), '', () => void play(`d:${n}`, s)));

document.getElementById('copy')!.onclick = async (e) => {
  const text = `ZAIKORA sounds\nTo redo: ${Object.keys(said).filter((k) => said[k] === 'bad').join(', ') || 'none'}\nGood: ${Object.keys(said).filter((k) => said[k] === 'good').join(', ') || 'none'}`;
  const b = e.currentTarget as HTMLButtonElement;
  try {
    await navigator.clipboard.writeText(text);
    b.textContent = 'Copied';
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    b.after(box);
    box.select();
  }
  setTimeout(() => (b.textContent = 'Copy my answers'), 2000);
};
