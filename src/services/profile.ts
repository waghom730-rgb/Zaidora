// The player's profile, whichever way they play:
//   online — logged-in account; every change goes through the server (authoritative, MongoDB)
//   guest  — no account; the same shared rules run locally and the save lives in localStorage
import * as P from '../../shared/progression.js';
import { ApiError, api, tokenStore, type MatchRecord } from './api';

type Kind = 'none' | 'guest' | 'online';
export type ActionResult = { ok: true } | { ok: false; error: string };
export type ReportResult = { ok: true; rewards: P.Rewards } | { ok: false; error: string; rewards: P.Rewards | null };

const GUEST_FLAG = 'zaikora.guest';
const GUEST_SAVE = 'zaikora.guestSave';
/** The guest's save as it was when the game was last opened, and one that could not be read, kept as it was found. */
const GUEST_BACKUP = 'zaikora.guestSave.backup';
const GUEST_DAMAGED = 'zaikora.guestSave.damaged';
/** One per account: never the guest's, never another player's. */
const OUTBOX = 'zaikora.outbox.';
/** How long signing out waits for the server. What it didn't take stays on this device for the next sign-in. */
const GOODBYE_MS = 3000;
const GUEST_MATCHES = 'zaikora.guestMatches';

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null): void {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Storage unavailable (private mode): progress lasts until the page closes.
    }
  },
  json<T>(key: string): T | null {
    try {
      return JSON.parse(store.get(key) ?? 'null') as T | null;
    } catch {
      return null;
    }
  },
};

/** Something for the server. A report carries a receipt, so sending it twice counts once. */
type Item = { kind: 'road'; id: string } | { kind: 'second'; id: string } | { kind: 'stone'; id: string } | { kind: 'quest'; id: string; step: number } | { kind: 'recall'; id: string } | { kind: 'choose'; id: string; option: string } | { kind: 'fight'; report: P.FightReport } | { kind: 'run'; report: P.RunReport } | { kind: 'mastery'; gains: P.MasteryGains };
const keyOf = (i: Item): string => (i.kind === 'road' || i.kind === 'second' || i.kind === 'stone' || i.kind === 'recall' || i.kind === 'choose' ? `${i.kind}:${i.id}` : i.kind === 'quest' ? `quest:${i.id}:${i.step}` : i.kind === 'fight' || i.kind === 'run' ? i.report.receipt : (i.gains.receipt ?? ''));
const newReceipt = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12).padEnd(10, '0')}`;

const isSave = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** The guest's save. One that can't be read is set aside and the last good copy is used, instead of starting over on top of it. */
function readGuest(): unknown {
  const raw = store.get(GUEST_SAVE);
  const now = store.json<unknown>(GUEST_SAVE);
  if (isSave(now)) {
    store.set(GUEST_BACKUP, raw);
    return now;
  }
  if (raw !== null) store.set(GUEST_DAMAGED, raw);
  const last = store.json<unknown>(GUEST_BACKUP);
  return isSave(last) ? last : null;
}

const message = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong');

class Profile {
  kind: Kind = 'none';
  username = '';
  save: P.SaveData = P.newSave();
  private sessionId: string | null = null;
  private sessionStart = Date.now();
  private closeHooked = false;

  get online(): boolean {
    return this.kind === 'online';
  }

  /** Resumes a previous login (saved token) or guest profile. Returns false if neither exists. */
  async restore(): Promise<{ ok: boolean; error?: string }> {
    if (tokenStore.get()) {
      try {
        const { player, save } = await api.me();
        this.becomeOnline(player.username, save);
        return { ok: true };
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) tokenStore.set(null);
        else return { ok: false, error: `${message(e)} — log in again later, or play as a guest` };
      }
    }
    if (store.get(GUEST_FLAG)) {
      this.startGuest();
      return { ok: true };
    }
    return { ok: false };
  }

  /** Goes up at every logout, so replies meant for the previous player can be told apart. */
  private era = 0;

  async login(username: string, password: string): Promise<ActionResult> {
    try {
      const r = await api.login(username, password);
      tokenStore.set(r.token);
      this.becomeOnline(r.player.username, r.save);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: message(e) };
    }
  }

  async register(username: string, password: string): Promise<ActionResult> {
    try {
      const r = await api.register(username, password);
      tokenStore.set(r.token);
      this.becomeOnline(r.player.username, r.save);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: message(e) };
    }
  }

  startGuest(): void {
    this.kind = 'guest';
    this.username = 'Guest';
    store.set(GUEST_FLAG, '1');
    this.save = P.recordSessionStart(P.sanitizeSave(readGuest()));
    this.persistGuest();
    this.trackSession();
  }

  async logout(): Promise<void> {
    this.packMastery();
    if (this.online && this.outbox.length) await Promise.race([this.flush(), new Promise((r) => setTimeout(r, GOODBYE_MS))]);
    this.earned = [];
    this.masteryUnsaved = false;
    this.beforeFight = this.lastFight = null;
    this.endSession();
    this.sessionId = null;
    this.era++;
    this.outbox = [];
    this.line = Promise.resolve();
    if (this.online) await api.logout().catch(() => undefined);
    tokenStore.set(null);
    store.set(GUEST_FLAG, null);
    this.kind = 'none';
    this.username = '';
    this.save = P.newSave();
  }

  private becomeOnline(username: string, save: P.SaveData): void {
    this.kind = 'online';
    this.username = username;
    this.outbox = this.onDisk();
    this.save = this.received(save);
    if (this.outbox.length) void this.flush();
    store.set(GUEST_FLAG, null);
    this.trackSession();
    const era = this.era;
    api
      .startSession()
      .then((r) => {
        // A slow reply must not land on whoever is playing by then.
        if (era !== this.era) return;
        this.sessionId = r.sessionId;
        this.save = this.received(r.save);
      })
      .catch(() => undefined);
  }

  /** Records session length (a habit) when the page is closed or hidden for good. */
  private trackSession(): void {
    this.sessionStart = Date.now();
    if (this.closeHooked) return;
    this.closeHooked = true;
    window.addEventListener('pagehide', () => {
      this.packMastery();
      this.endSession();
    });
  }

  private endSession(): void {
    if (this.online && this.sessionId) {
      api.endSession(this.sessionId);
      this.sessionId = null;
    } else if (this.kind === 'guest') {
      this.save = P.recordSessionEnd(this.save, (Date.now() - this.sessionStart) / 1000);
      this.persistGuest();
      this.sessionStart = Date.now();
    }
  }

  private persistGuest(): void {
    // With nobody playing, `save` is an empty one: writing it would wipe the guest's progress.
    if (this.kind !== 'guest') return;
    store.set(GUEST_SAVE, JSON.stringify(this.save));
  }

  /** Runs a change on the server (online) or with the shared rules locally (guest). */
  private async mutate(
    remote: () => Promise<{ save: P.SaveData }>,
    local: (s: P.SaveData) => P.Result<{ save: P.SaveData }>,
  ): Promise<ActionResult> {
    if (this.online) {
      const era = this.era;
      try {
        const { save } = await remote();
        if (era === this.era) this.save = this.received(save);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: message(e) };
      }
    }
    const r = local(this.save);
    if (!r.ok) return r;
    this.save = r.save;
    this.persistGuest();
    return { ok: true };
  }

  buyUpgrade = (id: P.UpgradeId) => this.mutate(() => api.buyUpgrade(id), (s) => P.buyUpgrade(s, id));
  unlockSkill = (id: P.SkillId) => this.mutate(() => api.unlockSkill(id), (s) => P.unlockSkill(s, id));
  buyItem = (id: P.ItemId) => this.mutate(() => api.buyItem(id), (s) => P.buyItem(s, id));
  useItem = (id: P.ConsumableId) => this.mutate(() => api.useItem(id), (s) => P.queueConsumable(s, id));
  equipOutfit = (fighter: P.FighterId, id: P.OutfitId | 'default') =>
    this.mutate(() => api.equipOutfit(fighter, id), (s) => P.equipOutfit(s, fighter, id));
  advanceStory = (step: P.StoryStep) => this.mutate(() => api.advanceStory(step), (s) => P.advanceStory(s, step));
  chooseEnding = (ending: P.EndingId) => this.mutate(() => api.chooseEnding(ending), (s) => P.chooseEnding(s, ending));

  wearTitle = (id: string | null) => this.mutate(() => api.wearTitle(id), (s) => P.wearTitle(s, id));
  buyClue = (id: P.FusionId) => this.mutate(() => api.buyClue(id), (s) => P.buyClue(s, id));

  // ------------------------------------------------------------------ what the server still has to take

  /** Oldest first. Also kept on this device under the account's name, so closing the page loses nothing. */
  private outbox: Item[] = [];
  /** Mastery earned since the last save of it. */
  private earned: P.MasteryGains[] = [];

  /** A save from the server, with everything it is still missing. */
  private received(save: P.SaveData): P.SaveData {
    let s = P.sanitizeSave(save);
    this.forget(this.outbox.filter((i) => (i.kind === 'road' && P.beaten(s, i.id)) || (i.kind === 'second' && s.campaign.second.includes(i.id)) || (i.kind === 'stone' && s.stones.includes(i.id)) || (i.kind === 'quest' && (s.quests[i.id] ?? 0) >= i.step) || (i.kind === 'recall' && s.memories.includes(i.id)) || (i.kind === 'choose' && i.id in s.choices)));
    for (const i of [...this.outbox, ...this.earned.map((gains): Item => ({ kind: 'mastery', gains }))]) {
      const r = i.kind === 'road' ? P.clearRoad(s, i.id) : i.kind === 'second' ? P.clearSecond(s, i.id) : i.kind === 'stone' ? P.findStone(s, i.id) : i.kind === 'quest' ? P.advanceQuest(s, i.id, i.step) : i.kind === 'recall' ? P.recall(s, i.id) : i.kind === 'choose' ? P.choose(s, i.id, i.option) : i.kind === 'fight' ? P.finishFight(s, i.report) : i.kind === 'run' ? P.finishRun(s, i.report) : P.gainMastery(s, i.gains);
      if (r.ok) s = r.save;
    }
    return s;
  }

  private get outboxKey(): string {
    return OUTBOX + this.username.toLowerCase();
  }
  private onDisk(): Item[] {
    const list = store.json<Item[]>(this.outboxKey);
    return Array.isArray(list) ? list.filter((i) => i && ['road', 'second', 'stone', 'quest', 'recall', 'choose', 'fight', 'run', 'mastery'].includes(i.kind)) : [];
  }
  private keep(item: Item): void {
    if (this.outbox.some((i) => keyOf(i) === keyOf(item))) return;
    this.outbox.push(item);
    store.set(this.outboxKey, JSON.stringify([...this.onDisk().filter((i) => keyOf(i) !== keyOf(item)), item].slice(-200)));
  }
  private forget(items: Item[]): void {
    if (!items.length) return;
    const gone = new Set(items.map(keyOf));
    this.outbox = this.outbox.filter((i) => !gone.has(keyOf(i)));
    // Another tab may have added to it.
    const left = this.onDisk().filter((i) => !gone.has(keyOf(i)));
    store.set(this.outboxKey, left.length ? JSON.stringify(left) : null);
  }

  private line: Promise<unknown> = Promise.resolve();
  /** Sends what is waiting, one after the other. Gives what went wrong, or null. */
  private flush(): Promise<string | null> {
    const next = this.line.then(() => this.send());
    this.line = next;
    return next;
  }

  private async send(): Promise<string | null> {
    const era = this.era;
    let problem: string | null = null;
    for (const item of [...this.outbox]) {
      if (era !== this.era) break;
      if (!this.outbox.includes(item)) continue;
      try {
        const { save } = await (item.kind === 'road' ? api.clearRoad(item.id) : item.kind === 'second' ? api.clearSecond(item.id) : item.kind === 'stone' ? api.findStone(item.id) : item.kind === 'quest' ? api.advanceQuest(item.id, item.step) : item.kind === 'recall' ? api.recall(item.id) : item.kind === 'choose' ? api.choose(item.id, item.option) : item.kind === 'fight' ? api.finishFight(item.report) : item.kind === 'run' ? api.finishRun(item.report) : api.gainMastery(item.gains));
        if (era !== this.era) break;
        this.forget([item]);
        this.save = this.received(save);
      } catch (e) {
        if (era !== this.era) break;
        const status = e instanceof ApiError ? e.status : 0;
        problem ??= `Not saved yet: ${message(e)}`;
        // Refused for what it says: asking again won't help. A closed road or challenge may still open.
        if (status === 400 && !['road', 'second', 'stone', 'quest', 'recall', 'choose'].includes(item.kind) && item.kind !== 'run') this.forget([item]);
        // An older server that doesn't know one thing may still take the others.
        else if (status < 400 || status >= 500 || status === 401) break;
      }
    }
    return problem;
  }

  /**
   * Records a victory on the road. If the server can't be reached, the road still opens, and the victory is sent
   * again later. `saved` gives what went wrong, or null; it can take a minute when the server was asleep, so nobody
   * should have to wait for it.
   */
  clearRoad(id: string, second = false): { rewards: P.RoadRewards | null; saved: Promise<string | null> } {
    const local = second ? P.clearSecond(this.save, id) : P.clearRoad(this.save, id);
    if (!local.ok) return { rewards: null, saved: Promise.resolve(local.error) };
    this.save = local.save;
    if (local.rewards.xp > 0) this.record({ kind: second ? 'second' : 'road', id });
    return { rewards: local.rewards, saved: this.online ? this.flush() : Promise.resolve(null) };
  }

  /** The save as it was before the last road or story fight ended, to tell what the fight brought. */
  beforeFight: P.SaveData | null = null;
  lastFight: P.FightRewards | null = null;

  /** Records how a road or story fight went, won or lost. */
  finishFight(report: Omit<P.FightReport, 'receipt'>): void {
    void this.saveMastery();
    const full = { ...report, receipt: newReceipt() };
    const local = P.finishFight(this.save, full);
    this.beforeFight = this.save;
    this.lastFight = local.ok ? local.rewards : null;
    if (!local.ok) return;
    this.save = local.save;
    this.record({ kind: 'fight', report: full });
    if (this.online) void this.flush();
  }

  /** Records how many fights of a challenge were won in a row, after each victory. Gives what a new best brought. */
  finishRun(id: string, won: number): P.RunRewards | null {
    const report = { id, won, receipt: newReceipt() };
    const local = P.finishRun(this.save, report);
    if (!local.ok || !local.rewards.best) return null;
    this.save = local.save;
    this.record({ kind: 'run', report });
    if (this.online) void this.flush();
    return local.rewards;
  }

  /** Reads a carved stone. Gives what it brought, or null when it was read before. */
  findStone(id: string): P.Reward | null {
    const local = P.findStone(this.save, id);
    if (!local.ok || !local.rewards.xp) return null;
    this.save = local.save;
    this.record({ kind: 'stone', id });
    if (this.online) void this.flush();
    return local.rewards;
  }

  /** Finishes a step of a side quest by talking. Gives what the end of it brought, or null. */
  advanceQuest(id: string, step: number): P.Reward | null {
    const local = P.advanceQuest(this.save, id, step);
    if (!local.ok || (this.save.quests[id] ?? 0) >= step) return null;
    this.save = local.save;
    this.record({ kind: 'quest', id, step });
    if (this.online) void this.flush();
    return local.rewards.xp ? local.rewards : null;
  }

  /** A memory of Aethera is whole. Gives what it brought, or null when it was already. */
  recall(id: string): P.Reward | null {
    if (this.save.memories.includes(id)) return null;
    return this.took(P.recall(this.save, id), { kind: 'recall', id });
  }

  /** Decides something in Aethera, once. Gives what that brought, or null. */
  choose(id: string, option: string): P.Reward | null {
    if (id in this.save.choices) return null;
    return this.took(P.choose(this.save, id, option), { kind: 'choose', id, option });
  }

  private took(local: P.Result<{ save: P.SaveData; rewards: P.Reward }>, item: Item): P.Reward | null {
    if (!local.ok) return null;
    this.save = local.save;
    this.record(item);
    if (this.online) void this.flush();
    return local.rewards.xp ? local.rewards : null;
  }

  private record(item: Item): void {
    if (this.online) this.keep(item);
    else this.persistGuest();
  }

  equipStyles = (loadout: readonly P.StyleId[]) =>
    this.mutate(() => api.equipStyles(loadout), (s) => P.equipStyles(s, loadout));
  /** Whether some mastery could not be saved yet. It is tried again with the next save. */
  masteryUnsaved = false;

  earnMastery(g: P.MasteryGains): void {
    const r = P.gainMastery(this.save, g);
    if (!r.ok) return;
    this.save = r.save;
    this.earned.push(g);
  }

  /** Puts what was earned with the things to send, as one change. */
  private packMastery(): void {
    if (!this.earned.length) return;
    const gains = { ...P.sumMastery(this.earned), receipt: newReceipt() };
    this.earned = [];
    this.record({ kind: 'mastery', gains });
  }

  async saveMastery(): Promise<void> {
    if (!this.earned.length && !this.masteryUnsaved) return;
    this.packMastery();
    if (!this.online) return;
    const era = this.era;
    await this.flush();
    if (era === this.era) this.masteryUnsaved = this.outbox.some((i) => i.kind === 'mastery');
  }

  saveSettings = (settings: Partial<P.SaveData['settings']>) =>
    this.mutate(() => api.saveSettings(settings), (s) => P.updateSettings(s, settings));

  /** Saves a finished match and returns the rewards it earned. */
  async reportMatch(report: P.MatchReport): Promise<ReportResult> {
    if (this.online) {
      const era = this.era;
      try {
        const r = await api.reportMatch(report);
        if (era === this.era) this.save = this.received(r.save);
        return { ok: true, rewards: r.rewards };
      } catch (e) {
        // Show what the match would have earned, but be honest that it wasn't saved.
        const preview = P.applyMatchReport(this.save, report);
        return { ok: false, error: `Not saved: ${message(e)}`, rewards: preview.ok ? preview.rewards : null };
      }
    }
    const r = P.applyMatchReport(this.save, report);
    if (!r.ok) return { ok: false, error: r.error, rewards: null };
    this.save = r.save;
    this.persistGuest();
    if (this.kind === 'guest') {
      const list = store.json<MatchRecord[]>(GUEST_MATCHES) ?? [];
      list.unshift({ ...report, at: Date.now(), rewards: r.rewards });
      store.set(GUEST_MATCHES, JSON.stringify(list.slice(0, 20)));
    }
    return { ok: true, rewards: r.rewards };
  }

  async recentMatches(limit = 8): Promise<MatchRecord[]> {
    if (this.online) {
      try {
        return (await api.matches(limit)).matches;
      } catch {
        return [];
      }
    }
    return (store.json<MatchRecord[]>(GUEST_MATCHES) ?? []).slice(0, limit);
  }

  /** Combat modifiers for the player's fighter (upgrades, skills, queued items). */
  mods(): P.FighterMods {
    return this.kind === 'none' ? { ...P.BASE_MODS } : P.fighterMods(this.save);
  }

  outfit(fighter: P.FighterId): P.OutfitId | 'default' {
    return this.save.outfits.equipped[fighter] ?? 'default';
  }
}

export const profile = new Profile();
