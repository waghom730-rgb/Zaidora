import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROAD, advanceQuest, choose, chooseEnding, clearRoad, clearSecond, findStone, finishFight, gainMastery, newSave, recall, sanitizeSave, type FightReport, type MasteryGains } from '../shared/progression.js';

// The profile service against a fake server and browser storage: what a slow reply may overwrite.
const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('a slow server reply after switching player', () => {
  let answers: Array<() => void>;

  beforeEach(() => {
    vi.resetModules();
    data.clear();
    answers = [];
    const save = { ...newSave(), coins: 777 };
    const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', { localStorage: storage, addEventListener: () => undefined });
    vi.stubGlobal('fetch', (path: string) => {
      if (path === '/api/login') return Promise.resolve(json({ token: 't', player: { username: 'a', createdAt: 0 }, save }));
      if (path === '/api/logout') return Promise.resolve(json({ ok: true }));
      // Everything else hangs until the test answers it.
      return new Promise((resolve) => answers.push(() => resolve(json({ sessionId: 's1', save, rewards: null }))));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(['session start', 'settings change', 'match result'])('%s: an account\'s progress never reaches the guest save', async (kind) => {
    const { profile } = await import('../src/services/profile');
    expect((await profile.login('a', 'pass1234')).ok).toBe(true);
    expect(profile.save.coins).toBe(777);
    if (kind === 'settings change') void profile.saveSettings({ difficulty: 'hard' });
    if (kind === 'match result') void profile.reportMatch({} as never);
    await profile.logout();
    profile.startGuest();
    const before = JSON.stringify(profile.save);
    for (const answer of answers) answer();
    await flush();
    expect(profile.username).toBe('Guest');
    expect(JSON.stringify(profile.save)).toBe(before);
    expect(profile.save.coins).toBe(0);
    // And it stays clean once the guest save is next written.
    await profile.saveSettings({ difficulty: 'easy' });
    expect([...data].filter(([k]) => /save/i.test(k)).every(([, v]) => JSON.parse(v).coins === 0)).toBe(true);
  });
});

describe('the guest save on this device', () => {
  const MAIN = 'zaikora.guestSave';
  const guest = async () => {
    vi.resetModules();
    const { profile } = await import('../src/services/profile');
    profile.startGuest();
    return profile;
  };
  beforeEach(() => {
    data.clear();
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', { localStorage: storage, addEventListener: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each(['{"coins": 77', '', 'null', '[]', '"x"'])('comes back from the last good copy when it is damaged: %s', async (broken) => {
    data.set(MAIN, JSON.stringify({ ...newSave(), coins: 770 }));
    expect((await guest()).save.coins).toBe(770);
    data.set(MAIN, broken);
    expect((await guest()).save.coins).toBe(770);
    expect(data.get('zaikora.guestSave.damaged')).toBe(broken);
    expect(JSON.parse(data.get(MAIN)!).coins).toBe(770);
  });

  it('starts empty when there is nothing to come back to, and keeps what it found', async () => {
    data.set(MAIN, '{oops');
    expect((await guest()).save.coins).toBe(0);
    expect(data.get('zaikora.guestSave.damaged')).toBe('{oops');
  });

  it('is not touched while nobody is playing', async () => {
    const mine = JSON.stringify({ ...newSave(), coins: 770 });
    data.set(MAIN, mine);
    vi.resetModules();
    const { profile } = await import('../src/services/profile');
    await profile.saveSettings({ difficulty: 'hard' });
    profile.clearRoad('japan');
    expect(data.get(MAIN)).toBe(mine);
  });
});

describe('a victory on the road while the server cannot take it', () => {
  let up: boolean;
  let stored: ReturnType<typeof newSave>;
  let sent: string[];
  /** The server takes fight reports, but its answers don't arrive. */
  let lost: boolean;
  let server: (path: string, init?: { body?: string }) => Promise<unknown>;

  beforeEach(() => {
    vi.resetModules();
    data.clear();
    up = lost = false;
    stored = newSave();
    sent = [];
    const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => body });
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', { localStorage: storage, addEventListener: () => undefined });
    server = async (path: string, init?: { body?: string }) => {
      if (path === '/api/login') return json({ token: 't', player: { username: 'a', createdAt: 0 }, save: stored });
      if (path === '/api/styles/mastery' && up) {
        const r = gainMastery(stored, (JSON.parse(init!.body!) as { gains: MasteryGains }).gains);
        if (!r.ok) return json({ error: r.error }, false);
        stored = r.save;
        return json({ save: stored });
      }
      if (path === '/api/fights' && up) {
        const r = finishFight(stored, (JSON.parse(init!.body!) as { report: FightReport }).report);
        if (!r.ok) return json({ error: r.error }, false);
        stored = r.save;
        if (lost) throw new Error('the answer got lost');
        return json({ save: stored, rewards: r.rewards });
      }
      if (path !== '/api/fights' && path !== '/api/road/clear' && path !== '/api/styles/mastery') return json({ sessionId: 's1', save: stored });
      if (!up) return json({ error: 'not found' }, false);
      const { id } = JSON.parse(init!.body!) as { id: string };
      sent.push(id);
      const r = clearRoad(stored, id);
      if (!r.ok) return json({ error: r.error }, false);
      stored = r.save;
      return json({ save: stored, rewards: r.rewards });
    };
    vi.stubGlobal('fetch', server);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('says so, keeps the road open, and sends it along with the next one', async () => {
    const { profile } = await import('../src/services/profile');
    await profile.login('a', 'pass1234');
    for (const id of ['japan', 'china', 'korea']) expect(await profile.clearRoad(id).saved).toContain('Not saved yet');
    expect(stored.campaign.cleared).toEqual([]);
    // Another reply from the server, which knows nothing of them, doesn't close the road again.
    await profile.saveSettings({ difficulty: 'easy' });
    expect(profile.save.campaign.cleared).toEqual(['japan', 'china', 'korea']);
    up = true;
    expect(await profile.clearRoad('gatekeeper').saved).toBeNull();
    expect(sent).toEqual(['japan', 'china', 'korea', 'gatekeeper']);
    expect(stored.campaign.cleared).toEqual(['japan', 'china', 'korea', 'gatekeeper']);
    expect(profile.save.coins).toBe(stored.coins);
  });

  it('a victory the server refuses does not hold back the ones after it', async () => {
    const { profile } = await import('../src/services/profile');
    await profile.login('a', 'pass1234');
    up = true;
    const real = globalThis.fetch;
    // An older server, which has never heard of the stories.
    vi.stubGlobal('fetch', async (path: string, init?: { body?: string }) =>
      init?.body?.includes('miraDevika') ? { ok: false, status: 400, json: async () => ({ error: 'unknown fighter' }) } : (real as unknown as (p: string, i?: object) => unknown)(path, init));
    expect(await profile.clearRoad('miraDevika').saved).toContain('Not saved yet');
    expect(await profile.clearRoad('japan').saved).toContain('Not saved yet');
    expect(stored.campaign.cleared).toEqual(['japan']);
    expect([profile.save.tales, profile.save.campaign.cleared]).toEqual([['miraDevika'], ['japan']]);
    vi.stubGlobal('fetch', real);
    expect(await profile.clearRoad('china').saved).toBeNull();
    expect([stored.tales, stored.campaign.cleared]).toEqual([['miraDevika'], ['japan', 'china']]);
  });

  it('keeps mastery and victories side by side until both are saved, each counted once', async () => {
    const { profile } = await import('../src/services/profile');
    await profile.login('a', 'pass1234');
    expect(await profile.clearRoad('japan').saved).toContain('Not saved yet');
    profile.earnMastery({ routes: ['r1'], styles: { karate: { combos: 2 } } });
    await profile.saveMastery();
    expect(profile.masteryUnsaved).toBe(true);
    const both = (): unknown[] => [profile.save.campaign.cleared, profile.save.styles.mastery.karate.combos, profile.save.styles.routes];
    expect(both()).toEqual([['japan'], 2, ['r1']]);
    // What was waiting goes with it, oldest first.
    up = true;
    await profile.saveMastery();
    expect([stored.styles.mastery.karate.combos, stored.campaign.cleared]).toEqual([2, ['japan']]);
    expect(both()).toEqual([['japan'], 2, ['r1']]);
    expect(await profile.clearRoad('china').saved).toBeNull();
    expect([stored.campaign.cleared, stored.styles.mastery.karate.combos]).toEqual([['japan', 'china'], 2]);
    expect(both()).toEqual([['japan', 'china'], 2, ['r1']]);
    expect(profile.save.coins).toBe(stored.coins);
  });

  it('memories and decisions of Aethera wait for the server too, in order, and arrive once', async () => {
    const { profile } = await import('../src/services/profile');
    stored = sanitizeSave({ ...stored, story: { step: 'done' }, campaign: { ...stored.campaign, cleared: ROAD.slice(0, 3).flat() }, aethera: ['ashRider'], quests: { echoes: 3, oldSoldier: 3, southWall: 1 } });
    const usual = server;
    const got: string[] = [];
    vi.stubGlobal('fetch', async (path: string, init?: { body?: string }) => {
      if (path !== '/api/road/recall' && path !== '/api/road/choose') return usual(path, init);
      const { id, option } = JSON.parse(init!.body!) as { id: string; option: string };
      const r = !up ? null : path.endsWith('recall') ? recall(stored, id) : choose(stored, id, option);
      if (!r?.ok) return { ok: false, status: 404, json: async () => ({ error: 'not found' }) };
      got.push(id);
      stored = r.save;
      return { ok: true, status: 200, json: async () => ({ save: r.save }) };
    });
    await profile.login('a', 'pass1234');
    expect(profile.recall('southWall')).toMatchObject({ xp: 60 });
    expect(profile.recall('southWall')).toBeNull();
    profile.choose('bram', 'keep');
    expect(profile.choose('bram', 'tell')).toBeNull();
    await profile.saveSettings({ difficulty: 'easy' });
    expect([profile.save.memories, profile.save.choices, stored.memories]).toEqual([['southWall'], { bram: 'keep' }, []]);
    up = true;
    expect(await profile.clearRoad('israel').saved).toBeNull();
    expect([got, stored.memories, stored.choices]).toEqual([['southWall', 'bram'], ['southWall'], { bram: 'keep' }]);
    expect(profile.save.coins).toBe(stored.coins);
  });

  it('stones and the Second Road wait for a server that knows them, each paid once', async () => {
    const { profile } = await import('../src/services/profile');
    stored.story.step = 'done';
    for (const id of ROAD.flat()) stored = (clearRoad(stored, id) as { save: typeof stored }).save;
    stored = (chooseEnding(stored, 'share') as { save: typeof stored }).save;
    const usual = server;
    const rules: Record<string, typeof findStone> = { '/api/road/stone': findStone, '/api/road/quest': advanceQuest as unknown as typeof findStone, '/api/road/second': clearSecond as typeof findStone };
    const quest = (body: string): [string, number?] => {
      const { id, step } = JSON.parse(body) as { id: string; step?: number };
      return step === undefined ? [id] : [id, step];
    };
    vi.stubGlobal('fetch', async (path: string, init?: { body?: string }) => {
      const rule = rules[path];
      if (!rule) return usual(path, init);
      const r = up ? (rule as (s: typeof stored, id: string, step?: number) => ReturnType<typeof findStone>)(stored, ...quest(init!.body!)) : null;
      if (!r?.ok) return { ok: false, status: 404, json: async () => ({ error: 'not found' }) };
      stored = r.save;
      return { ok: true, status: 200, json: async () => ({ save: r.save, rewards: r.rewards }) };
    });
    await profile.login('a', 'pass1234');
    expect(profile.findStone('stone3')).toMatchObject({ xp: 40 });
    expect(profile.findStone('stone3')).toBeNull();
    expect([profile.advanceQuest('letter', 1), profile.advanceQuest('letter', 2), profile.advanceQuest('letter', 2)]).toMatchObject([null, { coins: 40 }, null]);
    expect(await profile.clearRoad('japan', true).saved).toContain('Not saved yet');
    await profile.saveSettings({ difficulty: 'easy' });
    const both = (s: typeof stored): unknown[] => [s.stones, s.campaign.second, s.quests];
    expect([both(profile.save), both(stored)]).toEqual([[['stone3'], ['japan'], { letter: 2 }], [[], [], {}]]);
    up = true;
    expect(await profile.clearRoad('china', true).saved).toBeNull();
    expect(both(stored)).toEqual([['stone3'], ['japan', 'china'], { letter: 2 }]);
    expect([both(profile.save), profile.save.coins, profile.save.shards]).toEqual([both(stored), stored.coins, stored.shards]);
  });

  const report = { activity: 'road', id: 'japan', outcome: 'win', difficulty: 'normal', hits: 20, combos: 2, parries: 2, counters: 0, switches: 0, styles: ['karate'], taken: 0.5 } as const;

  it('nothing is lost when the page closes: it waits on this device, for that account only', async () => {
    let { profile } = await import('../src/services/profile');
    await profile.login('Anna', 'pass1234');
    profile.earnMastery({ styles: { karate: { combos: 2 } } });
    profile.finishFight({ ...report, styles: ['karate'] });
    await profile.clearRoad('japan').saved;
    const { level, xp, coins } = profile.save;
    // The page closes without a goodbye. Someone else plays as a guest, then another player signs in.
    vi.resetModules();
    ({ profile } = await import('../src/services/profile'));
    profile.startGuest();
    expect([profile.save.campaign.cleared, profile.save.styles.mastery.karate.combos, profile.save.receipts]).toEqual([[], 0, []]);
    await profile.logout();
    vi.stubGlobal('fetch', async (path: string) => ({ ok: path === '/api/login', status: 500, json: async () => ({ token: 'u', player: { username: 'ben', createdAt: 0 }, save: newSave() }) }));
    await profile.login('ben', 'pass1234');
    expect(profile.save.campaign.cleared).toEqual([]);
    await profile.logout();
    // Anna comes back, and the server is awake.
    up = true;
    vi.stubGlobal('fetch', server);
    vi.resetModules();
    ({ profile } = await import('../src/services/profile'));
    await profile.login('anna', 'pass1234');
    expect([profile.save.level, profile.save.xp, profile.save.coins]).toEqual([level, xp, coins]);
    await vi.waitFor(() => expect(stored.campaign.cleared).toEqual(['japan']));
    expect([stored.styles.mastery.karate.combos, stored.level, stored.xp, stored.coins]).toEqual([2, level, xp, coins]);
    await vi.waitFor(() => expect([...data.keys()].filter((k) => k.includes('outbox'))).toEqual([]));
  });

  it('a lost answer never counts a fight twice', async () => {
    const { profile } = await import('../src/services/profile');
    await profile.login('a', 'pass1234');
    up = lost = true;
    profile.finishFight({ ...report, styles: ['karate'] });
    await vi.waitFor(() => expect(stored.receipts.length).toBe(1));
    const once = stored;
    lost = false;
    expect(await profile.clearRoad('japan').saved).toBeNull();
    expect(stored.receipts).toEqual(once.receipts);
    expect(stored.missions.today.road).toBe(1);
    expect([profile.save.xp, profile.save.coins]).toEqual([stored.xp, stored.coins]);
  });
});
