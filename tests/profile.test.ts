import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave } from '../shared/progression.js';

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
