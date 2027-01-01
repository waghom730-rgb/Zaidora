// Server integration tests against a real MongoDB. They run only when TEST_MONGODB_URI is set
// (e.g. a local `mongod`), use a throwaway database, and drop it afterwards:
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
import type { AddressInfo } from 'node:net';
import { MongoClient } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.mjs';
import { ROAD } from '../shared/progression.js';

const URI = process.env.TEST_MONGODB_URI;
const DB = `zaikora_test_${process.pid}`;

describe.skipIf(!URI)('game server (MongoDB)', () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  let base = '';
  let client: MongoClient;

  beforeAll(async () => {
    app = await createApp({ mongoUri: URI, dbName: DB, log: {} as Console });
    await new Promise<void>((r) => app.server.listen(0, () => r()));
    base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
    client = await new MongoClient(URI as string).connect();
  });

  afterAll(async () => {
    await client?.db(DB).dropDatabase();
    await client?.close();
    await app?.close();
  });

  async function call(method: string, path: string, body?: unknown, token?: string) {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }

  const win = (p: Record<string, unknown> = {}) => ({
    report: {
      mode: 'versus', fighter: 'kaen', opponent: 'yoru', difficulty: 'hard', outcome: 'win', rounds: [2, 0],
      durationSec: 70, damageDealt: 200, damageTaken: 60, maxCombo: 4, specials: 1, parries: 2, blocks: 5,
      perfectRounds: 0, moves: { jab: 8, flameStrike: 2 }, ...p,
    },
  });

  let token = '';

  it('reports database health', async () => {
    expect((await call('GET', '/api/health')).body).toMatchObject({ ok: true, db: true });
  });

  it('validates registration input', async () => {
    expect((await call('POST', '/api/register', { username: 'a', password: 'secret1' })).status).toBe(400);
    expect((await call('POST', '/api/register', { username: 'ryu_fan', password: '123' })).status).toBe(400);
  });

  it('registers, rejects duplicates (case-insensitive) and never stores the password', async () => {
    const r = await call('POST', '/api/register', { username: 'Tester_1', password: 'hunter22' });
    expect(r.status).toBe(201);
    expect(r.body.save.level).toBe(1);
    token = r.body.token;
    expect((await call('POST', '/api/register', { username: 'tester_1', password: 'other123' })).status).toBe(409);
    const doc = await client.db(DB).collection('players').findOne({ usernameLower: 'tester_1' });
    expect(doc?.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(doc)).not.toContain('hunter22');
  });

  it('logs in with the right password only', async () => {
    expect((await call('POST', '/api/login', { username: 'tester_1', password: 'wrong!!' })).status).toBe(401);
    const r = await call('POST', '/api/login', { username: 'TESTER_1', password: 'hunter22' });
    expect(r.status).toBe(200);
    expect(r.body.player.username).toBe('Tester_1');
  });

  it('requires a valid token', async () => {
    expect((await call('GET', '/api/me')).status).toBe(401);
    expect((await call('GET', '/api/me', undefined, 'forged-token')).status).toBe(401);
    expect((await call('GET', '/api/me', undefined, token)).body.player.username).toBe('Tester_1');
  });

  it('applies match reports server-side and stores the match history', async () => {
    const r = await call('POST', '/api/matches', win(), token);
    expect(r.status).toBe(200);
    expect(r.body.rewards.coins).toBe(55);
    expect(r.body.save.stats.moves.flameStrike).toBe(2);
    const list = await call('GET', '/api/matches', undefined, token);
    expect(list.body.matches).toHaveLength(1);
    expect(list.body.matches[0]).toMatchObject({ outcome: 'win', fighter: 'kaen', parries: 2 });
  });

  it('rejects tampered reports', async () => {
    expect((await call('POST', '/api/matches', win({ damageDealt: 99999 }), token)).status).toBe(400);
    expect((await call('POST', '/api/matches', win({ mode: 'ladder', stage: 7 }), token)).status).toBe(400); // not the current stage
  });

  it('advances the ladder and saves checkpoints', async () => {
    let save;
    for (let stage = 0; stage < 3; stage++) {
      save = (await call('POST', '/api/matches', win({ mode: 'ladder', stage, difficulty: stage < 2 ? 'easy' : 'normal' }), token)).body.save;
    }
    expect(save.ladder).toMatchObject({ stage: 3, checkpoint: 3 });
    save = (await call('POST', '/api/matches', win({ mode: 'ladder', stage: 3, outcome: 'lose', rounds: [0, 2] }), token)).body.save;
    expect(save.ladder.stage).toBe(3);
  });

  it('spends coins on upgrades and rejects what you cannot afford', async () => {
    const r = await call('POST', '/api/upgrades/buy', { id: 'vitality' }, token);
    expect(r.status).toBe(200);
    expect(r.body.save.upgrades.vitality).toBe(1);
    const broke = await call('POST', '/api/items/buy', { id: 'kaenMidnight' }, token);
    expect(broke.status).toBe(400);
    expect(broke.body.error).toMatch(/coins/);
  });

  it('uses consumables and equips only owned outfits', async () => {
    const r = await call('POST', '/api/items/use', { id: 'energyTonic' }, token);
    expect(r.body.save.queued).toEqual(['energyTonic']);
    expect((await call('POST', '/api/outfits/equip', { fighter: 'kaen', id: 'kaenMidnight' }, token)).status).toBe(400);
  });

  it('keeps the story: one step at a time, only when signed in, and back after a new login', async () => {
    expect((await call('POST', '/api/story/advance', { step: 'duel' }, token)).status).toBe(400);
    expect((await call('POST', '/api/story/advance', { step: 'stranger' })).status).toBe(401);
    expect((await call('POST', '/api/story/advance', { step: 'stranger' }, token)).body.save.story).toEqual({ step: 'stranger' });
    expect((await call('POST', '/api/story/advance', { step: 'duel' }, token)).status).toBe(200);
    const again = await call('POST', '/api/login', { username: 'Tester_1', password: 'hunter22' });
    expect(again.body.save.story).toEqual({ step: 'duel' });
  });

  it('saves the style slots, and refuses a bad order', async () => {
    const mine = ['kalaripayattu', 'karate', 'capoeira'];
    expect((await call('PUT', '/api/styles', { loadout: mine }, token)).body.save.styles.loadout).toEqual(mine);
    expect((await call('PUT', '/api/styles', { loadout: ['karate', 'karate', 'karate'] }, token)).status).toBe(400);
    expect((await call('PUT', '/api/styles', { loadout: mine })).status).toBe(401);
    expect((await call('GET', '/api/me', undefined, token)).body.save.styles.loadout).toEqual(mine);
    expect((await call('GET', '/api/me', undefined, token)).body.save.story).toEqual({ step: 'duel' });
  });

  it('keeps the road: in order, paid once, only when signed in, and back after a new login', async () => {
    expect((await call('POST', '/api/road/clear', { id: 'japan' })).status).toBe(401);
    expect((await call('POST', '/api/road/clear', { id: 'gatekeeper' }, token)).status).toBe(400);
    expect((await call('POST', '/api/road/clear', { id: { $gt: '' } }, token)).status).toBe(400);
    const first = await call('POST', '/api/road/clear', { id: 'japan' }, token);
    expect(first.body.rewards).toMatchObject({ coins: 40, xp: 60 });
    const again = await call('POST', '/api/road/clear', { id: 'japan' }, token);
    expect(again.body.rewards).toMatchObject({ coins: 0, xp: 0 });
    expect(again.body.save.coins).toBe(first.body.save.coins);
    expect((await call('POST', '/api/road/ending', { ending: 'share' }, token)).status).toBe(400);
    expect((await call('POST', '/api/road/ending', { ending: 'share' })).status).toBe(401);
    const login = await call('POST', '/api/login', { username: 'Tester_1', password: 'hunter22' });
    expect(login.body.save.campaign).toEqual({ cleared: ['japan'], ending: null, second: [] });
  });

  it('saves mastery, adds to it, and needs a login', async () => {
    const gains = { routes: ['r1'], styles: { karate: { combos: 5, streak: 30 } } };
    await call('POST', '/api/styles/mastery', { gains }, token);
    const r = await call('POST', '/api/styles/mastery', { gains }, token);
    expect(r.body.save.styles.mastery.karate).toMatchObject({ combos: 10, streak: 30 });
    expect((await call('GET', '/api/me', undefined, token)).body.save.styles.routes).toEqual(['r1']);
    expect((await call('POST', '/api/styles/mastery', {}, token)).status).toBe(400);
    expect((await call('POST', '/api/styles/mastery', { gains })).status).toBe(401);
  });

  it('opens a fusion only for a Master of both styles', async () => {
    const send = async (gains: object) => (await call('POST', '/api/styles/mastery', { gains }, token)).body.save.styles.fusions;
    expect(await send({ fusions: ['coiledDragon'] })).toEqual([]);
    const all = { combos: 9, parries: 9, counters: 9, damage: 900, streak: 90 };
    const routes = Array.from({ length: 13 }, (_, i) => `r${i + 1}`);
    expect(await send({ routes, styles: { karate: all, kalaripayattu: all } })).toEqual([]);
    expect(await send({ fusions: ['coiledDragon', 'nonsense'] })).toEqual(['coiledDragon']);
    expect((await call('GET', '/api/me', undefined, token)).body.save.styles.fusions).toEqual(['coiledDragon']);
  });

  it('the road, the story and mastery share one save: sent together, none is lost', async () => {
    const before = (await call('GET', '/api/me', undefined, token)).body.save;
    const gains = { styles: { capoeira: { combos: 3, damage: 40 } } };
    const sent = await Promise.all([
      call('POST', '/api/road/clear', { id: 'china' }, token),
      call('POST', '/api/styles/mastery', { gains }, token),
      call('POST', '/api/story/advance', { step: 'chamber' }, token),
      call('POST', '/api/road/clear', { id: 'korea' }, token),
      call('POST', '/api/styles/mastery', { gains }, token),
    ]);
    expect(sent.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    const { save } = (await call('POST', '/api/login', { username: 'Tester_1', password: 'hunter22' })).body;
    expect(save.campaign.cleared).toEqual(['japan', 'china', 'korea']);
    expect(save.story).toEqual({ step: 'chamber' });
    const was = before.styles.mastery.capoeira;
    expect(save.styles.mastery.capoeira).toEqual({ ...was, combos: was.combos + 6, damage: was.damage + 80 });
    expect([save.styles.fusions, save.styles.routes, save.styles.loadout]).toEqual([before.styles.fusions, before.styles.routes, before.styles.loadout]);
  });

  it('takes a fight report once, pays shards and titles, and needs a login', async () => {
    const report = { receipt: 'server-test-1', activity: 'road', id: 'japan', outcome: 'win', difficulty: 'normal', hits: 20, combos: 2, parries: 2, counters: 0, switches: 1, styles: ['karate', 'capoeira'], taken: 0.2 };
    expect((await call('POST', '/api/fights', { report })).status).toBe(401);
    expect((await call('POST', '/api/fights', { report: { ...report, activity: 'arcade' } }, token)).status).toBe(400);
    const both = await Promise.all([call('POST', '/api/fights', { report }, token), call('POST', '/api/fights', { report }, token)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    const { save } = (await call('GET', '/api/me', undefined, token)).body;
    expect(save.missions.today.road).toBe(1);
    expect(save.receipts.filter((r: string) => r === report.receipt).length).toBe(1);
    expect((await call('PUT', '/api/title', { id: 'sealbearer' }, token)).status).toBe(400);
    expect((await call('PUT', '/api/title', { id: 'karate' }, token)).body.save.title).toBe('karate');
    expect((await call('PUT', '/api/title', { id: 'karate' })).status).toBe(401);
    expect((await call('POST', '/api/fusions/clue', { id: 'coiledDragon' }, token)).status).toBe(400);
    const again = await call('POST', '/api/login', { username: 'Tester_1', password: 'hunter22' });
    expect([again.body.save.title, again.body.save.missions.today.road]).toEqual(['karate', 1]);
  });

  it('keeps the best run of a challenge, pays it once, and refuses one that is closed', async () => {
    const report = { receipt: 'server-run-1', id: 'lesson1', won: 1 };
    expect((await call('POST', '/api/runs', { report })).status).toBe(401);
    expect((await call('POST', '/api/runs', { report }, token)).status).toBe(400);
    for (const step of ['warning', 'done']) expect((await call('POST', '/api/story/advance', { step }, token)).status).toBe(200);
    const both = await Promise.all([call('POST', '/api/runs', { report }, token), call('POST', '/api/runs', { report }, token)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(both.map((r) => r.body.rewards.xp).sort()).toEqual([0, 60]);
    expect((await call('POST', '/api/runs', { report: { receipt: 'server-run-2', id: 'cup1', won: 3 } }, token)).status).toBe(400);
    expect((await call('GET', '/api/me', undefined, token)).body.save.challenges).toEqual({ lesson1: 1 });
  });

  it('lets a carved stone be read once, and only where the road is open', async () => {
    expect((await call('POST', '/api/road/stone', { id: 'stone1' })).status).toBe(401);
    expect((await call('POST', '/api/road/stone', { id: 'stone2' }, token)).status).toBe(400);
    const both = await Promise.all([1, 2].map(() => call('POST', '/api/road/stone', { id: 'stone1' }, token)));
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    const { save } = (await call('GET', '/api/me', undefined, token)).body;
    expect(save.stones).toEqual(['stone1']);
    expect(Math.max(...both.map((r) => r.body.save.coins))).toBe(save.coins);
  });

  it('keeps the steps of a side quest, pays its end once, and refuses to skip one', async () => {
    const at = (step: number, t?: string) => call('POST', '/api/road/quest', { id: 'letter', step }, t);
    expect((await at(1)).status).toBe(401);
    expect((await at(2, token)).status).toBe(400);
    expect((await call('POST', '/api/road/quest', { id: 'nothing', step: 1 }, token)).status).toBe(400);
    expect((await at(1, token)).body.save.quests).toEqual({ letter: 1 });
    const before = (await call('GET', '/api/me', undefined, token)).body.save.coins;
    expect((await Promise.all([at(2, token), at(2, token)])).map((r) => r.status)).toEqual([200, 200]);
    const { save } = (await call('GET', '/api/me', undefined, token)).body;
    expect([save.quests, save.coins - before]).toEqual([{ letter: 2 }, 40]);
    expect((await call('PUT', '/api/settings', { sash: 'master' }, token)).status).toBe(400);
  });

  it('keeps the Second Road shut until there is an ending', async () => {
    expect((await call('POST', '/api/road/second', { id: 'japan' })).status).toBe(401);
    expect((await call('POST', '/api/road/second', { id: 'japan' }, token)).status).toBe(400);
  });

  it('eight at once all land', async () => {
    const before = (await call('GET', '/api/me', undefined, token)).body.save.styles.mastery.karate.damage;
    const gains = { styles: { karate: { damage: 5 } } };
    const sent = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/api/styles/mastery', { gains }, token)));
    expect(sent.map((r) => r.status)).toEqual(Array(8).fill(200));
    expect((await call('GET', '/api/me', undefined, token)).body.save.styles.mastery.karate.damage).toBe(before + 40);
  });

  it('keeps the chapters of the other heroes\' stories, in order', async () => {
    expect((await call('POST', '/api/road/clear', { id: 'renFerry' }, token)).status).toBe(400);
    const first = await call('POST', '/api/road/clear', { id: 'renScout' }, token);
    expect([first.status, first.body.rewards.coins]).toEqual([200, 40]);
    const { save } = (await call('GET', '/api/me', undefined, token)).body;
    expect([save.tales, save.campaign.cleared]).toEqual([['renScout'], save.campaign.cleared]);
  });

  it('keeps memories and decisions of Aethera: once each, never before their time, and only when signed in', async () => {
    const recall = (id: unknown, t?: string) => call('POST', '/api/road/recall', { id }, t);
    const choose = (id: unknown, option: unknown, t?: string) => call('POST', '/api/road/choose', { id, option }, t);
    expect([(await recall('lesson')).status, (await choose('bram', 'send')).status]).toEqual([401, 401]);
    const mine = token;
    expect([(await recall('lesson', mine)).status, (await recall({ $gt: '' }, mine)).status, (await choose('bram', 'send', mine)).status]).toEqual([400, 400, 400]);
    // As far as the archive, with Bram's first quest behind them.
    const { save } = (await call('GET', '/api/me', undefined, mine)).body;
    const was = structuredClone(save);
    Object.assign(save, { story: { step: 'done' }, aethera: ['ashRider', 'amara', 'kiran', 'suriya'], quests: { echoes: 5, oldSoldier: 3, southWall: 1 } });
    save.campaign.cleared = ROAD.slice(0, 3).flat();
    await client.db(DB).collection('saves').updateOne({ username: 'Tester_1' }, { $set: save });
    const both = await Promise.all([recall('southWall', mine), recall('southWall', mine)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    const after = (await call('GET', '/api/me', undefined, mine)).body.save;
    expect([after.memories, after.quests.southWall, Math.max(...both.map((r) => r.body.save.coins))]).toEqual([['southWall'], 2, after.coins]);
    expect((await choose('bram', 'lie', mine)).status).toBe(400);
    expect((await choose('bram', 'send', mine)).body.save.choices).toEqual({ bram: 'send' });
    // Decided is decided.
    await choose('bram', 'keep', mine);
    expect((await call('GET', '/api/me', undefined, mine)).body.save.choices).toEqual({ bram: 'send' });
    await client.db(DB).collection('saves').updateOne({ username: 'Tester_1' }, { $set: was });
  });

  it('two simultaneous saves both land (no lost updates)', async () => {
    const before = (await call('GET', '/api/me', undefined, token)).body.save.stats.matches;
    await Promise.all([call('POST', '/api/matches', win(), token), call('POST', '/api/matches', win(), token)]);
    expect((await call('GET', '/api/me', undefined, token)).body.save.stats.matches).toBe(before + 2);
  });

  it('records play sessions (habits) with server-measured duration', async () => {
    const s = await call('POST', '/api/sessions/start', {}, token);
    expect(s.body.save.stats.sessions).toBeGreaterThan(0);
    const end = await call('POST', '/api/sessions/end', { token, sessionId: s.body.sessionId });
    expect(end.status).toBe(200);
    const doc = await client.db(DB).collection('playSessions').findOne({});
    expect(doc?.endedAt).toBeInstanceOf(Date);
  });

  it('limits login attempts per player address behind a proxy, and per account from anywhere', async () => {
    const hosted = await createApp({ mongoUri: URI, dbName: DB, trustProxy: true, log: {} as Console });
    await new Promise<void>((r) => hosted.server.listen(0, () => r()));
    const at = `http://127.0.0.1:${(hosted.server.address() as AddressInfo).port}/api/login`;
    const login = async (from: string, username: string) =>
      (await fetch(at, { method: 'POST', headers: { 'X-Forwarded-For': `${from}, 10.0.0.1` }, body: JSON.stringify({ username, password: 'wrong-one' }) })).status;
    for (let i = 0; i < 10; i++) expect(await login('1.1.1.1', `nobody_${i}`)).toBe(401);
    expect(await login('1.1.1.1', 'nobody_x')).toBe(429);
    expect(await login('2.2.2.2', 'nobody_x')).toBe(401);
    for (let i = 0; i < 10; i++) await login(`3.3.3.${i}`, 'target');
    expect(await login('4.4.4.4', 'TARGET')).toBe(429);
    // Through Vercel and then Coolify, the usual header holds Vercel's address for everyone.
    const viaVercel = async (player: string, username: string) =>
      (await fetch(at, { method: 'POST', headers: { 'X-Forwarded-For': '9.9.9.9', 'X-Vercel-Forwarded-For': player }, body: JSON.stringify({ username, password: 'wrong-one' }) })).status;
    for (let i = 0; i < 10; i++) expect(await viaVercel('5.5.5.5', `someone_${i}`)).toBe(401);
    expect(await viaVercel('5.5.5.5', 'someone_x')).toBe(429);
    expect(await viaVercel('6.6.6.6', 'someone_x')).toBe(401);
    await hosted.close();
  });

  it('logout invalidates the token', async () => {
    expect((await call('POST', '/api/logout', {}, token)).status).toBe(200);
    expect((await call('GET', '/api/me', undefined, token)).status).toBe(401);
  });
});
