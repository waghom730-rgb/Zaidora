import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearRoad, newSave } from '../shared/progression.js';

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

describe('a victory on the road while the server cannot take it', () => {
  let up: boolean;
  let stored: ReturnType<typeof newSave>;
  let sent: string[];

  beforeEach(() => {
    vi.resetModules();
    data.clear();
    up = false;
    stored = newSave();
    sent = [];
    const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 404, json: async () => body });
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('window', { localStorage: storage, addEventListener: () => undefined });
    vi.stubGlobal('fetch', async (path: string, init?: { body?: string }) => {
      if (path === '/api/login') return json({ token: 't', player: { username: 'a', createdAt: 0 }, save: stored });
      if (path !== '/api/road/clear') return json({ sessionId: 's1', save: stored });
      if (!up) return json({ error: 'not found' }, false);
      const { id } = JSON.parse(init!.body!) as { id: string };
      sent.push(id);
      const r = clearRoad(stored, id);
      if (!r.ok) return json({ error: r.error }, false);
      stored = r.save;
      return json({ save: stored, rewards: r.rewards });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('says so, keeps the road open, and sends it along with the next one', async () => {
    const { profile } = await import('../src/services/profile');
    await profile.login('a', 'pass1234');
    for (const id of ['japan', 'china', 'korea']) expect((await profile.clearRoad(id)).error).toContain('Not saved yet');
    expect(stored.campaign.cleared).toEqual([]);
    // Another reply from the server, which knows nothing of them, doesn't close the road again.
    await profile.saveSettings({ difficulty: 'easy' });
    expect(profile.save.campaign.cleared).toEqual(['japan', 'china', 'korea']);
    up = true;
    expect((await profile.clearRoad('gatekeeper')).error).toBeNull();
    expect(sent).toEqual(['japan', 'china', 'korea', 'gatekeeper']);
    expect(stored.campaign.cleared).toEqual(['japan', 'china', 'korea', 'gatekeeper']);
    expect(profile.save.coins).toBe(stored.coins);
  });
});
