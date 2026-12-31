import { ROAD } from '../../shared/progression.js';
import { AmbiencePlayer, ROOMS, aroundOf, roomImpulse, type RoomName } from './audio/ambience';
import { MusicPlayer, SPECIAL_THEMES, panner, renderTheme, themeSeconds, type SpecialTheme, type TrackName } from './audio/music';
import type { SfxSpec } from './audio/spec';
import { CORE_SFX, SFX, busOf, priorityOf, type Sfx } from './audio/sfx';

export type { Sfx } from './audio/sfx';
export type { TrackName } from './audio/music';

// ------------------------------------------------------------------ settings

export interface AudioSettings {
  master: number;
  music: number;
  sfx: number;
  /** The fighters' own voices. */
  voice: number;
  /** The place around the fight. */
  ambience: number;
  muted: boolean;
}

export type VolumeKind = 'master' | 'music' | 'sfx' | 'voice' | 'ambience';

export const DEFAULT_SETTINGS: Readonly<AudioSettings> = { master: 0.9, music: 0.7, sfx: 0.9, voice: 0.9, ambience: 0.7, muted: false };
export const SETTINGS_KEY = 'zaikora.audio';

const clamp01 = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, Math.round(v * 100) / 100)) : fallback;

/** Reads saved settings; anything missing, out of range or corrupt falls back to the defaults. */
export function parseSettings(raw: string | null): AudioSettings {
  let o: Record<string, unknown> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') o = parsed as Record<string, unknown>;
  } catch {
    // corrupt: use defaults
  }
  const d = DEFAULT_SETTINGS;
  return {
    master: clamp01(o.master, d.master),
    music: clamp01(o.music, d.music),
    sfx: clamp01(o.sfx, d.sfx),
    // Saved before voices had a slider: they followed the effects, so they start where those are.
    voice: clamp01(o.voice, clamp01(o.sfx, d.voice)),
    ambience: clamp01(o.ambience, d.ambience),
    muted: o.muted === true,
  };
}

/** Slider position → gain. Squared, so half way on the slider sounds about half as loud. */
export const volumeToGain = (v: number): number => v * v;

/**
 * The reference mix. At the default settings a heavy hit peaks around -4 dBFS and the battle
 * music averages around -26 dBFS (measured from offline renders), so hits sit clearly on top.
 */
const SFX_TRIM = 1;
const MUSIC_TRIM = 1;
/** Live-synthesis fallback level (its peaks aren't normalised like the pre-rendered buffers). */
const LIVE_TRIM = 0.6;
/** Peak level of a special-move theme, and how far the battle music drops underneath it. */
const THEME_LEVEL = 0.85;
const THEME_DIP = 0.2;
/** Peak level of a spoken line, how far the music drops under it, how late it may still come, and how many are kept. */
const LINE_LEVEL = 0.9;
const LINE_DIP = 0.4;
const LINE_LATE_MS = 500;
const LINES_KEPT = 24;

// ------------------------------------------------------------------ duplicate protection

/**
 * Decides whether a sound may start: drops repeats of the same sound closer than its minimum gap,
 * more simultaneous copies than it allows, and anything past the overall voice limit. At that limit
 * a more important sound takes the place of the least important one (the oldest of those).
 */
export class VoiceGate {
  private readonly voices: { key: string; end: number; prio: number; id: number }[] = [];
  private readonly last = new Map<string, number>();
  /** The number of the sound admitted last. */
  id = 0;

  constructor(
    readonly maxVoices = 24,
    /** Told the number of a sound that has to stop to make room. */
    private readonly evict: (id: number) => void = () => {},
  ) {}

  admit(key: string, now: number, dur: number, gapMs: number, maxSame: number, prio = 1): boolean {
    for (let i = this.voices.length - 1; i >= 0; i--) if (this.voices[i].end <= now) this.voices.splice(i, 1);
    const prev = this.last.get(key);
    if (prev !== undefined && (now - prev) * 1000 < gapMs) return false;
    let same = 0;
    for (const v of this.voices) if (v.key === key) same++;
    if (same >= maxSame) return false;
    if (this.voices.length >= this.maxVoices) {
      let least = 0;
      for (let i = 1; i < this.voices.length; i++) if (this.voices[i].prio < this.voices[least].prio) least = i;
      if (this.voices[least].prio >= prio) return false;
      this.evict(this.voices.splice(least, 1)[0].id);
    }
    this.voices.push({ key, end: now + dur, prio, id: ++this.id });
    this.last.set(key, now);
    return true;
  }

  get active(): number {
    return this.voices.length;
  }

  clear(): void {
    this.voices.length = 0;
    this.last.clear();
  }
}

// ------------------------------------------------------------------ scenes → music

/** The guardian of Aethera, both times. */
const GUARDIANS = new Set(['veyr', 'veyrUnbroken']);
const isCommander = (id?: string): boolean => !!id && ROAD.some((r) => r[3] === id);

/**
 * The music each scene wants. `null` means silence; `undefined` leaves whatever is playing.
 * The VS screen is silent so its slam lands; the fight brings its own build-in.
 */
export function sceneMusic(scene: string, data?: unknown): TrackName | null | undefined {
  switch (scene) {
    case 'AccountScene':
    case 'MenuScene':
    case 'DojoScene':
    case 'ProfileScene':
      return 'menu';
    case 'StoryScene':
    case 'RoadScene':
    case 'TalesScene':
    case 'EncounterScene':
    case 'HeroSelectScene':
    case 'CharacterSelectScene':
    case 'OnlineScene':
    case 'OnlineResultScene':
      return 'select';
    case 'OnlineFightScene':
      return 'battle';
    case 'OnlineVersusScene':
    case 'VersusScene':
      return null;
    case 'FightScene': {
      const road = (data as { road?: string } | undefined)?.road;
      return GUARDIANS.has(road ?? '') ? 'guardian' : isCommander(road) ? 'commander' : 'battle';
    }
    case 'ResultScene': {
      const outcome = (data as { outcome?: string } | undefined)?.outcome;
      return outcome === 'win' ? 'victory' : outcome === 'lose' ? 'defeat' : 'menu';
    }
    default:
      return undefined;
  }
}

/**
 * Recorded audio that replaces a generated sound or track (a path under public/, or any URL).
 * Empty: every sound and track is generated in code. A file that fails to load falls back to the
 * generated version. An effect's file loads when the effect is first prepared; a track loads the
 * first time it's wanted, never up front.
 */
export const AUDIO_FILES: { sfx: Partial<Record<Sfx, string>>; music: Partial<Record<TrackName, string>> } = { sfx: {}, music: {} };

// ------------------------------------------------------------------ the manager

export interface PlayOptions {
  /** Left (-1) to right (1). */
  pan?: number;
  /** One render of the sound; left out, they take turns. */
  variant?: number;
  /** Plays a fight's sound as part of a menu, so that it is heard while the fight is paused. */
  ui?: boolean;
  /** Softer (below 1), and faster and higher (above 1) than it was made. */
  gain?: number;
  rate?: number;
}

interface Voice {
  id: number;
  cat: 'game' | 'ui';
  end: number;
  out: GainNode;
  tail: AudioNode;
  done: boolean;
}

type ACtor = typeof AudioContext;
type OACtor = typeof OfflineAudioContext;

function loadSettings(): AudioSettings {
  try {
    return parseSettings(typeof window === 'undefined' ? null : window.localStorage.getItem(SETTINGS_KEY));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * The one place ZAIKORA makes sound. Owns the Web Audio context and the mix
 * (master → limiter; effects and voice buses, a fight's own sounds passing a gate that closes in a pause; tracks → special dip → music bus → pause dip → K.O. dip), the volume settings,
 * duplicate protection, scene music and browser rules (autoplay, hidden tabs, interruptions).
 * Phaser's own sound system stays switched off.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  /** A fight's effects and voices on their way to those buses: closed while the fight is paused. */
  private fightSfx: GainNode | null = null;
  private fightVoice: GainNode | null = null;
  private paused = false;
  private ambienceBus: GainNode | null = null;
  private ambienceDip: GainNode | null = null;
  private around: AmbiencePlayer | null = null;
  /** Where the fight is; remembered before the first key press unlocks audio. */
  private place: string | null = null;
  /** The echo of the room: the fight's own sounds go through it and back into their bus. */
  private echo: { room: RoomName; send: GainNode; conv: ConvolverNode } | null = null;
  private musicBus: GainNode | null = null;
  private pauseDip: GainNode | null = null;
  private koDip: GainNode | null = null;
  /** Lowers the music while a line is spoken. */
  private sayDip: GainNode | null = null;
  /** Recorded lines by address, oldest first: read once, and null when one could not be. */
  private readonly lines = new Map<string, Promise<AudioBuffer | null>>();
  private line: { url: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** Counts what was asked to be said, so that a line that loads slowly never speaks over a later one. */
  private sayings = 0;
  private phase = 0;
  /** Lowers the looping track (not the theme) while a special-move theme plays. */
  private specialDip: GainNode | null = null;
  private player: MusicPlayer | null = null;
  private readonly themes = new Map<SpecialTheme, AudioBuffer>();
  private theme: { name: SpecialTheme; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private readonly gate = new VoiceGate(24, (id) => this.cut((v) => v.id === id));
  private readonly buffers = new Map<Sfx, AudioBuffer[]>();
  private readonly nextVariant = new Map<Sfx, number>();
  private voices: Voice[] = [];
  private readonly trackFiles = new Map<TrackName, AudioBuffer | null>();
  private readonly listeners = new Set<() => void>();
  private settings: AudioSettings = loadSettings();
  /** The track that should be playing; remembered before the first key press unlocks audio. */
  private wanted: TrackName | null = null;
  private installed = false;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private warned = false;
  private prerender: 'no' | 'running' | 'done' | 'failed' = 'no';
  /** Effects waiting to be rendered, in order, and whether that is going on. */
  private readonly queue = new Set<Sfx>();
  private rendering = false;
  private readonly stats = { played: 0, dropped: 0, liveSynth: 0 };

  get muted(): boolean {
    return this.settings.muted;
  }

  get volumes(): Readonly<AudioSettings> {
    return this.settings;
  }

  /** True while a screen takes letters without a text field (a room code): then M is a letter like any other. */
  typing: () => boolean = () => false;

  /** Browser hooks: unlock on the first gesture, M to mute anywhere, pause with the tab. Call once. */
  install(onMuteToggled?: (muted: boolean) => void): void {
    if (this.installed || typeof window === 'undefined') return;
    this.installed = true;
    const gesture = (): void => this.unlock();
    // Touch browsers only count the end of a tap as a gesture, hence pointerup/touchend/click too.
    for (const type of ['pointerdown', 'pointerup', 'keydown', 'touchstart', 'touchend', 'click']) {
      window.addEventListener(type, gesture, { capture: true, passive: true });
    }
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyM' || this.typing() || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      this.toggleMute();
      onMuteToggled?.(this.muted);
    });
    document.addEventListener('visibilitychange', () => this.applyRunState());
  }

  /** Must be called from a user gesture (key press) before sound can play. Safe to call often. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC: ACtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: ACtor }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      this.buildGraph(this.ctx);
      void this.prerenderSfx();
    }
    this.applyRunState();
    this.syncMusic();
    this.syncPlace();
  }

  private buildGraph(ctx: AudioContext): void {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 4;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    limiter.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.connect(limiter);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.master);
    this.voiceBus = ctx.createGain();
    this.voiceBus.connect(this.master);
    this.fightSfx = ctx.createGain();
    this.fightSfx.connect(this.sfxBus);
    this.fightVoice = ctx.createGain();
    this.fightVoice.connect(this.voiceBus);
    this.ambienceBus = ctx.createGain();
    this.ambienceBus.connect(this.master);
    this.ambienceDip = ctx.createGain();
    this.ambienceDip.connect(this.ambienceBus);
    this.around = new AmbiencePlayer(ctx, this.ambienceDip, (s) => this.renderSpec(s));
    this.koDip = ctx.createGain();
    this.sayDip = ctx.createGain();
    this.sayDip.connect(this.master);
    this.koDip.connect(this.sayDip);
    this.pauseDip = ctx.createGain();
    this.pauseDip.connect(this.koDip);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.pauseDip);
    this.specialDip = ctx.createGain();
    this.specialDip.connect(this.musicBus);
    this.player = new MusicPlayer(ctx, this.specialDip);
    this.player.intensity = this.phase;
    // Asked for before the first key press.
    const early = [...this.lines.keys()];
    this.lines.clear();
    this.loadLines(early);
    // Settle any suspend/resume that raced a later change (M pressed twice quickly, a quick tab
    // switch), then start the wanted music once the clock runs.
    ctx.onstatechange = () => {
      this.applyRunState();
      this.syncMusic();
      this.syncPlace();
      this.emit();
    };
    const s = this.settings;
    this.master.gain.value = s.muted ? 0 : volumeToGain(s.master);
    this.sfxBus.gain.value = volumeToGain(s.sfx) * SFX_TRIM;
    this.voiceBus.gain.value = volumeToGain(s.voice) * SFX_TRIM;
    this.ambienceBus.gain.value = volumeToGain(s.ambience);
    this.musicBus.gain.value = volumeToGain(s.music) * MUSIC_TRIM;
  }

  private shouldRun(): boolean {
    return !this.settings.muted && !(typeof document !== 'undefined' && document.hidden);
  }

  /** Runs the context only while it's audible: muted or hidden tabs suspend it (and its CPU use). */
  private applyRunState(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.shouldRun()) {
      if (this.suspendTimer !== null) clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
      // 'interrupted' (Safari, after a call or another app took the audio device) also resumes here.
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    } else if (ctx.state === 'running' && this.suspendTimer === null) {
      // Let the master fade (about 20 ms) finish first, so muting doesn't click.
      this.suspendTimer = setTimeout(() => {
        this.suspendTimer = null;
        if (!this.shouldRun() && ctx.state === 'running') void ctx.suspend().catch(() => {});
      }, 120);
    }
  }

  // ---------------------------------------------------------------- settings

  setVolume(kind: VolumeKind, value: number): void {
    this.settings = { ...this.settings, [kind]: clamp01(value, this.settings[kind]) };
    this.saveAndApply();
  }

  /** Mute or unmute (also applies the setting saved with an account). */
  setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted };
    this.saveAndApply();
    this.applyRunState();
  }

  toggleMute(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  /** Called whenever settings or playback state change (UI refresh). Returns an unsubscribe. */
  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private saveAndApply(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // storage blocked (private mode): settings still apply for this visit
    }
    const ctx = this.ctx;
    if (ctx && this.master && this.sfxBus && this.voiceBus && this.musicBus) {
      const t = ctx.currentTime;
      const s = this.settings;
      this.master.gain.setTargetAtTime(s.muted ? 0 : volumeToGain(s.master), t, 0.02);
      this.sfxBus.gain.setTargetAtTime(volumeToGain(s.sfx) * SFX_TRIM, t, 0.02);
      this.voiceBus.gain.setTargetAtTime(volumeToGain(s.voice) * SFX_TRIM, t, 0.02);
      this.ambienceBus?.gain.setTargetAtTime(volumeToGain(s.ambience), t, 0.02);
      this.musicBus.gain.setTargetAtTime(volumeToGain(s.music) * MUSIC_TRIM, t, 0.02);
    }
    this.emit();
  }

  // ---------------------------------------------------------------- sound effects

  play(name: Sfx, opts: PlayOptions = {}): void {
    // Sound must never be able to break the game: any audio error is logged once and ignored.
    try {
      this.playSfx(name, opts);
    } catch (e) {
      this.warnOnce(e);
    }
  }

  private warnOnce(e: unknown): void {
    if (this.warned) return;
    this.warned = true;
    console.warn('ZAIKORA audio error (sound continues without it):', e);
  }

  private playSfx(name: Sfx, { pan = 0, variant: chosen, ui = false, gain = 1, rate = 1 }: PlayOptions): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.voiceBus || !this.fightSfx || !this.fightVoice || this.settings.muted || ctx.state !== 'running') return;
    const spec = SFX[name];
    const now = ctx.currentTime;
    if (!this.gate.admit(name, now, spec.dur, spec.gapMs, spec.max, priorityOf(name))) {
      this.stats.dropped++;
      return;
    }
    const out = ctx.createGain();
    let tail: AudioNode = out;
    if (pan) {
      tail = panner(ctx, Math.max(-1, Math.min(1, pan)));
      out.connect(tail);
    }
    const cat = ui ? 'ui' : spec.cat;
    const voiced = busOf(name) === 'voice';
    tail.connect(cat === 'game' ? (voiced ? this.fightVoice : this.fightSfx) : voiced ? this.voiceBus : this.sfxBus);
    const voice: Voice = { id: this.gate.id, cat, end: now + spec.dur, out, tail, done: false };
    this.voices.push(voice);
    this.stats.played++;

    const variant = chosen ?? this.nextVariant.get(name) ?? 0;
    this.nextVariant.set(name, variant + 1);
    const bufs = this.buffers.get(name);
    if (bufs?.length) {
      const src = ctx.createBufferSource();
      src.buffer = bufs[variant % bufs.length];
      src.playbackRate.value = rate;
      out.gain.value = gain;
      src.connect(out);
      src.onended = () => this.release(voice);
      src.start(now);
    } else {
      // Not rendered (yet): synthesize it live, and have it ready for the next time.
      this.prepare([name]);
      this.stats.liveSynth++;
      out.gain.value = spec.level * LIVE_TRIM * gain;
      spec.render(ctx, out, now, variant % spec.variants);
      setTimeout(() => this.release(voice), spec.dur * 1000 + 100);
    }
  }

  private release(v: Voice): void {
    if (v.done) return;
    v.done = true;
    v.tail.disconnect();
    if (v.tail !== v.out) v.out.disconnect();
    this.voices = this.voices.filter((x) => x !== v);
  }

  /** Fades the chosen sounds out at once. */
  private cut(which: (v: Voice) => boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const v of this.voices) {
      if (v.done || !which(v)) continue;
      v.out.gain.cancelScheduledValues(ctx.currentTime);
      v.out.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      setTimeout(() => this.release(v), 80);
    }
  }

  /** Cuts the fight's sounds when its scene ends (menu sounds are left to finish). */
  stopGameSfx(): void {
    this.cut((v) => v.cat === 'game');
    this.gate.clear();
  }

  /**
   * Renders these effects (and their variants) to buffers, so that playing one is a single source node.
   * The menus' and the common ones are done after the first key press; a fight asks for the rest it needs.
   * One that was never asked for is made live the first time and rendered then.
   */
  prepare(names: Iterable<Sfx>): void {
    for (const n of names) if (!this.buffers.has(n)) this.queue.add(n);
    if (this.prerender === 'done' && this.queue.size) void this.renderQueue();
  }

  /** Lets go of effects that only other fights use, then prepares the ones this fight needs. */
  prepareFight(names: Iterable<Sfx>): void {
    const need = new Set<Sfx>([...CORE_SFX, ...names]);
    for (const n of this.buffers.keys()) if (!need.has(n)) this.buffers.delete(n);
    for (const n of this.queue) if (!need.has(n)) this.queue.delete(n);
    this.prepare(need);
  }

  private async prerenderSfx(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || this.prerender !== 'no') return;
    this.prerender = 'running';
    const asked = [...this.queue];
    this.queue.clear();
    this.prepare([...CORE_SFX, ...asked]);
    await this.renderQueue();
    if (this.prerender === 'running') {
      try {
        for (const name of Object.keys(SPECIAL_THEMES) as SpecialTheme[]) {
          this.themes.set(name, normalise(await renderTheme(name, ctx.sampleRate), THEME_LEVEL));
        }
        this.prerender = 'done';
      } catch (e) {
        this.renderFailed(e);
      }
    }
    this.emit();
    // Asked for in the meantime.
    this.prepare([]);
  }

  private renderFailed(e: unknown): void {
    this.prerender = 'failed';
    console.warn('ZAIKORA audio: pre-rendering failed, sounds will be synthesized live.', e);
  }

  private async renderQueue(): Promise<void> {
    if (this.rendering) return;
    this.rendering = true;
    try {
      for (const name of this.queue) {
        const list = await this.renderSfx(name);
        // Still wanted? A new fight may have let go of it while it was being made.
        if (this.queue.delete(name)) this.buffers.set(name, list);
      }
    } catch (e) {
      this.queue.clear();
      this.renderFailed(e);
    } finally {
      this.rendering = false;
    }
  }

  private async renderSfx(name: Sfx): Promise<AudioBuffer[]> {
    const url = AUDIO_FILES.sfx[name];
    const file = url ? await this.loadFile(url) : null;
    if (file) return [file];
    return this.renderSpec(SFX[name]);
  }

  private async renderSpec(spec: SfxSpec): Promise<AudioBuffer[]> {
    const OAC: OACtor | undefined = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: OACtor }).webkitOfflineAudioContext;
    if (!OAC) throw new Error('OfflineAudioContext is not available');
    const sr = this.ctx!.sampleRate;
    const list: AudioBuffer[] = [];
    for (let v = 0; v < spec.variants; v++) {
      // One small context per render: a context processes all its nodes for its whole length.
      const off = new OAC(1, Math.ceil(spec.dur * sr), sr);
      spec.render(off, off.destination, 0, v);
      list.push(normalise(await off.startRendering(), spec.level));
    }
    return list;
  }

  private async loadFile(url: string, otherwise = 'using the generated version'): Promise<AudioBuffer | null> {
    const ctx = this.ctx;
    if (!ctx) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await ctx.decodeAudioData(await res.arrayBuffer());
    } catch (e) {
      console.warn(`ZAIKORA audio: couldn't load ${url}; ${otherwise}.`, e);
      return null;
    }
  }

  // ---------------------------------------------------------------- music

  /** Switches to a track (crossfading), or fades to silence with `null`. Same track: nothing happens. */
  music(name: TrackName | null, fade = 0.8): void {
    this.wanted = name;
    const player = this.player;
    if (!player || !this.ctx) return; // starts on the first key press
    try {
      if (this.ctx.state !== 'running') {
        // Muted or hidden: the clock is frozen, so don't queue notes against it. Drop a track
        // that's no longer wanted; the wanted one starts when sound comes back (syncMusic).
        if (player.playing !== name) player.stopAll();
      } else if (name === null) player.stop(fade);
      else this.startTrack(name, fade, 0.02);
    } catch (e) {
      this.warnOnce(e);
    }
    this.emit();
  }

  /** Once the clock runs: start the wanted track if something else (or nothing) is playing. */
  private syncMusic(): void {
    const player = this.player;
    if (!player || this.ctx?.state !== 'running' || player.playing === this.wanted) return;
    try {
      if (this.wanted === null) player.stop(0.8);
      else this.startTrack(this.wanted, 0.3, 0.8);
    } catch (e) {
      this.warnOnce(e);
    }
  }

  private startTrack(name: TrackName, fadeOut: number, fadeIn: number): void {
    const player = this.player;
    if (!player) return;
    const url = AUDIO_FILES.music[name];
    if (url && !this.trackFiles.has(name)) {
      // Loaded the first time the track is wanted, not up front. The generated version plays meanwhile.
      this.trackFiles.set(name, null);
      void this.loadFile(url).then((buf) => {
        this.trackFiles.set(name, buf);
        if (buf && this.wanted === name) {
          player.stop(0.4);
          player.play(name, 0.4, 0.4, buf);
        }
      });
    }
    player.play(name, fadeOut, fadeIn, this.trackFiles.get(name) ?? undefined);
  }

  /**
   * A fighter's special: their theme takes over, the battle track drops under it and swells back.
   * A new special replaces the theme already playing. Part of the music, so it follows that volume.
   */
  specialTheme(name: SpecialTheme): void {
    const ctx = this.ctx;
    const buffer = this.themes.get(name);
    if (!ctx || !buffer || !this.musicBus || !this.specialDip || this.settings.muted || ctx.state !== 'running') return;
    try {
      this.stopTheme(0.03);
      const gain = ctx.createGain();
      gain.connect(this.musicBus);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(gain);
      const theme = { name, src, gain };
      src.onended = () => {
        gain.disconnect();
        if (this.theme === theme) this.theme = null;
      };
      src.start();
      this.theme = theme;
      const dip = this.specialDip.gain;
      const t = ctx.currentTime;
      dip.cancelScheduledValues(t);
      dip.setTargetAtTime(THEME_DIP, t, 0.03);
      dip.setTargetAtTime(1, t + themeSeconds(SPECIAL_THEMES[name]) * 0.75, 0.35);
    } catch (e) {
      this.warnOnce(e);
    }
  }

  private stopTheme(fade: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.theme) return;
    const { src, gain } = this.theme;
    this.theme = null;
    gain.gain.setTargetAtTime(0, ctx.currentTime, fade);
    src.stop(ctx.currentTime + fade * 6);
  }

  /** How far along the fight is, from 0 to 3: a track written in layers grows with it. The scene's end takes it back to 0. */
  intensity(level: number): void {
    this.phase = Math.min(3, Math.max(0, Math.floor(level) || 0));
    if (this.player) this.player.intensity = this.phase;
  }

  // ---------------------------------------------------------------- spoken lines

  /** Reads recorded lines ahead of the moment they are needed. The newest two dozen are kept. */
  loadLines(urls: Iterable<string>): void {
    for (const url of urls) void this.readLine(url);
  }

  private readLine(url: string): Promise<AudioBuffer | null> {
    let line = this.lines.get(url);
    // Used again: the last to be let go of.
    if (line) this.lines.delete(url);
    else if (this.ctx) line = this.loadFile(url, 'nothing is said').then((b) => b && normalise(b, LINE_LEVEL));
    this.lines.set(url, line ?? Promise.resolve(null));
    if (this.lines.size > LINES_KEPT) this.lines.delete(this.lines.keys().next().value!);
    return this.lines.get(url)!;
  }

  /**
   * Speaks a recorded line, at the volume of the voices. It never has to wait for room among the effects, and it
   * replaces a line still being spoken. Silent while muted; one that takes too long to load is left unsaid.
   */
  say(url: string, { duck = false }: { duck?: boolean } = {}): void {
    const ctx = this.ctx;
    if (!ctx || this.settings.muted || ctx.state !== 'running') return;
    const turn = ++this.sayings;
    const asked = performance.now();
    void this.readLine(url).then((buffer) => {
      if (!buffer || turn !== this.sayings || this.settings.muted || ctx.state !== 'running' || performance.now() - asked > LINE_LATE_MS) return;
      try {
        this.speak(ctx, url, buffer, duck);
      } catch (e) {
        this.warnOnce(e);
      }
    });
  }

  private speak(ctx: AudioContext, url: string, buffer: AudioBuffer, duck: boolean): void {
    if (!this.voiceBus || !this.sayDip) return;
    this.endLine();
    const gain = ctx.createGain();
    gain.connect(this.voiceBus);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(gain);
    const line = { url, src, gain };
    src.onended = () => {
      gain.disconnect();
      if (this.line === line) this.line = null;
    };
    src.start();
    this.line = line;
    if (!duck) return;
    const g = this.sayDip.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setTargetAtTime(LINE_DIP, ctx.currentTime, 0.04);
    g.setTargetAtTime(1, ctx.currentTime + buffer.duration, 0.25);
  }

  /** Stops the line being spoken, one still loading, and the dip under it. */
  private endLine(): void {
    const { ctx, line } = this;
    if (!ctx) return;
    if (line) {
      this.line = null;
      line.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      line.src.stop(ctx.currentTime + 0.1);
    }
    this.sayDip?.gain.cancelScheduledValues(ctx.currentTime);
    this.sayDip?.gain.setTargetAtTime(1, ctx.currentTime, 0.1);
  }
  private hush(): void {
    this.sayings++;
    this.endLine();
  }

  // ---------------------------------------------------------------- the place

  /** The fight is here: its weather, its walls. Null leaves it. A place that has no entry is silent and open. */
  goTo(place: string | null): void {
    this.place = place;
    this.syncPlace();
  }

  private syncPlace(): void {
    const ctx = this.ctx;
    if (!ctx || !this.around) return;
    try {
      // While the clock stands still nothing is queued against it; the place comes when sound does.
      if (this.place !== null && ctx.state !== 'running') return;
      this.around.go(this.place);
      this.setRoom(aroundOf(this.place)?.room ?? 'open');
    } catch (e) {
      this.warnOnce(e);
    }
  }

  private setRoom(room: RoomName): void {
    const { ctx, fightSfx, fightVoice, sfxBus } = this;
    if (!ctx || !fightSfx || !fightVoice || !sfxBus || room === (this.echo?.room ?? 'open')) return;
    if (this.echo) {
      const { send, conv } = this.echo;
      fightSfx.disconnect(send);
      fightVoice.disconnect(send);
      // What still rings may finish.
      setTimeout(() => {
        send.disconnect();
        conv.disconnect();
      }, 2500);
      this.echo = null;
    }
    const spec = ROOMS[room];
    if (room === 'open' || !spec) return;
    const send = ctx.createGain();
    send.gain.value = spec.level;
    const conv = ctx.createConvolver();
    conv.buffer = roomImpulse(ctx, room);
    fightSfx.connect(send);
    fightVoice.connect(send);
    send.connect(conv).connect(sfxBus);
    this.echo = { room, send, conv };
  }

  /** Dips the music for a moment (a K.O.), then brings it back. */
  duckMusic(level: number, seconds: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.koDip) return;
    const g = this.koDip.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.05);
    g.setTargetAtTime(1, t + seconds, 0.4);
  }

  /**
   * A pause lowers the music and silences the fight. What was sounding does not come back afterwards:
   * its moment has passed, and the fight goes on from a still picture.
   */
  setPaused(paused: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.pauseDip || !this.fightSfx || !this.fightVoice) return;
    if (paused && !this.paused) {
      this.cut((v) => v.cat === 'game');
      this.hush();
    }
    this.paused = paused;
    // Set, not faded: a browser holds a fade back until sound passes, which would soften the first blow after a pause.
    // The sounds cut above have faded out by the time the gate closes.
    for (const g of [this.fightSfx, this.fightVoice]) {
      g.gain.cancelScheduledValues(ctx.currentTime);
      if (paused) g.gain.setValueAtTime(0, ctx.currentTime + 0.08);
      else g.gain.setValueAtTime(1, ctx.currentTime);
    }
    this.pauseDip.gain.setTargetAtTime(paused ? 0.35 : 1, ctx.currentTime, 0.08);
    this.ambienceDip?.gain.setTargetAtTime(paused ? 0.35 : 1, ctx.currentTime, 0.08);
  }

  /** A scene ended: cut its game sounds and clear any dips it left behind. */
  sceneEnded(): void {
    this.stopGameSfx();
    this.hush();
    this.intensity(0);
    this.goTo(null);
    this.setPaused(false);
    this.stopTheme(0.08);
    if (this.ctx && this.specialDip) {
      this.specialDip.gain.cancelScheduledValues(this.ctx.currentTime);
      this.specialDip.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1);
    }
    if (this.ctx && this.koDip) {
      this.koDip.gain.cancelScheduledValues(this.ctx.currentTime);
      this.koDip.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1);
    }
  }

  // ---------------------------------------------------------------- inspection (tests, dev console)

  debug(): Record<string, unknown> {
    const now = this.ctx?.currentTime ?? 0;
    return {
      state: this.ctx?.state ?? 'none',
      track: this.player?.playing ?? null,
      wanted: this.wanted,
      tracksAlive: this.player?.alive ?? 0,
      loops: this.player?.loops ?? 0,
      theme: this.theme?.name ?? null,
      line: this.line?.url ?? null,
      lines: this.lines.size,
      intensity: this.phase,
      place: this.around?.place ?? null,
      room: this.echo?.room ?? 'open',
      around: this.around?.held ?? null,
      themes: this.themes.size,
      voices: this.voices.length,
      gameVoices: this.voices.filter((v) => v.cat === 'game' && !v.done && v.end > now).length,
      ...this.stats,
      prerender: this.prerender,
      buffers: this.buffers.size,
      queued: this.queue.size,
      seconds: [...this.buffers.values()].flat().reduce((n, b) => n + b.duration, 0),
      settings: { ...this.settings },
      gains: {
        master: this.master?.gain.value ?? null,
        sfx: this.sfxBus?.gain.value ?? null,
        voice: this.voiceBus?.gain.value ?? null,
        ambience: this.ambienceBus?.gain.value ?? null,
        fight: this.fightSfx?.gain.value ?? null,
        music: this.musicBus?.gain.value ?? null,
        pause: this.pauseDip?.gain.value ?? null,
        special: this.specialDip?.gain.value ?? null,
        ko: this.koDip?.gain.value ?? null,
        say: this.sayDip?.gain.value ?? null,
      },
    };
  }
}

/** Scales a rendered effect to its target peak, in place (a buffer can play in any context). */
function normalise(buf: AudioBuffer, level: number): AudioBuffer {
  const channels = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
  let peak = 0;
  for (const d of channels) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const k = peak > 0 ? level / peak : 0;
  for (const d of channels) for (let i = 0; i < d.length; i++) d[i] *= k;
  return buf;
}

export const audio = new AudioManager();
